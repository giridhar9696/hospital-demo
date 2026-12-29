create table public.hospital_beds(id uuid primary key,data jsonb not null,version integer not null check(version>0));
create unique index hospital_bed_label_unique on public.hospital_beds((data->>'ward'),(data->>'room'),(data->>'label'));
create table public.inpatient_episodes(id uuid primary key,patient_id uuid not null references public.patients(id),doctor_id uuid not null references public.doctors(id),bed_id uuid references public.hospital_beds(id),source_visit_id uuid references public.visits(id),status text not null check(status in ('admitted','discharged','closed')),data jsonb not null,version integer not null check(version>0));
create unique index inpatient_bed_occupied_once on public.inpatient_episodes(bed_id) where status='admitted';
create unique index inpatient_patient_admitted_once on public.inpatient_episodes(patient_id) where status='admitted';
create table public.inpatient_care(id uuid primary key,episode_id uuid not null references public.inpatient_episodes(id),data jsonb not null,sequence bigint generated always as identity unique);
create unique index inpatient_care_correction_once on public.inpatient_care((data->>'corrects_id')) where data->>'corrects_id' is not null;
create unique index inpatient_care_order_documented_once on public.inpatient_care((data->>'kind'),(data->>'related_id')) where data->>'kind' in ('administration','task_completion','acknowledgement') and data->>'corrects_id' is null;
create table public.inpatient_money(id uuid primary key,episode_id uuid not null references public.inpatient_episodes(id),data jsonb not null,sequence bigint generated always as identity unique);
create unique index inpatient_money_reference_once on public.inpatient_money(episode_id,(data->>'kind'),(data->>'reference')) where data->>'kind' in ('deposit','refund');
create unique index inpatient_charge_reversed_once on public.inpatient_money((data->>'related_id')) where data->>'kind'='reversal';
create table private.inpatient_requests(id uuid primary key,actor_id uuid not null,payload jsonb not null,result jsonb not null);
alter table public.hospital_beds enable row level security;
alter table public.inpatient_episodes enable row level security;
alter table public.inpatient_care enable row level security;
alter table public.inpatient_money enable row level security;
revoke all on public.hospital_beds,public.inpatient_episodes,public.inpatient_care,public.inpatient_money from public,anon,authenticated,service_role;
create trigger inpatient_care_immutable before update or delete on public.inpatient_care for each row execute function private.billing_immutable();
create trigger inpatient_money_immutable before update or delete on public.inpatient_money for each row execute function private.billing_immutable();
create trigger inpatient_bed_audit after insert or update on public.hospital_beds for each row execute function private.record_change();
create trigger inpatient_episode_audit after insert or update on public.inpatient_episodes for each row execute function private.record_change();
create trigger inpatient_care_audit after insert on public.inpatient_care for each row execute function private.record_change();
create trigger inpatient_money_audit after insert on public.inpatient_money for each row execute function private.record_change();

create function private.inpatient_assigned(p_episode uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.inpatient_episodes e join public.doctors d on d.id=e.doctor_id where e.id=p_episode and ((private.actor_role()::text='doctor' and d.is_active and d.profile_id=auth.uid()) or (private.actor_role()::text='nurse' and (e.data->'nurse_ids')?auth.uid()::text)));
$$;
create function private.inpatient_balance(p_episode uuid) returns bigint language sql stable security definer set search_path='' as $$
 select coalesce(sum(case when m.data->>'kind' in ('charge','refund') then (m.data->>'amount')::bigint when m.data->>'kind' in ('deposit','concession','reversal') then -(m.data->>'amount')::bigint else 0 end),0) from public.inpatient_money m where m.episode_id=p_episode;
$$;
revoke all on function private.inpatient_assigned(uuid),private.inpatient_balance(uuid) from public,anon,authenticated,service_role;

