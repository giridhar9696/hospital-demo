-- Existing uploaded report summaries receive the same audited-read boundary as new notes.
revoke select on public.medical_reports from anon,authenticated;
create or replace function public.read_patient_reports(p_patient_id uuid)
returns setof public.medical_reports language plpgsql security definer set search_path = '' as $$
declare actor public.profiles;
begin
  select * into actor from public.profiles where id=(select auth.uid());
  if actor.id is null or not (
    (actor.role='patient' and exists(select 1 from public.patients p where p.id=p_patient_id and p.profile_id=actor.id))
    or private.assigned_patient(p_patient_id)
  ) then raise insufficient_privilege using message='Patient report access is not permitted'; end if;
  insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref)
  values(actor.id,actor.full_name,actor.role,'READ','medical_reports',p_patient_id::text);
  return query select * from public.medical_reports where patient_id=p_patient_id;
end;
$$;
revoke all on function public.read_patient_reports(uuid) from public,anon;
grant execute on function public.read_patient_reports(uuid) to authenticated;

create or replace function public.read_own_reports()
returns setof public.medical_reports language plpgsql security definer set search_path = '' as $$
declare p uuid;
begin
  if private.actor_role() is distinct from 'patient' then return; end if;
  select id into p from public.patients where profile_id=(select auth.uid());
  if p is null then raise exception 'Patient identity is missing'; end if;
  return query select * from public.read_patient_reports(p);
end;
$$;
revoke all on function public.read_own_reports() from public,anon;
grant execute on function public.read_own_reports() to authenticated;

create or replace function private.keep_amendment() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'Clinical amendments are append only'; end;
$$;
create trigger keep_amendment before update or delete on public.clinical_amendments
for each row execute function private.keep_amendment();
