-- Reception operations share the website's slot allocator and patient/visit records.
alter table public.patients add column if not exists reception_registration_key uuid unique;
alter table public.visits add column if not exists reception_request_key uuid unique;
alter table public.appointments add column if not exists booking_source text not null default 'online'
  check (booking_source in ('online','walk_in'));

create or replace function private.require_reception() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.actor_role() is null or private.actor_role() not in ('super_admin','hospital_admin','receptionist') then
    raise insufficient_privilege using message='Reception access required'; end if;
end;
$$;
revoke all on function private.require_reception() from public,anon,authenticated;

create or replace function public.reception_search_patients(p_query text)
returns table(id uuid,patient_code text,full_name text,phone text,email text,date_of_birth date,gender text,is_active boolean,profile_linked boolean)
language plpgsql security definer set search_path = '' as $$
declare q text=trim(p_query); digits text=regexp_replace(p_query,'[^0-9]','','g');
begin
  perform private.require_reception();
  if q is null or length(q)<2 or length(q)>100 then raise invalid_parameter_value using message='Search needs 2 to 100 characters'; end if;
  return query select p.id,p.patient_code,p.full_name,p.phone,p.email,p.date_of_birth,p.gender,p.is_active,p.profile_id is not null
  from public.patients p where strpos(lower(p.full_name),lower(q))>0 or strpos(lower(p.patient_code),lower(q))>0
    or (length(digits)>=3 and strpos(regexp_replace(p.phone,'[^0-9]','','g'),digits)>0)
  order by p.full_name,p.patient_code limit 50;
end;
$$;

create or replace function public.reception_register_patient(p_request_id uuid,p_details jsonb)
returns public.patients language plpgsql security definer set search_path = '' as $$
declare p public.patients; name text=trim(p_details->>'full_name'); phone text=trim(p_details->>'phone');
  email text=nullif(trim(p_details->>'email'),''); dob date=nullif(p_details->>'date_of_birth','')::date;
