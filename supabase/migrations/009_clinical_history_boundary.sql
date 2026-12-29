create or replace function public.consultation_read(p_visit_id uuid) returns jsonb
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
   and n.finalized_at <= case when v.status='completed' then coalesce((current_note->'note'->>'finalized_at')::timestamptz,v.updated_at) else now() end
 ) x;
 insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref)
 select id,full_name,role,'READ_HISTORY','clinical_notes',v.id::text from public.profiles where id=auth.uid();
 return jsonb_build_object(
  'visit',jsonb_build_object('id',v.id,'status',v.status,'queue_version',v.queue_version,'date',coalesce(v.queue_at::date,(v.created_at at time zone 'Asia/Kolkata')::date)),
  'patient',(select jsonb_build_object('id',id,'full_name',full_name,'patient_code',patient_code,'date_of_birth',date_of_birth,'gender',gender) from public.patients where id=v.patient_id),
  'doctor',(select jsonb_build_object('id',id,'full_name',full_name,'registration_number',registration_number) from public.doctors where id=v.doctor_id),
  'note',current_note->'note','amendments',coalesce(current_note->'amendments','[]'::jsonb),'history',previous);
end $$;