create function public.inpatient_read() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_role text=private.actor_role()::text; v_actor public.profiles; v_beds jsonb;v_episodes jsonb;v_care jsonb;v_money jsonb;v_patients jsonb;v_doctors jsonb;v_nurses jsonb;v_meds jsonb;v_summary jsonb;
begin
 if v_role is null or v_role not in ('super_admin','hospital_admin','receptionist','doctor','nurse','pharmacist','billing_staff') then raise insufficient_privilege;end if;
 select p.* into v_actor from public.profiles p where p.id=auth.uid();
 select coalesce(jsonb_agg(b.data||jsonb_build_object('version',b.version) order by b.data->>'ward',b.data->>'room',b.data->>'label'),'[]') into v_beds from public.hospital_beds b;
 select coalesce(jsonb_agg(case when private.inpatient_assigned(e.id) then e.data else e.data||jsonb_build_object('reason','','events',coalesce((select jsonb_agg(x||jsonb_build_object('reason','')) from jsonb_array_elements(e.data->'events') x),'[]')) end order by e.data->>'admitted_at'),'[]') into v_episodes from public.inpatient_episodes e where v_role in ('super_admin','hospital_admin','receptionist','pharmacist','billing_staff') or private.inpatient_assigned(e.id);
 select coalesce(jsonb_agg(case when v_role='pharmacist' then c.data||jsonb_build_object('body','','follow_up','') else c.data end order by c.sequence),'[]') into v_care from public.inpatient_care c where private.inpatient_assigned(c.episode_id) or (v_role='pharmacist' and c.data->>'kind'='discharge_summary');
 select coalesce(jsonb_agg(m.data order by m.sequence),'[]') into v_money from public.inpatient_money m where v_role in ('super_admin','hospital_admin','billing_staff');
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'full_name',p.full_name,'patient_code',p.patient_code) order by p.full_name),'[]') into v_patients from public.patients p where p.is_active and v_role in ('super_admin','hospital_admin','receptionist');
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'full_name',d.full_name) order by d.full_name),'[]') into v_doctors from public.doctors d where d.is_active and v_role in ('super_admin','hospital_admin','receptionist','doctor');
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'full_name',p.full_name) order by p.full_name),'[]') into v_nurses from public.profiles p where p.role::text='nurse' and v_role in ('super_admin','hospital_admin','receptionist','doctor');
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',m.data->>'name','strength',m.data->>'strength','unit',m.data->>'unit')),'[]') into v_meds from public.medicine_catalogue m where (m.data->>'active')::boolean and v_role='doctor';
 v_summary=jsonb_build_object('occupied',(select count(*) from public.inpatient_episodes e where e.status='admitted'),'admitted',(select count(*) from public.inpatient_episodes e where e.status='admitted'),
 'reserved',(select count(*) from public.hospital_beds b where b.data->>'reserved_for' is not null and (b.data->>'reserved_until')::timestamptz>now() and not exists(select 1 from public.inpatient_episodes e where e.bed_id=b.id and e.status='admitted')),
 'available',(select count(*) from public.hospital_beds b where (b.data->>'active')::boolean and (b.data->>'reserved_for' is null or (b.data->>'reserved_until')::timestamptz<=now()) and not exists(select 1 from public.inpatient_episodes e where e.bed_id=b.id and e.status='admitted')),
 'charges',case when v_role in ('super_admin','hospital_admin','billing_staff') then (select coalesce(sum((m.data->>'amount')::bigint),0) from public.inpatient_money m where m.data->>'kind'='charge') else 0 end,
 'deposits',case when v_role in ('super_admin','hospital_admin','billing_staff') then (select coalesce(sum((m.data->>'amount')::bigint),0) from public.inpatient_money m where m.data->>'kind'='deposit') else 0 end);
 insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref) values(v_actor.id,v_actor.full_name,v_actor.role,'READ','inpatient','worklist');
 return jsonb_build_object('beds',v_beds,'episodes',v_episodes,'care',v_care,'money',v_money,'patients',v_patients,'doctors',v_doctors,'nurses',v_nurses,'medicines',v_meds,'summary',v_summary);
end $$;

