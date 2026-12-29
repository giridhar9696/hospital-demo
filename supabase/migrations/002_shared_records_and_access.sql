-- Phase 2 foundation. Apply after 001. Existing operational rows are retained.
create schema if not exists private;

create or replace function private.actor_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid());
$$;
revoke all on function private.actor_role() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.actor_role() to anon, authenticated;

create or replace function public.is_staff_role() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.actor_role() in ('super_admin','hospital_admin'), false);
$$;

-- Walk-ins need neither an auth account nor an email address.
alter table public.patients alter column email drop not null;
create sequence if not exists public.patient_mrn_sequence start with 100000;
alter table public.hospital_settings add column if not exists website_content jsonb not null default '{}'::jsonb;
alter table public.patients alter column patient_code set default
  ('NVR-P' || nextval('public.patient_mrn_sequence')::text);

create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete restrict,
  doctor_id uuid not null references public.doctors(id) on delete restrict,
  appointment_id uuid unique references public.appointments(id) on delete restrict,
  status text not null default 'registered' check (status in ('registered','waiting','in_consultation','completed','cancelled')),
  arrived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists visits_doctor_patient on public.visits(doctor_id, patient_id);

create table if not exists public.clinical_notes (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null unique references public.visits(id) on delete restrict,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body jsonb not null default '{}'::jsonb,
  version integer not null default 1 check (version > 0),
  status text not null default 'draft' check (status in ('draft','final')),
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'final') = (finalized_at is not null))
);
create table if not exists public.clinical_amendments (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.clinical_notes(id) on delete restrict,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (length(trim(body)) > 0),
  created_at timestamptz not null default now()
);
create table if not exists public.visit_charges (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits(id) on delete restrict,
  description text not null,
  amount_paise bigint not null check (amount_paise >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  created_at timestamptz not null default now()
);
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  charge_id uuid not null references public.visit_charges(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  method text not null check (method in ('cash','upi','razorpay')),
  status text not null check (status in ('pending','received','failed')),
  idempotency_key uuid not null unique,
  provider_payment_id text unique,
  reference text,
  actor_id uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);
create table if not exists public.collection_refunds (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  external_reference text not null,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create or replace function private.assigned_patient(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.actor_role() = 'doctor' and exists (
    select 1 from public.visits v join public.doctors d on d.id = v.doctor_id
    where v.patient_id = p_patient and d.profile_id = (select auth.uid())
  );
$$;
revoke all on function private.assigned_patient(uuid) from public;
grant execute on function private.assigned_patient(uuid) to authenticated;

-- Public signup always creates a patient, regardless of user-controlled metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id,email,full_name,phone,role)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data->>'full_name',''),new.email,'Patient'),
    new.raw_user_meta_data->>'phone','patient');
  insert into public.patients (profile_id,full_name,email,phone)
  values (new.id,coalesce(nullif(new.raw_user_meta_data->>'full_name',''),new.email,'Patient'),
    new.email,coalesce(new.raw_user_meta_data->>'phone',''));
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Fill gaps from earlier Auth signups without changing existing patient links or roles.
insert into public.profiles (id,email,full_name,phone,role)
select u.id,u.email,coalesce(nullif(u.raw_user_meta_data->>'full_name',''),u.email,'Patient'),
  u.raw_user_meta_data->>'phone','patient'
from auth.users u where u.email is not null
on conflict (id) do nothing;
insert into public.patients (profile_id,full_name,email,phone)
select p.id,p.full_name,p.email,coalesce(p.phone,'') from public.profiles p
where p.role = 'patient' and not exists (select 1 from public.patients x where x.profile_id=p.id);

-- Preserve finalized records even when writes are performed by a privileged backend.
create or replace function private.keep_final_note() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'final' then raise exception 'Finalized notes require an amendment'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger keep_final_note before update or delete on public.clinical_notes
for each row execute function private.keep_final_note();

