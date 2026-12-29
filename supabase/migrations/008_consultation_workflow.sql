-- Clinical writes remain behind assignment checks and optimistic versions.
alter table public.clinical_notes add column finalization_key uuid unique;
alter table public.clinical_notes add column print_snapshot jsonb;
alter table public.clinical_amendments add column request_key uuid unique;
alter table public.clinical_amendments add column reason text not null default '';
alter table public.clinical_amendments add column patient_summary text;
alter table public.clinical_amendments add column follow_up text;
revoke all on public.clinical_notes,public.clinical_amendments from anon,authenticated;

create function private.clinical_assignment(p_visit uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if private.actor_role() is distinct from 'doctor' or not exists (
  select 1 from public.visits v join public.doctors d on d.id=v.doctor_id
  where v.id=p_visit and d.profile_id=auth.uid() and d.is_active
 ) then raise insufficient_privilege using message='Assigned doctor access required'; end if;
end $$;
revoke all on function private.clinical_assignment(uuid) from public,anon,authenticated;

create function private.validate_clinical_body(p_body jsonb) returns void
language plpgsql set search_path='' as $$
declare k text; allowed text[]=array['history','allergies','symptoms','findings','assessment','advice','internal_notes','patient_summary','follow_up'];
begin
 if p_body is null or jsonb_typeof(p_body)<>'object' then raise invalid_parameter_value; end if;
 for k in select jsonb_object_keys(p_body) loop
  if not k=any(allowed) then raise invalid_parameter_value using message='Unknown clinical field'; end if;
 end loop;
 foreach k in array allowed loop
  if jsonb_typeof(p_body->k) is distinct from 'string' or length(p_body->>k)>6000 then raise invalid_parameter_value using message='Invalid clinical field'; end if;
 end loop;
end $$;
revoke all on function private.validate_clinical_body(jsonb) from public,anon,authenticated;

create function public.consultation_read(p_visit_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.visits; current_note jsonb; previous jsonb;
begin
 select * into v from public.visits where id=p_visit_id for share;
 perform private.clinical_assignment(p_visit_id);
 current_note=public.read_visit_notes(p_visit_id);
 select coalesce(jsonb_agg(x order by x.finalized_at desc),'[]') into previous from (
  select n.id,n.visit_id,n.body,n.finalized_at,p.full_name as author_name,
   (select coalesce(jsonb_agg(jsonb_build_object('body',m.body,'reason',m.reason,'created_at',m.created_at,'author_name',mp.full_name) order by m.created_at),'[]')
    from public.clinical_amendments m join public.profiles mp on mp.id=m.author_id where m.note_id=n.id) as amendments
  from public.clinical_notes n join public.visits old on old.id=n.visit_id join public.profiles p on p.id=n.author_id
  where old.patient_id=v.patient_id and old.id<>v.id and n.status='final'
 ) x;
 insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref)
 select id,full_name,role,'READ_HISTORY','clinical_notes',v.id::text from public.profiles where id=auth.uid();
 return jsonb_build_object(
  'visit',jsonb_build_object('id',v.id,'status',v.status,'queue_version',v.queue_version,'date',coalesce(v.queue_at::date,(v.created_at at time zone 'Asia/Kolkata')::date)),
  'patient',(select jsonb_build_object('id',id,'full_name',full_name,'patient_code',patient_code,'date_of_birth',date_of_birth,'gender',gender) from public.patients where id=v.patient_id),
  'doctor',(select jsonb_build_object('id',id,'full_name',full_name,'registration_number',registration_number) from public.doctors where id=v.doctor_id),
  'note',current_note->'note','amendments',coalesce(current_note->'amendments','[]'::jsonb),'history',previous);
end $$;

create function public.consultation_save(p_visit_id uuid,p_version integer,p_body jsonb,p_finalize boolean default false,p_request_id uuid default null,p_approved boolean default false)
returns public.clinical_notes language plpgsql security definer set search_path='' as $$
declare v public.visits; prior public.visits; n public.clinical_notes; snapshot jsonb; a public.appointments;
begin
 select a1.* into a from public.appointments a1 join public.visits v1 on v1.appointment_id=a1.id where v1.id=p_visit_id for update of a1;
 select * into v from public.visits where id=p_visit_id for update;
 perform private.clinical_assignment(p_visit_id);
 perform private.validate_clinical_body(p_body);
 if p_finalize is null or p_version is null or p_version<0 then raise invalid_parameter_value; end if;
 select * into n from public.clinical_notes where visit_id=v.id for update;
 if n.status='final' then
  if p_finalize and p_approved is true and p_request_id is not null and n.finalization_key=p_request_id and n.body=p_body then return n; end if;
  raise exception 'Finalized notes require an amendment';
 end if;
 if v.status<>'in_consultation' then raise exception 'Start the consultation before saving notes'; end if;
 if coalesce(n.version,0)<>p_version then raise exception 'Stale draft. Reload before saving'; end if;
 if p_finalize then
  if p_request_id is null or p_approved is distinct from true or length(trim(p_body->>'patient_summary'))=0 or length(trim(p_body->>'follow_up'))=0 then
   raise invalid_parameter_value using message='Approve patient summary and follow-up before finalizing'; end if;
  snapshot=jsonb_build_object(
   'patient',(select jsonb_build_object('full_name',full_name,'patient_code',patient_code,'date_of_birth',date_of_birth,'gender',gender) from public.patients where id=v.patient_id),
   'doctor',(select jsonb_build_object('full_name',full_name,'registration_number',registration_number) from public.doctors where id=v.doctor_id),
   'visit_id',v.id,'visit_date',coalesce(v.queue_at::date,(v.created_at at time zone 'Asia/Kolkata')::date),
   'patient_summary',p_body->>'patient_summary','follow_up',p_body->>'follow_up','finalized_at',now());
 end if;
 if n.id is null then
  insert into public.clinical_notes(visit_id,author_id,body,version,status,finalized_at,finalization_key,print_snapshot)
  values(v.id,auth.uid(),p_body,1,case when p_finalize then 'final' else 'draft' end,case when p_finalize then now() end,
   case when p_finalize then p_request_id end,snapshot) returning * into n;
 else
  update public.clinical_notes set body=p_body,version=version+1,author_id=auth.uid(),updated_at=now(),
   status=case when p_finalize then 'final' else 'draft' end,finalized_at=case when p_finalize then now() end,
   finalization_key=case when p_finalize then p_request_id end,print_snapshot=snapshot where id=n.id returning * into n;
 end if;
 if p_finalize then
  prior=v;
  update public.visits set status='completed' where id=v.id returning * into v;
  if a.id is not null then update public.appointments set status='completed',status_history=status_history||jsonb_build_array(
   jsonb_build_object('status','completed','action','clinical_finalization','timestamp',now())) where id=a.id; end if;
  insert into public.queue_events(visit_id,doctor_id,actor_id,action,reason,before_state,after_state)
  values(v.id,v.doctor_id,auth.uid(),'complete','Consultation finalized',to_jsonb(prior),to_jsonb(v));
 end if;
 return n;
end $$;

create function public.consultation_amend(p_visit_id uuid,p_request_id uuid,p_body text,p_reason text,p_patient_summary text default null,p_follow_up text default null,p_approved boolean default false)
returns public.clinical_amendments language plpgsql security definer set search_path='' as $$
declare n public.clinical_notes; m public.clinical_amendments;
begin
 perform private.clinical_assignment(p_visit_id);
 if p_request_id is null or length(trim(coalesce(p_body,''))) not between 1 and 6000 or length(trim(coalesce(p_reason,''))) not between 5 and 300 then raise invalid_parameter_value; end if;
 if p_patient_summary is not null or p_follow_up is not null then
  if p_approved is distinct from true or (p_patient_summary is not null and length(trim(p_patient_summary)) not between 1 and 6000)
   or (p_follow_up is not null and length(trim(p_follow_up)) not between 1 and 6000) then raise invalid_parameter_value; end if;
 end if;
 perform 1 from public.visits where id=p_visit_id for share;
 perform private.clinical_assignment(p_visit_id);
 select * into n from public.clinical_notes where visit_id=p_visit_id and status='final';
 if n.id is null then raise exception 'Only finalized notes can be amended'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,5));
 select * into m from public.clinical_amendments where request_key=p_request_id;
 if m.id is not null then
  if m.note_id<>n.id or m.author_id<>auth.uid() or m.body is distinct from trim(p_body) or m.reason is distinct from trim(p_reason)
   or m.patient_summary is distinct from p_patient_summary or m.follow_up is distinct from p_follow_up then raise invalid_parameter_value; end if;
  return m;
 end if;
 insert into public.clinical_amendments(note_id,author_id,body,reason,request_key,patient_summary,follow_up)
 values(n.id,auth.uid(),trim(p_body),trim(p_reason),p_request_id,p_patient_summary,p_follow_up) returning * into m;
 return m;
