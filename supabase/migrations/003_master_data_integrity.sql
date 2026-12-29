-- Preserve the existing doctor-creation workflow as a single database transaction.
create or replace function public.create_doctor_with_schedule(p_doctor jsonb)
returns public.doctors language plpgsql security definer set search_path = '' as $$
declare d public.doctors;
begin
  if not coalesce(public.is_staff_role(),false) then
    raise insufficient_privilege using message='Administrator access required'; end if;
  if length(trim(coalesce(p_doctor->>'full_name','')))<3 or (p_doctor->>'consultation_fee')::integer<0 then
    raise exception 'Valid doctor details required'; end if;
  insert into public.doctors(slug,full_name,designation,qualification,specialization,department_id,
    experience_years,registration_number,languages,biography,consultation_fee,image_url,availability_label,is_featured,is_active)
  values(p_doctor->>'slug',p_doctor->>'full_name',p_doctor->>'designation',p_doctor->>'qualification',p_doctor->>'specialization',
    (p_doctor->>'department_id')::uuid,coalesce((p_doctor->>'experience_years')::integer,0),p_doctor->>'registration_number',
    array(select jsonb_array_elements_text(coalesce(p_doctor->'languages','["English"]'))),p_doctor->>'biography',
    (p_doctor->>'consultation_fee')::integer,p_doctor->>'image_url',coalesce(p_doctor->>'availability_label','Mon – Sat'),
    coalesce((p_doctor->>'is_featured')::boolean,false),coalesce((p_doctor->>'is_active')::boolean,true)) returning * into d;
  insert into public.doctor_schedules(doctor_id,day_of_week,start_time,end_time,slot_duration_minutes)
  select d.id,n,'09:30'::time,case when n=6 then '13:30'::time else '17:00'::time end,30
  from generate_series(1,6) n;
  return d;
end;
$$;
revoke all on function public.create_doctor_with_schedule(jsonb) from public,anon;
grant execute on function public.create_doctor_with_schedule(jsonb) to authenticated;

-- Direct table callers cannot choose a cheaper package or claim an online collection.
create or replace function private.package_booking_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pat public.patients; pkg public.health_packages;
begin
  select * into pat from public.patients where profile_id=(select auth.uid());
  select * into pkg from public.health_packages where id=new.package_id and is_active;
  if private.actor_role() is distinct from 'patient' or pat.id is null or pkg.id is null then
    raise insufficient_privilege using message='An authenticated patient and active package are required'; end if;
  new.patient_id=pat.id; new.patient_name=pat.full_name; new.patient_email=coalesce(pat.email,''); new.patient_phone=pat.phone;
  new.amount=pkg.offer_price; new.payment_status='pending'; new.status='pending';
  return new;
end;
$$;
create trigger package_booking_defaults before insert on public.package_bookings
for each row execute function private.package_booking_defaults();

do $$ declare t text; begin
  foreach t in array array['doctors','doctor_schedules','departments','health_packages','package_bookings',
    'hospital_settings','content_sections','feedback'] loop
    execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function private.record_change()',t);
  end loop;
end $$;
