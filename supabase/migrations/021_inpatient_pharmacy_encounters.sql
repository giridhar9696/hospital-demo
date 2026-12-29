alter table public.prescriptions alter column visit_id drop not null;
alter table public.prescriptions add column episode_id uuid references public.inpatient_episodes(id);
alter table public.prescriptions add constraint prescription_encounter_required check ((visit_id is not null)::integer+(episode_id is not null)::integer=1);
create function private.pharmacy_encounter_allowed(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.lab_visit_allowed(p_id) or (private.actor_role()::text='doctor' and private.inpatient_assigned(p_id));
$$;
revoke all on function private.pharmacy_encounter_allowed(uuid) from public,anon,authenticated,service_role;
create or replace function public.pharmacy_read() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_role text=private.actor_role()::text; v_actor public.profiles; v_cat jsonb; v_rx jsonb; v_batches jsonb; v_entries jsonb; v_visits jsonb;
begin
 if v_role is null or v_role not in ('doctor','pharmacist','hospital_admin','super_admin') then raise insufficient_privilege;end if;
 select p.* into v_actor from public.profiles p where p.id=auth.uid();
 select coalesce(jsonb_agg(c.data order by c.data->>'code'),'[]') into v_cat from public.medicine_catalogue c;
 select coalesce(jsonb_agg(p.data order by p.data->>'signed_at'),'[]') into v_rx from public.prescriptions p where v_role='pharmacist' or (v_role='doctor' and private.pharmacy_encounter_allowed(coalesce(p.visit_id,p.episode_id)));
 select coalesce(jsonb_agg(to_jsonb(b) order by b.expires_on,b.id),'[]') into v_batches from public.medicine_batches b where v_role<>'doctor';
 select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at,e.id),'[]') into v_entries from public.stock_entries e where v_role<>'doctor' or exists(select 1 from public.prescriptions p where p.id=e.prescription_id and private.pharmacy_encounter_allowed(coalesce(p.visit_id,p.episode_id)));
 select coalesce(jsonb_agg(x.data),'[]') into v_visits from (
 select jsonb_build_object('id',v.id,'patient_name',p.full_name,'patient_code',p.patient_code) data from public.visits v join public.patients p on p.id=v.patient_id where v_role='doctor' and private.lab_visit_allowed(v.id)
 union all select jsonb_build_object('id',e.id,'patient_name',e.data->>'patient_name','patient_code',e.data->>'patient_code'||' · IP') from public.inpatient_episodes e where v_role='doctor' and private.inpatient_assigned(e.id) and e.status='admitted') x;
 insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref) values(v_actor.id,v_actor.full_name,v_actor.role,'READ','pharmacy','worklist');
 return jsonb_build_object('catalogue',v_cat,'prescriptions',v_rx,'batches',v_batches,'entries',v_entries,'visits',v_visits);