-- Replace the permissive baseline policies, including blanket receptionist access.
do $$ declare p record; begin
  for p in select schemaname,tablename,policyname from pg_policies
    where schemaname='public' and tablename in (
      'profiles','patients','departments','doctors','doctor_schedules','schedule_exceptions',
      'appointment_slots','appointments','medical_reports','health_packages','package_bookings',
      'payments','feedback','testimonials','contact_messages','hospital_settings','content_sections','audit_logs')
  loop execute format('drop policy %I on %I.%I',p.policyname,p.schemaname,p.tablename); end loop;
end $$;

alter table public.visits enable row level security;
alter table public.clinical_notes enable row level security;
alter table public.clinical_amendments enable row level security;
alter table public.visit_charges enable row level security;
alter table public.collections enable row level security;
alter table public.collection_refunds enable row level security;

revoke all on public.profiles, public.patients, public.appointments, public.payments,
  public.visits, public.clinical_notes, public.clinical_amendments, public.visit_charges,
  public.collections, public.collection_refunds, public.audit_logs from anon, authenticated;
grant select on public.profiles,public.patients,public.appointments,public.payments,
  public.visits,public.visit_charges,public.collections,public.collection_refunds,public.audit_logs to authenticated;
grant update(full_name,phone,avatar_url) on public.profiles to authenticated;
grant update(full_name,phone,date_of_birth,gender,blood_group,address,emergency_contact_name,emergency_contact_phone)
  on public.patients to authenticated;

create policy profiles_read on public.profiles for select to authenticated
using (id=(select auth.uid()) or public.is_staff_role());
create policy profiles_edit on public.profiles for update to authenticated
using (id=(select auth.uid())) with check (id=(select auth.uid()));
create policy patients_read on public.patients for select to authenticated
using (profile_id=(select auth.uid()) or private.actor_role() in ('super_admin','hospital_admin','receptionist')
  or private.assigned_patient(id));
create policy patients_edit on public.patients for update to authenticated
using (profile_id=(select auth.uid()) or private.actor_role() in ('super_admin','hospital_admin','receptionist'))
with check (profile_id=(select auth.uid()) or private.actor_role() in ('super_admin','hospital_admin','receptionist'));

create policy departments_read on public.departments for select to anon,authenticated
using (is_published or public.is_staff_role());
create policy departments_admin on public.departments for all to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy doctors_read on public.doctors for select to anon,authenticated
using (is_active or public.is_staff_role() or profile_id=(select auth.uid()));
create policy doctors_admin on public.doctors for all to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy schedules_read on public.doctor_schedules for select to anon,authenticated using (true);
create policy schedules_admin on public.doctor_schedules for all to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy exceptions_read on public.schedule_exceptions for select to anon,authenticated using (true);
create policy exceptions_admin on public.schedule_exceptions for all to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy slots_read on public.appointment_slots for select to anon,authenticated using (true);

create policy appointments_read on public.appointments for select to authenticated
using (patient_id in (select id from public.patients where profile_id=(select auth.uid()))
  or private.actor_role() in ('super_admin','hospital_admin','receptionist')
  or doctor_id in (select id from public.doctors where profile_id=(select auth.uid())));
create policy visits_read on public.visits for select to authenticated
using (private.actor_role() in ('super_admin','hospital_admin','receptionist')
  or patient_id in (select id from public.patients where profile_id=(select auth.uid()))
  or (private.actor_role()='doctor' and doctor_id in (select id from public.doctors where profile_id=(select auth.uid()))));

create policy reports_read on public.medical_reports for select to authenticated
using (patient_id in (select id from public.patients where profile_id=(select auth.uid())));
create policy reports_patient_insert on public.medical_reports for insert to authenticated
with check (patient_id in (select id from public.patients where profile_id=(select auth.uid())) and not is_demo_sample);
-- Legacy report administration is restricted to doctors assigned to the patient.
create policy reports_doctor_insert on public.medical_reports for insert to authenticated
with check (private.assigned_patient(patient_id));