create function public.inpatient_command(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_role text=private.actor_role()::text;v_actor public.profiles;v_req uuid=(p_input->>'request_id')::uuid;v_id uuid=(p_input->>'id')::uuid;v_action text=p_input->>'action';v_version integer=(p_input->>'version')::integer;
 v_prior private.inpatient_requests;v_b public.hospital_beds;v_e public.inpatient_episodes;v_patient public.patients;v_doctor public.doctors;v_original public.inpatient_care;v_related public.inpatient_care;v_m_related public.inpatient_money;
 v_bed uuid=nullif(p_input->>'bed_id','')::uuid;v_patient_id uuid=nullif(p_input->>'patient_id','')::uuid;v_doctor_id uuid=nullif(p_input->>'doctor_id','')::uuid;v_source uuid=(p_input->>'source_visit_id')::uuid;v_link uuid=(p_input->>'related_id')::uuid;v_correct uuid=(p_input->>'corrects_id')::uuid;
 v_nurses jsonb=coalesce(p_input->'nurse_ids','[]');v_reason text=trim(p_input->>'reason');v_ref text=trim(p_input->>'reference');v_body text=trim(p_input->>'body');v_kind text=p_input->>'kind';v_category text=trim(p_input->>'category');v_outcome text=p_input->>'outcome';v_consent text=p_input->>'consent_status';
 v_stamp timestamptz=clock_timestamp();v_occurs timestamptz=nullif(p_input->>'occurred_at','')::timestamptz;v_due timestamptz=(p_input->>'due_at')::timestamptz;v_until timestamptz=nullif(p_input->>'reserved_until','')::timestamptz;
 v_amount bigint;v_balance bigint;v_latest public.inpatient_money;v_final public.inpatient_money;v_payer public.inpatient_money;v_data jsonb;v_bdata jsonb;v_result jsonb;v_assigned boolean;v_finance boolean;v_desk boolean;v_admin boolean;
begin
 if v_role is null or v_role not in ('super_admin','hospital_admin','receptionist','doctor','nurse','pharmacist','billing_staff') then raise insufficient_privilege;end if;
 v_admin=v_role in ('super_admin','hospital_admin');v_finance=v_admin or v_role='billing_staff';v_desk=v_admin or v_role='receptionist';
 if v_req is null or v_id is null or v_version is null or v_version<0 or v_action is null or v_action not in ('bed','reserve','admit','transfer','assign','consent','care','money','clearance','discharge','close') or coalesce((p_input->>'confirmed')::boolean,false)=false then raise invalid_parameter_value;end if;
 if v_reason is null or length(v_reason)>1000 or v_ref is null or length(v_ref)>300 or v_body is null or length(v_body)>10000 or length(coalesce(p_input->>'discharge_medicines',''))>4000 or length(coalesce(p_input->>'follow_up',''))>4000 then raise invalid_parameter_value;end if;
 if v_action in ('transfer','assign','consent','reserve','discharge','close') and length(v_reason)<5 then raise invalid_parameter_value;end if;
 if jsonb_typeof(v_nurses) is distinct from 'array' or jsonb_array_length(v_nurses)>30 or (select count(*) from jsonb_array_elements_text(v_nurses))<>(select count(distinct value) from jsonb_array_elements_text(v_nurses)) then raise invalid_parameter_value;end if;
 select p.* into v_actor from public.profiles p where p.id=auth.uid();
 perform pg_advisory_xact_lock(hashtextextended(v_req::text,0));select r.* into v_prior from private.inpatient_requests r where r.id=v_req;
 if found then if v_prior.actor_id<>v_actor.id or v_prior.payload<>p_input then raise exception 'Request already used';end if;return v_prior.result;end if;
 -- Serialize bed allocation mutations; row/unique constraints remain the final occupancy guard.
 if v_action in ('bed','reserve','admit','transfer','discharge') then perform pg_advisory_xact_lock(hashtextextended('inpatient-bed-allocation',2));end if;
 if v_action in ('admit','assign') then
  select d.* into v_doctor from public.doctors d where d.id=v_doctor_id and d.is_active;
  if v_doctor.id is null or exists(select 1 from jsonb_array_elements_text(v_nurses) n where not exists(select 1 from public.profiles p where p.id=n.value::uuid and p.role::text='nurse')) then raise invalid_parameter_value;end if;
 end if;
 if v_action='bed' then
  if not v_admin then raise insufficient_privilege;end if;
  if exists(select 1 from unnest(array['ward','room','label']) k where jsonb_typeof(p_input->k) is distinct from 'string' or length(trim(p_input->>k))=0 or length(p_input->>k)>100) or jsonb_typeof(p_input->'active') is distinct from 'boolean' then raise invalid_parameter_value;end if;
  select b.* into v_b from public.hospital_beds b where b.id=v_id for update;if coalesce(v_b.version,0)<>v_version then raise exception 'Bed changed';end if;
  if exists(select 1 from public.inpatient_episodes e where e.bed_id=v_id and e.status='admitted') or v_b.data->>'reserved_for' is not null and (v_b.data->>'reserved_until')::timestamptz>v_stamp then raise exception 'Occupied or reserved bed';end if;
  v_data=jsonb_build_object('id',v_id,'ward',trim(p_input->>'ward'),'room',trim(p_input->>'room'),'label',trim(p_input->>'label'),'active',(p_input->>'active')::boolean,'version',v_version+1,'reserved_for',null,'reserved_until',null);
  insert into public.hospital_beds values(v_id,v_data,v_version+1) on conflict(id) do update set data=excluded.data,version=excluded.version;
 elsif v_action='reserve' then
  if not v_desk then raise insufficient_privilege;end if;
  select b.* into v_b from public.hospital_beds b where b.id=v_id for update;if v_b.id is null or v_b.version<>v_version or exists(select 1 from public.inpatient_episodes e where e.bed_id=v_id and e.status='admitted') then raise exception 'Bed changed or occupied';end if;
  if v_patient_id is not null then
   if not exists(select 1 from public.patients p where p.id=v_patient_id and p.is_active) or v_until is null or v_until<=v_stamp or not(v_b.data->>'active')::boolean then raise invalid_parameter_value;end if;
   if v_b.data->>'reserved_for' is not null and (v_b.data->>'reserved_until')::timestamptz>v_stamp and v_b.data->>'reserved_for'<>v_patient_id::text then raise exception 'Release existing reservation first';end if;
  end if;
  update public.hospital_beds b set data=v_b.data||jsonb_build_object('reserved_for',v_patient_id,'reserved_until',case when v_patient_id is null then null else v_until end,'version',v_version+1),version=v_version+1 where b.id=v_id;
 elsif v_action='admit' then
  if not v_desk then raise insufficient_privilege;end if;
  select p.* into v_patient from public.patients p where p.id=v_patient_id and p.is_active;
  if v_patient.id is null or length(v_reason)<5 or length(coalesce(trim(p_input->>'payer'),''))=0 or length(p_input->>'payer')>300 or v_consent is null or v_consent not in ('pending','recorded','declined') or v_consent='recorded' and length(v_ref)=0 then raise invalid_parameter_value;end if;
  if v_source is not null and not exists(select 1 from public.visits v where v.id=v_source and v.patient_id=v_patient_id and v.status<>'cancelled') then raise exception 'Source visit mismatch';end if;
  select b.* into v_b from public.hospital_beds b where b.id=v_bed for update;
  if v_b.id is null or not(v_b.data->>'active')::boolean or exists(select 1 from public.inpatient_episodes e where e.status='admitted' and (e.bed_id=v_bed or e.patient_id=v_patient_id)) or v_b.data->>'reserved_for' is not null and (v_b.data->>'reserved_until')::timestamptz>v_stamp and v_b.data->>'reserved_for'<>v_patient_id::text then raise exception 'Patient or bed unavailable';end if;
  v_id=gen_random_uuid();v_data=jsonb_build_object('id',v_id,'patient_id',v_patient.id,'patient_name',v_patient.full_name,'patient_code',v_patient.patient_code,'doctor_id',v_doctor.id,'doctor_name',v_doctor.full_name,'nurse_ids',v_nurses,'bed_id',v_bed,'source_visit_id',v_source,'reason',v_reason,'payer',trim(p_input->>'payer'),'consent_status',v_consent,'consent_reference',v_ref,'status','admitted','version',1,'admitted_at',v_stamp,'discharged_at',null,'closed_at',null,'clearances','{}'::jsonb,'events',jsonb_build_array(jsonb_build_object('action','admit','actor_id',v_actor.id,'reason',v_reason,'at',v_stamp)));
  insert into public.inpatient_episodes values(v_id,v_patient_id,v_doctor_id,v_bed,v_source,'admitted',v_data,1);
  update public.hospital_beds b set data=v_b.data||jsonb_build_object('reserved_for',null,'reserved_until',null,'version',v_b.version+1),version=v_b.version+1 where b.id=v_bed;
 else
  select e.* into v_e from public.inpatient_episodes e where e.id=v_id for update;v_assigned=private.inpatient_assigned(v_id);
  if v_e.id is null or not(v_desk or v_finance or v_role='pharmacist' or v_assigned) then raise insufficient_privilege;end if;
  if v_e.version<>v_version then raise exception 'Episode changed';end if;if v_e.status='closed' then raise exception 'Episode closed';end if;v_data=v_e.data;
  if v_action='transfer' then
   if not v_desk or v_e.status<>'admitted' then raise insufficient_privilege;end if;
   select b.* into v_b from public.hospital_beds b where b.id=v_bed for update;
   if v_b.id is null or v_bed=v_e.bed_id or not(v_b.data->>'active')::boolean or exists(select 1 from public.inpatient_episodes e where e.status='admitted' and e.bed_id=v_bed) or v_b.data->>'reserved_for' is not null and (v_b.data->>'reserved_until')::timestamptz>v_stamp and v_b.data->>'reserved_for'<>v_e.patient_id::text then raise exception 'Bed unavailable';end if;
   update public.hospital_beds b set version=b.version+1,data=b.data||jsonb_build_object('version',b.version+1,'reserved_for',null,'reserved_until',null) where b.id in(v_bed,v_e.bed_id);v_data=v_data||jsonb_build_object('bed_id',v_bed);
  elsif v_action='assign' then
   if not(v_desk or v_role='doctor' and v_assigned) or v_e.status<>'admitted' then raise insufficient_privilege;end if;
   v_data=v_data||jsonb_build_object('doctor_id',v_doctor_id,'doctor_name',v_doctor.full_name,'nurse_ids',v_nurses,'clearances','{}'::jsonb);
  elsif v_action='consent' then
   if not v_desk then raise insufficient_privilege;end if;
   if v_consent is null or v_consent not in ('pending','recorded','declined') or v_consent='recorded' and length(v_ref)=0 then raise invalid_parameter_value;end if;v_data=v_data||jsonb_build_object('consent_status',v_consent,'consent_reference',v_ref);
  elsif v_action='care' then
   if not v_assigned or v_kind in ('medication_order','care_task','discharge_summary') and v_role<>'doctor' or v_kind in ('administration','task_completion','handover') and v_role<>'nurse' then raise insufficient_privilege;end if;
   if v_kind is null or v_kind not in ('observation','progress','medication_order','administration','care_task','task_completion','handover','escalation','acknowledgement','discharge_summary') or v_occurs is null or v_occurs>v_stamp+interval '5 minutes' or length(v_body)<3 then raise invalid_parameter_value;end if;
   if v_e.status<>'admitted' and v_correct is null and v_kind<>'discharge_summary' then raise exception 'Admission no longer active';end if;
   if v_correct is not null then
    select c.* into v_original from public.inpatient_care c where c.id=v_correct and c.episode_id=v_id;
    if v_original.id is null or v_original.data->>'kind'<>v_kind or exists(select 1 from public.inpatient_care c where c.data->>'corrects_id'=v_correct::text) then raise exception 'Current matching care record required';end if;if length(v_reason)<5 then raise invalid_parameter_value;end if;
   end if;
   if v_kind in ('administration','task_completion','acknowledgement') then
    select c.* into v_related from public.inpatient_care c where c.id=v_link and c.episode_id=v_id;
    if v_related.id is null or v_related.data->>'kind'<>(case when v_kind='administration' then 'medication_order' when v_kind='task_completion' then 'care_task' else 'escalation' end) or exists(select 1 from public.inpatient_care c where c.data->>'corrects_id'=v_link::text) then raise exception 'Current order/task required';end if;
    if v_correct is null and exists(select 1 from public.inpatient_care c where c.data->>'related_id'=v_link::text and c.data->>'kind'=v_kind) then raise exception 'Already documented';end if;
    if v_correct is not null and v_original.data->>'related_id' is distinct from v_link::text then raise exception 'Preserve order link';end if;
   end if;
   if v_kind='administration' and (v_outcome is null or v_outcome not in ('given','omitted') or v_outcome='omitted' and length(v_reason)<5) then raise invalid_parameter_value;end if;
   if v_kind='medication_order' and (not exists(select 1 from public.medicine_catalogue m where m.id=(p_input->>'medicine_id')::uuid and (m.data->>'active')::boolean) or length(coalesce(p_input->>'dose',''))=0 or length(coalesce(p_input->>'route',''))=0 or length(p_input->>'dose')>300 or length(p_input->>'route')>300 or v_due is null) then raise invalid_parameter_value;end if;
   if v_kind='discharge_summary' and (length(v_body)<10 or length(trim(coalesce(p_input->>'discharge_medicines','')))=0 or length(trim(coalesce(p_input->>'follow_up','')))=0) then raise invalid_parameter_value;end if;
   v_id=gen_random_uuid();
   insert into public.inpatient_care(id,episode_id,data) values(v_id,v_e.id,jsonb_build_object('id',v_id,'episode_id',v_e.id,'kind',v_kind,'body',case when v_correct is null then v_body else v_body||E'\nCorrection reason: '||v_reason end,'actor_id',v_actor.id,'actor_name',v_actor.full_name,'at',v_stamp,'occurred_at',v_occurs,'related_id',v_link,'medicine_id',case when v_kind='administration' then v_related.data->>'medicine_id' else p_input->>'medicine_id' end,'dose',case when v_kind='administration' then v_related.data->>'dose' else p_input->>'dose' end,'route',case when v_kind='administration' then v_related.data->>'route' else p_input->>'route' end,'due_at',case when v_kind='administration' then v_related.data->>'due_at' else p_input->>'due_at' end,'outcome',v_outcome,'corrects_id',v_correct,'discharge_medicines',coalesce(p_input->>'discharge_medicines',''),'follow_up',coalesce(p_input->>'follow_up','')));
   v_data=jsonb_set(v_data,'{clearances}',(v_data->'clearances')-'nursing'-'pharmacy');
  elsif v_action='money' then
   if not v_finance then raise insufficient_privilege;end if;
   if v_kind is null or v_kind not in ('charge','deposit','concession','refund','reversal','final_bill','payer_status') or coalesce(p_input->>'amount','')!~'^[0-9]+$' or length(v_ref)<3 or length(v_reason)<5 then raise invalid_parameter_value;end if;
   v_amount=(p_input->>'amount')::bigint;if v_amount>100000000 or v_kind in ('charge','deposit','concession','refund','reversal') and v_amount=0 then raise invalid_parameter_value;end if;
   if v_kind in ('concession','refund','reversal','payer_status') and not v_admin then raise insufficient_privilege;end if;
   select m.* into v_m_related from public.inpatient_money m where m.id=v_link and m.episode_id=v_e.id;
   if v_kind='refund' and (v_m_related.id is null or v_m_related.data->>'kind'<>'deposit' or v_amount>(v_m_related.data->>'amount')::bigint-(select coalesce(sum((m.data->>'amount')::bigint),0) from public.inpatient_money m where m.episode_id=v_e.id and m.data->>'kind'='refund' and m.data->>'related_id'=v_link::text)) then raise exception 'Refund exceeds deposit';end if;
   if v_kind='reversal' and (v_m_related.id is null or v_m_related.data->>'kind'<>'charge' or v_amount<>(v_m_related.data->>'amount')::bigint or exists(select 1 from public.inpatient_money m where m.data->>'kind'='reversal' and m.data->>'related_id'=v_link::text)) then raise exception 'Unreversed matching charge required';end if;
   if v_kind='concession' and v_amount>(select coalesce(sum(case when m.data->>'kind'='charge' then (m.data->>'amount')::bigint when m.data->>'kind' in ('concession','reversal') then -(m.data->>'amount')::bigint else 0 end),0) from public.inpatient_money m where m.episode_id=v_e.id) then raise exception 'Concession exceeds charges';end if;
   if v_kind='final_bill' then v_amount=private.inpatient_balance(v_e.id);if v_amount<0 then raise exception 'Refund credit before final bill';end if;end if;
   if v_kind='payer_status' and (v_category is null or v_category not in ('pending','self_pay','credit_authorized','settled')) then raise invalid_parameter_value;end if;
   v_id=gen_random_uuid();insert into public.inpatient_money(id,episode_id,data) values(v_id,v_e.id,jsonb_build_object('id',v_id,'episode_id',v_e.id,'kind',v_kind,'amount',v_amount,'category',v_category,'reference',v_ref,'reason',v_reason,'related_id',v_link,'actor_id',v_actor.id,'at',v_stamp));v_data=jsonb_set(v_data,'{clearances}',(v_data->'clearances')-'billing');
  elsif v_action='clearance' then
   if v_category is null or not(v_category='nursing' and v_role='nurse' and v_assigned or v_category='pharmacy' and v_role='pharmacist' or v_category='billing' and v_finance) or length(v_ref)<3 then raise insufficient_privilege;end if;
   if v_category='billing' then
    select m.* into v_final from public.inpatient_money m where m.episode_id=v_e.id and m.data->>'kind'='final_bill' order by m.sequence desc limit 1;
    select m.* into v_latest from public.inpatient_money m where m.episode_id=v_e.id and m.data->>'kind'<>'payer_status' order by m.sequence desc limit 1;
    select m.* into v_payer from public.inpatient_money m where m.episode_id=v_e.id and m.data->>'kind'='payer_status' order by m.sequence desc limit 1;
    v_balance=private.inpatient_balance(v_e.id);
    if v_final.id is null or v_latest.id<>v_final.id or v_balance<0 or v_balance>0 and coalesce(v_payer.data->>'category','')<>'credit_authorized' then raise exception 'Current final bill and settlement or authorized credit required';end if;
   end if;
   v_data=jsonb_set(v_data,array['clearances',v_category],jsonb_build_object('actor_id',v_actor.id,'reference',v_ref,'at',v_stamp));
  elsif v_action='discharge' then
   if v_role<>'doctor' or not v_assigned or v_e.status<>'admitted' or not exists(select 1 from public.inpatient_care c where c.episode_id=v_e.id and c.data->>'kind'='discharge_summary') then raise insufficient_privilege;end if;
   if not(v_data->'clearances'?'nursing') or not(v_data->'clearances'?'pharmacy') then raise exception 'Nursing and pharmacy review required';end if;
   update public.hospital_beds b set version=b.version+1,data=b.data||jsonb_build_object('version',b.version+1) where b.id=v_e.bed_id;v_data=v_data||jsonb_build_object('status','discharged','discharged_at',v_stamp,'bed_id',null);
  elsif v_action='close' then
   if not v_finance or v_e.status<>'discharged' or not(v_data->'clearances'?'billing') or not(v_data->'clearances'?'nursing') or not(v_data->'clearances'?'pharmacy') then raise exception 'Clinical discharge and all clearances required';end if;v_data=v_data||jsonb_build_object('status','closed','closed_at',v_stamp);
  end if;
  v_data=v_data||jsonb_build_object('version',v_version+1,'events',(v_data->'events')||jsonb_build_array(jsonb_build_object('action',v_action,'actor_id',v_actor.id,'reason',v_reason,'at',v_stamp)));
  update public.inpatient_episodes e set data=v_data,version=v_version+1,status=v_data->>'status',doctor_id=(v_data->>'doctor_id')::uuid,bed_id=(v_data->>'bed_id')::uuid where e.id=v_e.id;
 end if;
 v_result=jsonb_build_object('id',v_id);insert into private.inpatient_requests values(v_req,v_actor.id,p_input,v_result);return v_result;
end $$;
revoke all on function public.inpatient_read(),public.inpatient_command(jsonb) from public,anon,service_role;
grant execute on function public.inpatient_read(),public.inpatient_command(jsonb) to authenticated;