end $$;
create or replace function public.pharmacy_command(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_role text=private.actor_role()::text; v_actor public.profiles; v_req uuid=(p_input->>'request_id')::uuid; v_id uuid=(p_input->>'id')::uuid;
 v_action text=p_input->>'action'; v_version integer=(p_input->>'version')::integer; v_prior private.pharmacy_requests;
 v_m public.medicine_catalogue; v_a public.medicine_catalogue; v_b public.medicine_batches; v_old public.prescriptions; v_rx public.prescriptions;
 v_visit public.visits; v_episode public.inpatient_episodes; v_patient public.patients; v_root uuid; v_old_id uuid=(p_input->>'replaces_id')::uuid;
 v_data jsonb; v_line jsonb; v_lines jsonb='[]'; v_alt jsonb; v_alts jsonb; v_next jsonb; v_result jsonb; v_stamp timestamptz=clock_timestamp();
 v_qty integer; v_issued integer; v_medicine uuid; v_line_id uuid; v_reference text=trim(p_input->>'reference'); v_reason text=trim(p_input->>'reason'); v_lot text=trim(p_input->>'lot'); v_expiry date;
begin
 if v_role is null or v_role not in ('doctor','pharmacist','hospital_admin','super_admin') then raise insufficient_privilege;end if;
 if v_req is null or v_id is null or v_version is null or v_version<0 or v_action is null or v_action not in ('catalogue','stock','sign','dispense') or v_reason is null or length(v_reason)>300 or v_reference is null or length(v_reference)>150 then raise invalid_parameter_value;end if;
 select p.* into v_actor from public.profiles p where p.id=auth.uid();
 perform pg_advisory_xact_lock(hashtextextended(v_req::text,0));
 select r.* into v_prior from private.pharmacy_requests r where r.id=v_req;
 if found then if v_prior.actor_id<>v_actor.id or v_prior.payload<>p_input then raise exception 'Request already used';end if;return v_prior.result;end if;
 if v_action<>'catalogue' and coalesce((p_input->>'confirmed')::boolean,false)=false then raise invalid_parameter_value;end if;
 if v_action='catalogue' then
  if v_role not in ('hospital_admin','super_admin') then raise insufficient_privilege;end if;
  v_data=p_input->'medicine';
  if jsonb_typeof(v_data) is distinct from 'object' or jsonb_typeof(v_data->'active') is distinct from 'boolean' or exists(select 1 from unnest(array['code','name','strength','form','unit']) k where jsonb_typeof(v_data->k) is distinct from 'string' or length(trim(v_data->>k))=0 or length(v_data->>k)>300) then raise invalid_parameter_value;end if;
  perform pg_advisory_xact_lock(hashtextextended(v_id::text,1));select c.* into v_m from public.medicine_catalogue c where c.id=v_id for update;
  if coalesce(v_m.version,0)<>v_version then raise exception 'Medicine changed';end if;
  if v_m.id is not null and (exists(select 1 from public.medicine_batches b where b.medicine_id=v_id) or exists(select 1 from public.inpatient_care c where c.data->>'medicine_id'=v_id::text) or exists(select 1 from public.prescriptions p,jsonb_array_elements(p.data->'lines') l where l->'medicine'->>'id'=v_id::text or exists(select 1 from jsonb_array_elements(l->'alternatives') a where a->>'id'=v_id::text))) and exists(select 1 from unnest(array['strength','form','unit']) k where v_m.data->>k<>v_data->>k) then raise exception 'Used medicine identity cannot change';end if;
  v_data=jsonb_build_object('id',v_id,'code',upper(trim(v_data->>'code')),'name',trim(v_data->>'name'),'strength',trim(v_data->>'strength'),'form',trim(v_data->>'form'),'unit',trim(v_data->>'unit'),'active',(v_data->>'active')::boolean,'version',v_version+1);
  insert into public.medicine_catalogue values(v_id,v_data,v_version+1) on conflict(id) do update set data=excluded.data,version=excluded.version;
 elsif v_action='stock' then
  if v_role<>'pharmacist' then raise insufficient_privilege;end if;
  if coalesce(p_input->>'quantity','')!~'^-?[0-9]+$' then raise invalid_parameter_value;end if;v_qty=(p_input->>'quantity')::integer;
  v_medicine=(p_input->>'medicine_id')::uuid;v_expiry=(p_input->>'expires_on')::date;
  if v_qty=0 or abs(v_qty::bigint)>100000 or length(v_reason)<5 or length(v_reference)<3 or v_lot is null or length(v_lot)=0 or length(v_lot)>100 or v_expiry is null or to_char(v_expiry,'YYYY-MM-DD')<>p_input->>'expires_on' then raise invalid_parameter_value;end if;
  select c.* into v_m from public.medicine_catalogue c where c.id=v_medicine and (c.data->>'active')::boolean for share;if v_m.id is null then raise exception 'Active medicine required';end if;
  perform pg_advisory_xact_lock(hashtextextended(v_id::text,1));select b.* into v_b from public.medicine_batches b where b.id=v_id for update;
  if coalesce(v_b.version,0)<>v_version then raise exception 'Batch changed';end if;
  if v_b.id is not null and (v_b.medicine_id<>v_medicine or v_b.lot<>v_lot or v_b.expires_on<>v_expiry) then raise exception 'Batch identity cannot change';end if;
  if coalesce(v_b.quantity,0)+v_qty<0 then raise exception 'Insufficient stock';end if;
  insert into public.medicine_batches values(v_id,v_medicine,v_lot,v_expiry,coalesce(v_b.quantity,0)+v_qty,v_version+1) on conflict(id) do update set quantity=excluded.quantity,version=excluded.version;
  insert into public.stock_entries values(gen_random_uuid(),v_id,v_qty,v_actor.id,v_reference,v_reason,v_stamp,null,null);
 elsif v_action='sign' then
  if v_role<>'doctor' or not private.pharmacy_encounter_allowed(v_id) then raise insufficient_privilege;end if;
  select v.* into v_visit from public.visits v where v.id=v_id for update;
  if v_visit.id is null then select e.* into v_episode from public.inpatient_episodes e where e.id=v_id for update; if v_episode.id is null or v_episode.status<>'admitted' then raise exception 'Active inpatient encounter required';end if;v_visit.id=v_episode.id;v_visit.patient_id=v_episode.patient_id;v_visit.doctor_id=v_episode.doctor_id;v_visit.status='in_consultation';end if;
  if not private.pharmacy_encounter_allowed(v_id) or v_visit.status not in ('in_consultation','completed') then raise insufficient_privilege;end if;
  if jsonb_typeof(p_input->'lines') is distinct from 'array' or jsonb_array_length(p_input->'lines') not between 1 and 30 then raise invalid_parameter_value;end if;
  if v_old_id is not null then
   select p.* into v_old from public.prescriptions p where p.id=v_old_id and (p.visit_id=v_id or p.episode_id=v_id);
   if v_old.id is null or exists(select 1 from public.prescriptions p where p.data->>'replaces_id'=v_old_id::text) then raise exception 'Current prescription required';end if;
   if length(v_reason)<5 then raise invalid_parameter_value;end if;v_root=v_old.root_id;
  elsif exists(select 1 from public.prescriptions p where (p.visit_id=v_id or p.episode_id=v_id)) then raise exception 'Correct current prescription';end if;
  for v_line in select value from jsonb_array_elements(p_input->'lines') loop
   v_line_id=(v_line->>'id')::uuid;
   if v_line_id is null or coalesce(v_line->>'quantity','')!~'^[0-9]+$' then raise invalid_parameter_value;end if;v_qty=(v_line->>'quantity')::integer;
   if v_qty not between 1 and 100000 or exists(select 1 from jsonb_array_elements(v_lines) l where l->>'id'=v_line_id::text) or exists(select 1 from unnest(array['dose','route','frequency','duration']) k where jsonb_typeof(v_line->k) is distinct from 'string' or length(trim(v_line->>k))=0 or length(v_line->>k)>300) or jsonb_typeof(v_line->'instructions') is distinct from 'string' or length(v_line->>'instructions')>1000 then raise invalid_parameter_value;end if;
   select c.* into v_m from public.medicine_catalogue c where c.id=(v_line->'medicine'->>'id')::uuid and (c.data->>'active')::boolean for share;if v_m.id is null then raise exception 'Active medicine required';end if;
   v_alts='[]';if jsonb_typeof(v_line->'alternatives') is distinct from 'array' or jsonb_array_length(v_line->'alternatives')>5 then raise invalid_parameter_value;end if;
   for v_alt in select value from jsonb_array_elements(v_line->'alternatives') loop
    select c.* into v_a from public.medicine_catalogue c where c.id=(v_alt->>'id')::uuid and (c.data->>'active')::boolean for share;
    if v_a.id is null or v_a.id=v_m.id or v_a.data->>'unit'<>v_m.data->>'unit' then raise exception 'Approved alternative and identical stock unit required';end if;v_alts=v_alts||jsonb_build_array(v_a.data);
   end loop;
   v_lines=v_lines||jsonb_build_array(jsonb_build_object('id',v_line_id,'medicine',v_m.data,'alternatives',v_alts,'quantity',v_qty,'dose',trim(v_line->>'dose'),'route',trim(v_line->>'route'),'frequency',trim(v_line->>'frequency'),'duration',trim(v_line->>'duration'),'instructions',trim(v_line->>'instructions')));
  end loop;
  if v_old.id is not null then
   for v_line in select value from jsonb_array_elements(v_old.data->'lines') loop
    select coalesce(-sum(e.quantity),0) into v_issued from public.stock_entries e join public.prescriptions p on p.id=e.prescription_id where p.root_id=v_root and e.line_id=(v_line->>'id')::uuid and e.quantity<0;
    select l.value into v_next from jsonb_array_elements(v_lines) l where l.value->>'id'=v_line->>'id';
    if v_issued>0 and (v_next is null or v_next->'medicine'->>'id'<>v_line->'medicine'->>'id' or (v_next->>'quantity')::integer<v_issued) then raise exception 'Preserve issued lines and quantities';end if;
   end loop;
  end if;
  select p.* into v_patient from public.patients p where p.id=v_visit.patient_id;
  v_id=gen_random_uuid();v_root=coalesce(v_root,v_id);v_data=jsonb_build_object('id',v_id,'root_id',v_root,'episode_id',v_episode.id,'visit_id',v_visit.id,'patient_id',v_patient.id,'patient_name',v_patient.full_name,'patient_code',v_patient.patient_code,'doctor_id',v_visit.doctor_id,'doctor_name',v_actor.full_name,'lines',v_lines,'signed_at',v_stamp,'reason',v_reason,'replaces_id',v_old_id);
  insert into public.prescriptions(id,visit_id,root_id,data,episode_id) values(v_id,case when v_episode.id is null then v_visit.id else null end,v_root,v_data,v_episode.id);
  if v_episode.id is not null then update public.inpatient_episodes e set version=e.version+1,data=e.data||jsonb_build_object('version',e.version+1,'clearances',(e.data->'clearances')-'pharmacy'-'nursing') where e.id=v_episode.id;end if;
 else
  if v_role<>'pharmacist' then raise insufficient_privilege;end if;
  select p.* into v_rx from public.prescriptions p where p.id=v_id;
  if v_rx.id is null then raise exception 'Signed prescription required';end if;
  if v_rx.episode_id is not null then select e.* into v_episode from public.inpatient_episodes e where e.id=v_rx.episode_id for update;if v_episode.status='closed' then raise exception 'Inpatient account closed';end if;else perform 1 from public.visits v where v.id=v_rx.visit_id for update;end if;
  if exists(select 1 from public.prescriptions p where p.data->>'replaces_id'=v_id::text) then raise exception 'Prescription replaced';end if;
  v_line_id=(p_input->>'line_id')::uuid;select l.value into v_line from jsonb_array_elements(v_rx.data->'lines') l where l.value->>'id'=v_line_id::text;
  select b.* into v_b from public.medicine_batches b where b.id=(p_input->>'batch_id')::uuid for update;
  if coalesce(p_input->>'quantity','')!~'^[0-9]+$' then raise invalid_parameter_value;end if;v_qty=(p_input->>'quantity')::integer;
  if v_qty not between 1 and 100000 or length(v_reference)<3 then raise invalid_parameter_value;end if;
  if v_line is null or v_b.id is null or not(v_b.medicine_id::text=v_line->'medicine'->>'id' or exists(select 1 from jsonb_array_elements(v_line->'alternatives') a where a->>'id'=v_b.medicine_id::text)) then raise exception 'Matching prescribed medicine or approved alternative required';end if;
  if v_b.expires_on<=(v_stamp at time zone 'Asia/Kolkata')::date then raise exception 'Expired stock';end if;
  select coalesce(-sum(e.quantity),0) into v_issued from public.stock_entries e join public.prescriptions p on p.id=e.prescription_id where p.root_id=v_rx.root_id and e.line_id=v_line_id and e.quantity<0;
  if v_b.quantity<v_qty or (v_line->>'quantity')::integer-v_issued<v_qty then raise exception 'Quantity exceeds stock or prescription';end if;
  update public.medicine_batches b set quantity=b.quantity-v_qty,version=b.version+1 where b.id=v_b.id;
  v_id=gen_random_uuid();insert into public.stock_entries values(v_id,v_b.id,-v_qty,v_actor.id,v_reference,'Prescription dispensing',v_stamp,v_rx.id,v_line_id);
  if v_episode.id is not null then update public.inpatient_episodes e set version=e.version+1,data=e.data||jsonb_build_object('version',e.version+1,'clearances',(e.data->'clearances')-'pharmacy') where e.id=v_episode.id;end if;
 end if;
 v_result=jsonb_build_object('id',v_id);insert into private.pharmacy_requests values(v_req,v_actor.id,p_input,v_result);return v_result;
end $$;