create policy packages_read on public.health_packages for select to anon,authenticated using (is_active or public.is_staff_role());
create policy packages_admin on public.health_packages for all to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy package_bookings_read on public.package_bookings for select to authenticated
using (patient_id in (select id from public.patients where profile_id=(select auth.uid()))
  or private.actor_role() in ('super_admin','hospital_admin','receptionist'));
create policy package_bookings_insert on public.package_bookings for insert to authenticated
with check (patient_id in (select id from public.patients where profile_id=(select auth.uid()))
  and payment_status='pending' and status='pending');
create policy payments_read on public.payments for select to authenticated
using (patient_id in (select id from public.patients where profile_id=(select auth.uid()))
  or private.actor_role() in ('super_admin','hospital_admin','receptionist'));
create policy feedback_public on public.feedback for select to anon using (status='published');
create policy feedback_read on public.feedback for select to authenticated
using (status='published' or public.is_staff_role() or patient_id in (select id from public.patients where profile_id=(select auth.uid())));
create policy feedback_insert on public.feedback for insert to authenticated
with check (patient_id in (select id from public.patients where profile_id=(select auth.uid()))
  and status='pending' and not is_demo and
  (appointment_id is null or exists (select 1 from public.appointments a where a.id=appointment_id
    and a.patient_id=feedback.patient_id and a.status='completed')));
create policy feedback_admin on public.feedback for update to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy testimonials_read on public.testimonials for select to anon,authenticated using (true);
create policy contact_insert on public.contact_messages for insert to anon,authenticated with check (status='new');
create policy contact_admin on public.contact_messages for select to authenticated using (public.is_staff_role());
create policy settings_read on public.hospital_settings for select to anon,authenticated using (true);
create policy settings_admin on public.hospital_settings for update to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy content_read on public.content_sections for select to anon,authenticated using (true);
create policy content_admin on public.content_sections for all to authenticated
using (public.is_staff_role()) with check (public.is_staff_role());
create policy audit_admin_read on public.audit_logs for select to authenticated using (public.is_staff_role());

create policy charges_read on public.visit_charges for select to authenticated
using (private.actor_role() in ('super_admin','hospital_admin','receptionist') or exists (
  select 1 from public.visits v join public.patients p on p.id=v.patient_id
  where v.id=visit_id and p.profile_id=(select auth.uid())));
create policy collections_staff_read on public.collections for select to authenticated
using (private.actor_role() in ('super_admin','hospital_admin','receptionist'));
create policy refunds_staff_read on public.collection_refunds for select to authenticated
using (private.actor_role() in ('super_admin','hospital_admin','receptionist'));

-- Audit metadata only. No clinical content or credentials are copied into the log.
create or replace function private.record_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb; actor public.profiles;
begin
  if tg_op='DELETE' then r=to_jsonb(old); else r=to_jsonb(new); end if;
  select * into actor from public.profiles where id=(select auth.uid());
  if actor.id is not null then
    insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref)
    values (actor.id,actor.full_name,actor.role,tg_op,tg_table_name,coalesce(r->>'id','unknown'));
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
do $$ declare t text; begin
  foreach t in array array['profiles','patients','appointments','visits','clinical_notes','clinical_amendments',
    'payments','visit_charges','collections','collection_refunds','medical_reports'] loop
    execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function private.record_change()',t);
  end loop;
end $$;

-- All clinical reads go through this audited, assignment-checked function.
create or replace function public.read_visit_notes(p_visit_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor public.profiles; result jsonb;
begin
  select * into actor from public.profiles where id=(select auth.uid());
  if actor.role is distinct from 'doctor' or not exists (
    select 1 from public.visits v join public.doctors d on d.id=v.doctor_id
    where v.id=p_visit_id and d.profile_id=actor.id
  ) then raise insufficient_privilege using message='Visit is not assigned to this doctor'; end if;
  select jsonb_build_object('note',to_jsonb(n),'amendments',coalesce((
    select jsonb_agg(a order by a.created_at) from public.clinical_amendments a where a.note_id=n.id),'[]'::jsonb))
  into result from public.clinical_notes n where n.visit_id=p_visit_id;
  insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref)
  values(actor.id,actor.full_name,actor.role,'READ','clinical_notes',p_visit_id::text);
  return coalesce(result,'{}'::jsonb);