end $$;

create function public.consultation_summary(p_visit_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n public.clinical_notes; additions jsonb;
begin
 perform 1 from public.visits where id=p_visit_id for share;
 perform private.clinical_assignment(p_visit_id);
 select * into n from public.clinical_notes where visit_id=p_visit_id and status='final';
 if n.id is null or n.print_snapshot is null then raise exception 'No approved finalized patient summary'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'author_name',p.full_name,'created_at',m.created_at,'patient_summary',m.patient_summary,'follow_up',m.follow_up) order by m.created_at,m.id),'[]')
 into additions from public.clinical_amendments m join public.profiles p on p.id=m.author_id
 where m.note_id=n.id and (m.patient_summary is not null or m.follow_up is not null);
 insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref)
 select id,full_name,role,'PRINT_SUMMARY','clinical_notes',p_visit_id::text from public.profiles where id=auth.uid();
 return n.print_snapshot||jsonb_build_object('amendments',additions);
end $$;
revoke all on function public.consultation_read(uuid),public.consultation_save(uuid,integer,jsonb,boolean,uuid,boolean),
 public.consultation_amend(uuid,uuid,text,text,text,text,boolean),public.consultation_summary(uuid) from public,anon;
grant execute on function public.consultation_read(uuid),public.consultation_save(uuid,integer,jsonb,boolean,uuid,boolean),
 public.consultation_amend(uuid,uuid,text,text,text,text,boolean),public.consultation_summary(uuid) to authenticated;