begin
  perform private.require_reception();
  if p_request_id is null or name is null or length(name) not between 2 and 100 or phone is null
    or length(phone)>20 or length(regexp_replace(phone,'[^0-9]','','g')) not between 10 and 15
    or phone !~ '^\+?[0-9 ()-]+$'
    or (email is not null and (length(email)>254 or email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    or coalesce(p_details->>'gender','Prefer not to say') not in ('Female','Male','Other','Prefer not to say')
    or length(coalesce(p_details->>'address',''))>300
    or length(coalesce(p_details->>'emergency_contact_name',''))>100
    or length(coalesce(p_details->>'emergency_contact_phone',''))>20
    or dob>(now() at time zone 'Asia/Kolkata')::date then
    raise invalid_parameter_value using message='Valid registration details required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
  select * into p from public.patients where reception_registration_key=p_request_id;
  if p.id is not null then
    if p.full_name is distinct from name or p.phone is distinct from phone or p.email is distinct from email
      or p.date_of_birth is distinct from dob or p.gender is distinct from coalesce(p_details->>'gender','Prefer not to say')
      or p.address is distinct from coalesce(p_details->>'address','')
      or p.emergency_contact_name is distinct from coalesce(p_details->>'emergency_contact_name','')
      or p.emergency_contact_phone is distinct from coalesce(p_details->>'emergency_contact_phone','') then
      raise invalid_parameter_value using message='Registration request already saved with different details'; end if;
    return p;
  end if;
  insert into public.patients(full_name,phone,email,date_of_birth,gender,address,emergency_contact_name,emergency_contact_phone,reception_registration_key)
  values(name,phone,email,dob,coalesce(p_details->>'gender','Prefer not to say'),coalesce(p_details->>'address',''),
    coalesce(p_details->>'emergency_contact_name',''),coalesce(p_details->>'emergency_contact_phone',''),p_request_id) returning * into p;
  return p;
end;
$$;

create or replace function public.reception_book_visit(p_request_id uuid,p_patient_id uuid,p_doctor_id uuid,p_date date,p_time time,p_confirmed boolean)
returns public.visits language plpgsql security definer set search_path = '' as $$
declare p public.patients; d public.doctors; a public.appointments; v public.visits;
begin
  perform private.require_reception();
  if p_request_id is null or p_confirmed is distinct from true then
    raise invalid_parameter_value using message='Confirm patient identity before saving'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
  select * into v from public.visits where reception_request_key=p_request_id;
  if v.id is not null then
    select * into a from public.appointments where id=v.appointment_id;
    if v.patient_id is distinct from p_patient_id or v.doctor_id is distinct from p_doctor_id
      or a.appointment_date is distinct from p_date or a.slot_time is distinct from p_time then
      raise invalid_parameter_value using message='Visit request already saved with different details'; end if;
    return v;
  end if;
  select * into p from public.patients where id=p_patient_id and is_active;
  select * into d from public.doctors where id=p_doctor_id and is_active;
  if p.id is null or d.id is null then raise invalid_parameter_value using message='Active patient and doctor required'; end if;
  a=public.book_appointment_atomic('',p.id,p.full_name,coalesce(p.email,''),p.phone,d.id,d.department_id,p_date,p_time,'','pay_at_hospital');
  update public.appointments set booking_source='walk_in' where id=a.id;
  v=public.create_visit(p.id,d.id,a.id);
  update public.visits set reception_request_key=p_request_id where id=v.id returning * into v;
  return v;
end;
$$;

create or replace function public.reception_open_booking(p_appointment_id uuid,p_patient_id uuid,p_confirmed boolean,p_link_reason text default '')
returns public.visits language plpgsql security definer set search_path = '' as $$
declare a public.appointments; original public.patients; target public.patients; v public.visits; actor public.profiles;
begin
  perform private.require_reception();
  if p_confirmed is distinct from true then raise invalid_parameter_value using message='Confirm patient identity before saving'; end if;
  select * into a from public.appointments where id=p_appointment_id for update;
  if a.id is null then raise invalid_parameter_value using message='Booking not found'; end if;
  select * into v from public.visits where appointment_id=a.id;
  if v.id is not null then
    if v.patient_id is distinct from p_patient_id then raise invalid_parameter_value using message='An existing visit cannot be relinked'; end if;
    return v;
  end if;
  if a.status not in ('pending','confirmed') then raise exception 'Booking is no longer active'; end if;
  select * into original from public.patients where id=a.patient_id;
  select * into target from public.patients where id=p_patient_id and is_active;
  if target.id is null then raise invalid_parameter_value using message='Active patient required'; end if;
  if a.patient_id is distinct from target.id then
    if original.id is null or original.profile_id is not null or length(trim(coalesce(p_link_reason,''))) not between 5 and 300 then
      raise invalid_parameter_value using message='Only an unlinked guest booking can be matched to an existing patient with a reason'; end if;
    update public.appointments set patient_id=target.id,patient_name=target.full_name,patient_email=coalesce(target.email,''),patient_phone=target.phone where id=a.id;
    update public.payments set patient_id=target.id where reference_type='appointment' and reference_id=a.id;
    select * into actor from public.profiles where id=(select auth.uid());
    insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref,details)
    values(actor.id,actor.full_name,actor.role,'LINK_BOOKING','appointments',a.id::text,
      jsonb_build_object('previous_patient_id',original.id,'patient_id',target.id,'reason',trim(p_link_reason)));
  end if;
  return public.create_visit(target.id,a.doctor_id,a.id);
end;
$$;

create or replace function public.reception_day(p_date date,p_doctor_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare bookings jsonb; visits jsonb;
begin
  perform private.require_reception();
  if p_date is null then raise invalid_parameter_value using message='Date required'; end if;
  select coalesce(jsonb_agg(x order by x.slot_time,x.reference),'[]') into bookings from (
    select a.id,a.reference,a.patient_id,a.patient_name,a.patient_phone,a.appointment_date,left(a.slot_time::text,5) as slot_time,
      a.doctor_id,d.full_name as doctor_name,a.department_id,dep.name as department_name,a.status,a.payment_status,
      a.consultation_fee,a.booking_source,v.id as visit_id,v.status as visit_status,v.arrived_at,
      p.patient_code,p.email,p.date_of_birth,p.gender,p.is_active,p.profile_id is not null as profile_linked
    from public.appointments a join public.patients p on p.id=a.patient_id
      join public.doctors d on d.id=a.doctor_id join public.departments dep on dep.id=a.department_id
      left join public.visits v on v.appointment_id=a.id
    where a.appointment_date=p_date and (p_doctor_id is null or a.doctor_id=p_doctor_id)
  ) x;
  select coalesce(jsonb_agg(x order by x.created_at),'[]') into visits from (
    select v.id,v.patient_id,p.patient_code,p.full_name as patient_name,v.doctor_id,d.full_name as doctor_name,
      v.appointment_id,v.status,v.arrived_at,v.created_at,a.reference,left(a.slot_time::text,5) as slot_time
    from public.visits v join public.patients p on p.id=v.patient_id join public.doctors d on d.id=v.doctor_id
      left join public.appointments a on a.id=v.appointment_id
    where (a.appointment_date=p_date or (v.appointment_id is null and (v.created_at at time zone 'Asia/Kolkata')::date=p_date))
      and (p_doctor_id is null or v.doctor_id=p_doctor_id)
  ) x;
  return jsonb_build_object('appointments',bookings,'visits',visits);
end;
$$;

revoke all on function public.reception_search_patients(text),public.reception_register_patient(uuid,jsonb),
  public.reception_book_visit(uuid,uuid,uuid,date,time,boolean),public.reception_open_booking(uuid,uuid,boolean,text),
  public.reception_day(date,uuid) from public,anon;
grant execute on function public.reception_search_patients(text),public.reception_register_patient(uuid,jsonb),
  public.reception_book_visit(uuid,uuid,uuid,date,time,boolean),public.reception_open_booking(uuid,uuid,boolean,text),
  public.reception_day(date,uuid) to authenticated;