end;
$$;
revoke all on function public.read_visit_notes(uuid) from public,anon;
grant execute on function public.read_visit_notes(uuid) to authenticated;

-- Anonymous callers need availability, never identifiable appointment rows.
create or replace function public.available_slots(p_doctor_id uuid,p_date date)
returns table("time" text, available boolean)
language sql stable security definer set search_path = '' as $$
  select to_char(s.slot,'HH24:MI'), not exists (
    select 1 from public.appointments a where a.doctor_id=p_doctor_id and a.appointment_date=p_date
      and a.slot_time=s.slot::time and a.status in ('pending','confirmed','completed')
  ) from public.doctors d join public.doctor_schedules ds on ds.doctor_id=d.id
  cross join lateral generate_series(p_date+ds.start_time,p_date+ds.end_time-make_interval(mins=>ds.slot_duration_minutes),
    make_interval(mins=>greatest(ds.slot_duration_minutes,1))) s(slot)
  where d.id=p_doctor_id and d.is_active and p_date>=current_date
    and ds.slot_duration_minutes>0 and ds.end_time>ds.start_time
    and (p_date+s.slot::time) >= (now() at time zone 'Asia/Kolkata')
    and ds.day_of_week=extract(dow from p_date)
    and not exists(select 1 from public.schedule_exceptions e where e.doctor_id=d.id and e.exception_date=p_date)
  order by s.slot;
$$;
revoke all on function public.available_slots(uuid,date) from public;
grant execute on function public.available_slots(uuid,date) to anon,authenticated;

-- Replace the old unrestricted definer RPC. Identity, fee, schedule and initial
-- financial state are decided here, inside the transaction.
create or replace function public.book_appointment_atomic(
  p_reference text,p_patient_id uuid,p_patient_name text,p_patient_email text,p_patient_phone text,
  p_doctor_id uuid,p_department_id uuid,p_appointment_date date,p_slot_time time,p_reason text,p_payment_method text
) returns public.appointments language plpgsql security definer set search_path = '' as $$
declare pat public.patients; doc public.doctors; a public.appointments;
begin
  if auth.uid() is null then
    if p_patient_id is not null or length(trim(coalesce(p_patient_name,''))) < 2
      or length(trim(coalesce(p_patient_phone,''))) < 10 or coalesce(p_patient_email,'') not like '%@%' then
      raise exception 'Valid guest details required'; end if;
    -- Guest details never attach a booking to somebody else's existing patient record.
    insert into public.patients(full_name,email,phone)
    values(p_patient_name,p_patient_email,p_patient_phone) returning * into pat;
  elsif private.actor_role() = 'patient' then
    select * into pat from public.patients where profile_id=auth.uid();
    if p_patient_id is not null and p_patient_id is distinct from pat.id then
      raise insufficient_privilege using message='Patient identity mismatch'; end if;
  elsif private.actor_role() in ('super_admin','hospital_admin','receptionist') then
    select * into pat from public.patients where id=p_patient_id;
  else raise insufficient_privilege using message='Booking is not permitted'; end if;
  if pat.id is null or not pat.is_active then raise exception 'Active patient record required'; end if;
  select * into doc from public.doctors where id=p_doctor_id and department_id=p_department_id and is_active;
  if doc.id is null then raise exception 'Doctor and department do not match'; end if;
  if p_payment_method not in ('online','pay_at_hospital') then raise exception 'Invalid payment method'; end if;
  if not exists(select 1 from public.available_slots(doc.id,p_appointment_date) s
    where s.time=left(p_slot_time::text,5) and s.available) then raise exception 'Slot is unavailable'; end if;
  insert into public.appointments(reference,patient_id,patient_name,patient_email,patient_phone,
    doctor_id,department_id,appointment_date,slot_time,reason,consultation_fee,payment_method,payment_status,status,status_history)
  values('NVR-'||gen_random_uuid()::text,pat.id,pat.full_name,coalesce(pat.email,''),pat.phone,
    doc.id,doc.department_id,p_appointment_date,p_slot_time,p_reason,doc.consultation_fee,p_payment_method,
    case when p_payment_method='online' then 'pending'::public.payment_status else 'pay_at_hospital'::public.payment_status end,
    'confirmed',jsonb_build_array(jsonb_build_object('status','confirmed','timestamp',now()))) returning * into a;
  insert into public.payments(transaction_ref,patient_id,reference_type,reference_id,reference_code,description,
    amount,currency,payment_method,gateway,status)
  values('TXN-'||gen_random_uuid()::text,pat.id,'appointment',a.id,a.reference,'Consultation',
    doc.consultation_fee,'INR',p_payment_method,case when p_payment_method='online' then 'razorpay' else 'hospital_desk' end,a.payment_status);
  return a;
