-- =========================================================================
-- NIVARA HOSPITAL — Production Supabase PostgreSQL Schema & RLS Policies
-- =========================================================================

create extension if not exists "pgcrypto";

-- Custom types
do $$ begin
  create type user_role as enum ('super_admin', 'hospital_admin', 'receptionist', 'doctor', 'patient');
exception when duplicate_object then null; end $$;

do $$ begin
  create type appointment_status as enum ('pending', 'confirmed', 'completed', 'cancelled', 'rejected', 'no_show');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('pending', 'paid', 'failed', 'refunded', 'pay_at_hospital');
exception when duplicate_object then null; end $$;

-- Timestamp trigger helper
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- 1. Profiles
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  role user_role not null default 'patient',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Patients
create table if not exists patients (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references profiles(id) on delete cascade,
  patient_code text not null unique,
  full_name text not null,
  email text not null,
  phone text not null,
  date_of_birth date,
  gender text check (gender in ('Female', 'Male', 'Other', 'Prefer not to say')),
  blood_group text,
  address text,
  emergency_contact_name text,
  emergency_contact_phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Departments
create table if not exists departments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  short_description text not null,
  description text not null,
  image_url text,
  icon_name text not null default 'Stethoscope',
  treatments jsonb not null default '[]'::jsonb,
  conditions jsonb not null default '[]'::jsonb,
  facilities jsonb not null default '[]'::jsonb,
  faqs jsonb not null default '[]'::jsonb,
  floor_wing text,
  is_published boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Doctors
create table if not exists doctors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references profiles(id) on delete set null,
  slug text not null unique,
  full_name text not null,
  designation text not null,
  qualification text not null,
  specialization text not null,
  department_id uuid not null references departments(id) on delete restrict,
  experience_years int not null default 0,
  registration_number text,
  languages text[] not null default array['English', 'Hindi'],
  biography text not null,
  consultation_fee int not null default 1200,
  image_url text,
  availability_label text not null default 'Mon – Sat',
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Doctor Schedules
create table if not exists doctor_schedules (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references doctors(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  slot_duration_minutes int not null default 30,
  created_at timestamptz not null default now()
);

-- 6. Schedule Exceptions
create table if not exists schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references doctors(id) on delete cascade,
  exception_date date not null,
  reason text,
  created_at timestamptz not null default now(),
  unique (doctor_id, exception_date)
);

-- 7. Appointment Slots (optional pre-generated cache)
create table if not exists appointment_slots (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references doctors(id) on delete cascade,
  slot_date date not null,
  slot_time time not null,
  is_reserved boolean not null default false,
  unique (doctor_id, slot_date, slot_time)
);

-- 8. Appointments (unique active slot index prevents double booking!)
create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  patient_id uuid references patients(id) on delete set null,
  patient_name text not null,
  patient_email text not null,
  patient_phone text not null,
  doctor_id uuid not null references doctors(id) on delete restrict,
  department_id uuid not null references departments(id) on delete restrict,
  appointment_date date not null,
  slot_time time not null,
  reason text,
  consultation_fee int not null,
  payment_method text not null check (payment_method in ('online', 'pay_at_hospital')),
  payment_status payment_status not null default 'pending',
  status appointment_status not null default 'pending',
  status_history jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_unique_active_appointment_slot
  on appointments (doctor_id, appointment_date, slot_time)
  where status in ('pending', 'confirmed', 'completed');

-- 9. Medical Reports
create table if not exists medical_reports (
  id uuid primary key default gen_random_uuid(),
  report_code text not null unique,
  patient_id uuid not null references patients(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  title text not null,
  category text not null check (category in ('Blood Test', 'X-ray', 'MRI', 'CT Scan', 'Ultrasound', 'General Diagnostic Report')),
  doctor_name text,
  report_date date not null,
  summary text,
  findings jsonb not null default '[]'::jsonb,
  storage_path text,
  is_demo_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. Health Packages
create table if not exists health_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null,
  description text not null,
  category text not null,
  included_tests jsonb not null default '[]'::jsonb,
  exclusions jsonb not null default '[]'::jsonb,
  preparation_instructions jsonb not null default '[]'::jsonb,
  duration_hours text,
  original_price int not null,
  offer_price int not null,
  discount_percentage int generated always as (
    case when original_price > 0 then round(((original_price - offer_price)::numeric / original_price) * 100)::int else 0 end
  ) stored,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. Package Bookings
create table if not exists package_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_ref text not null unique,
  patient_id uuid references patients(id) on delete set null,
  patient_name text not null,
  patient_email text not null,
  patient_phone text not null,
  package_id uuid not null references health_packages(id) on delete restrict,
  preferred_date date not null,
  amount int not null,
  payment_status payment_status not null default 'pending',
  status text not null default 'confirmed',
  created_at timestamptz not null default now()
);

-- 12. Payments
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  transaction_ref text not null unique,
  patient_id uuid references patients(id) on delete set null,
  reference_type text not null check (reference_type in ('appointment', 'package')),
  reference_id uuid not null,
  reference_code text not null,
  description text not null,
  amount int not null,
  currency text not null default 'INR',
  payment_method text not null,
  gateway text not null default 'razorpay',
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  status payment_status not null default 'pending',
  refund_status text not null default 'none' check (refund_status in ('none', 'requested', 'processed')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- 13. Feedback & Testimonials
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete set null,
  appointment_id uuid unique references appointments(id) on delete set null,
  display_name text not null,
  department_name text,
  doctor_name text,
  overall_rating int not null check (overall_rating between 1 and 5),
  service_rating int not null check (service_rating between 1 and 5),
  comment text not null,
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden')),
  is_verified_patient boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists testimonials (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid references feedback(id) on delete set null,
  display_name text not null,
  department_name text,
  rating int not null check (rating between 1 and 5),
  quote text not null,
  is_featured boolean not null default false,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

-- 14. Contact Messages
create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

-- 15. Hospital Settings & Editable Content Sections
create table if not exists hospital_settings (
  id uuid primary key default gen_random_uuid(),
  hospital_name text not null default 'Nivara Hospital',
  tagline text not null,
  address text,
  city_state text,
  phone_primary text,
  phone_emergency text,
  email text,
  opd_hours text,
  emergency_hours text,
  visiting_hours text,
  stats jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists content_sections (
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique,
  title text,
  subtitle text,
  body text,
  media_url text,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 16. Audit Logs
create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null,
  actor_name text not null,
  actor_role user_role not null,
  action text not null,
  entity_type text not null,
  entity_ref text not null,
  details jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_doctors_department on doctors(department_id);
create index if not exists idx_appointments_doctor_date on appointments(doctor_id, appointment_date);
create index if not exists idx_appointments_patient on appointments(patient_id);
create index if not exists idx_reports_patient on medical_reports(patient_id);
create index if not exists idx_payments_patient on payments(patient_id);
create index if not exists idx_audit_logs_created on audit_logs(created_at desc);

-- Triggers
create trigger trg_profiles_updated before update on profiles for each row execute function update_updated_at();
create trigger trg_patients_updated before update on patients for each row execute function update_updated_at();
create trigger trg_departments_updated before update on departments for each row execute function update_updated_at();
create trigger trg_doctors_updated before update on doctors for each row execute function update_updated_at();
create trigger trg_appointments_updated before update on appointments for each row execute function update_updated_at();
create trigger trg_reports_updated before update on medical_reports for each row execute function update_updated_at();
create trigger trg_packages_updated before update on health_packages for each row execute function update_updated_at();

-- Helper function to check admin role without RLS recursion
create or replace function is_staff_role()
returns boolean as $$
  select exists (
    select 1 from profiles
    where id = auth.uid()
      and role in ('super_admin', 'hospital_admin', 'receptionist')
  );
$$ language sql security definer stable;

-- Transactional atomic booking function
create or replace function book_appointment_atomic(
  p_reference text,
  p_patient_id uuid,
  p_patient_name text,
  p_patient_email text,
  p_patient_phone text,
  p_doctor_id uuid,
  p_department_id uuid,
  p_appointment_date date,
  p_slot_time time,
  p_reason text,
  p_payment_method text
) returns appointments as $$
declare
  v_fee int;
  v_active boolean;
  v_result appointments;
begin
  if p_appointment_date < current_date then
    raise exception 'Cannot book appointments in the past';
  end if;

  select consultation_fee, is_active into v_fee, v_active
  from doctors where id = p_doctor_id;

  if not found or not v_active then
    raise exception 'Selected doctor is not accepting bookings';
  end if;

  insert into appointments (
    reference, patient_id, patient_name, patient_email, patient_phone,
    doctor_id, department_id, appointment_date, slot_time, reason,
    consultation_fee, payment_method, payment_status, status, status_history
  ) values (
    p_reference, p_patient_id, p_patient_name, p_patient_email, p_patient_phone,
    p_doctor_id, p_department_id, p_appointment_date, p_slot_time, p_reason,
    v_fee, p_payment_method,
    case when p_payment_method = 'pay_at_hospital' then 'pay_at_hospital'::payment_status else 'pending'::payment_status end,
    case when p_payment_method = 'pay_at_hospital' then 'confirmed'::appointment_status else 'pending'::appointment_status end,
    jsonb_build_array(jsonb_build_object('status', 'pending', 'timestamp', now()))
  ) returning * into v_result;

  return v_result;
end;
$$ language plpgsql security definer;

-- Enable Row Level Security on every table
alter table profiles enable row level security;
alter table patients enable row level security;
alter table departments enable row level security;
alter table doctors enable row level security;
alter table doctor_schedules enable row level security;
alter table schedule_exceptions enable row level security;
alter table appointment_slots enable row level security;
alter table appointments enable row level security;
alter table medical_reports enable row level security;
alter table health_packages enable row level security;
alter table package_bookings enable row level security;
alter table payments enable row level security;
alter table feedback enable row level security;
alter table testimonials enable row level security;
alter table contact_messages enable row level security;
alter table hospital_settings enable row level security;
alter table content_sections enable row level security;
alter table audit_logs enable row level security;

-- Public Read Policies
create policy "Public read published departments" on departments for select using (is_published = true or is_staff_role());
create policy "Public read active doctors" on doctors for select using (is_active = true or is_staff_role());
create policy "Public read schedules" on doctor_schedules for select using (true);
create policy "Public read active packages" on health_packages for select using (is_active = true or is_staff_role());
create policy "Public read published testimonials" on testimonials for select using (true);
create policy "Public read published feedback" on feedback for select using (status = 'published' or is_staff_role() or patient_id in (select id from patients where profile_id = auth.uid()));
create policy "Public read settings" on hospital_settings for select using (true);
create policy "Public read content" on content_sections for select using (true);
create policy "Public insert contact messages" on contact_messages for insert with check (true);

-- Profile & Patient Policies
create policy "Users view own profile" on profiles for select using (id = auth.uid() or is_staff_role());
create policy "Users update own profile" on profiles for update using (id = auth.uid());
create policy "Patients view own record" on patients for select using (profile_id = auth.uid() or is_staff_role());
create policy "Patients update own record" on patients for update using (profile_id = auth.uid());

-- Appointments, Reports, Payments Policies (strict patient isolation)
create policy "Patients view own appointments" on appointments for select using (
  patient_id in (select id from patients where profile_id = auth.uid()) or is_staff_role()
);
create policy "Patients cancel own appointments" on appointments for update using (
  patient_id in (select id from patients where profile_id = auth.uid()) or is_staff_role()
);
create policy "Patients view own reports" on medical_reports for select using (
  patient_id in (select id from patients where profile_id = auth.uid()) or is_staff_role()
);
create policy "Patients view own payments" on payments for select using (
  patient_id in (select id from patients where profile_id = auth.uid()) or is_staff_role()
);
create policy "Patients view own package bookings" on package_bookings for select using (
  patient_id in (select id from patients where profile_id = auth.uid()) or is_staff_role()
);
create policy "Authenticated insert feedback" on feedback for insert with check (
  auth.uid() is not null and patient_id in (select id from patients where profile_id = auth.uid())
);

-- Staff Full Management Policies
create policy "Staff manage departments" on departments for all using (is_staff_role());
create policy "Staff manage doctors" on doctors for all using (is_staff_role());
create policy "Staff manage schedules" on doctor_schedules for all using (is_staff_role());
create policy "Staff manage reports" on medical_reports for all using (is_staff_role());
create policy "Staff manage packages" on health_packages for all using (is_staff_role());
create policy "Staff manage settings" on hospital_settings for all using (is_staff_role());
create policy "Staff manage content" on content_sections for all using (is_staff_role());
create policy "Staff view contact messages" on contact_messages for all using (is_staff_role());
create policy "Staff view audit logs" on audit_logs for select using (is_staff_role());

-- Private Storage Bucket for Medical Reports
insert into storage.buckets (id, name, public)
values ('medical-reports', 'medical-reports', false)
on conflict (id) do nothing;