end;
$$;
revoke all on function public.book_appointment_atomic(text,uuid,text,text,text,uuid,uuid,date,time,text,text) from public,anon;
grant execute on function public.book_appointment_atomic(text,uuid,text,text,text,uuid,uuid,date,time,text,text) to anon,authenticated;

create or replace function public.cancel_appointment(p_id uuid) returns public.appointments
language plpgsql security definer set search_path = '' as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id=p_id for update;
  if a.id is null then raise exception 'Appointment not found'; end if;
  if auth.uid() is null or not (private.actor_role() in ('super_admin','hospital_admin','receptionist') or
    exists(select 1 from public.patients p where p.id=a.patient_id and p.profile_id=auth.uid())) then
    raise insufficient_privilege using message='Cancellation is not permitted'; end if;
  if a.status='cancelled' then return a; end if;
  if a.status not in ('pending','confirmed') or exists(select 1 from public.visits v where v.appointment_id=a.id
    and v.status in ('in_consultation','completed')) then raise exception 'Consultation has already started'; end if;
  update public.appointments set status='cancelled', status_history=status_history||jsonb_build_array(
    jsonb_build_object('status','cancelled','timestamp',now())) where id=a.id returning * into a;
  update public.visits set status='cancelled',updated_at=now() where appointment_id=a.id;
  -- Collections and payment statuses are preserved for the separate refund workflow.
  return a;
end;
$$;
revoke all on function public.cancel_appointment(uuid) from public,anon;
grant execute on function public.cancel_appointment(uuid) to authenticated;

-- Foundation for the reception UI in phase 3. Creating a visit does not mark
-- arrival, start a consultation, or imply that any money has been collected.
create or replace function public.create_visit(p_patient_id uuid,p_doctor_id uuid,p_appointment_id uuid default null)
returns public.visits language plpgsql security definer set search_path = '' as $$
declare a public.appointments; v public.visits;
begin
  if private.actor_role() is null or private.actor_role() not in ('super_admin','hospital_admin','receptionist') then
    raise insufficient_privilege using message='Reception access required'; end if;
  if not exists(select 1 from public.patients where id=p_patient_id and is_active) or
    not exists(select 1 from public.doctors where id=p_doctor_id and is_active) then
    raise exception 'Active patient and doctor required'; end if;
  if p_appointment_id is not null then
    select * into a from public.appointments where id=p_appointment_id for update;
    if a.id is null or a.patient_id<>p_patient_id or a.doctor_id<>p_doctor_id or a.status not in ('pending','confirmed') then
      raise exception 'Appointment does not match the visit'; end if;
    select * into v from public.visits where appointment_id=a.id;
    if v.id is not null then return v; end if;
  end if;
  insert into public.visits(patient_id,doctor_id,appointment_id)
  values(p_patient_id,p_doctor_id,p_appointment_id) returning * into v;
  return v;
end;
$$;
revoke all on function public.create_visit(uuid,uuid,uuid) from public,anon;
grant execute on function public.create_visit(uuid,uuid,uuid) to authenticated;
