-- Run only against the separate test project. Fixtures and changes roll back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000011','phase2-patient-a@example.test','{"full_name":"Patient A","role":"super_admin"}'),
 ('00000000-0000-4000-8000-000000000012','phase2-patient-b@example.test','{"full_name":"Patient B"}'),
 ('00000000-0000-4000-8000-000000000021','phase2-reception@example.test','{"full_name":"Reception"}'),
 ('00000000-0000-4000-8000-000000000031','phase2-doctor-a@example.test','{"full_name":"Doctor A"}'),
 ('00000000-0000-4000-8000-000000000032','phase2-doctor-b@example.test','{"full_name":"Doctor B"}'),
 ('00000000-0000-4000-8000-000000000041','phase2-admin@example.test','{"full_name":"Administrator"}');
do $$ begin
 if (select role from public.profiles where id='00000000-0000-4000-8000-000000000011') <> 'patient' then
   raise exception 'User metadata escalated a signup role'; end if;
 if (select count(*) from public.patients where profile_id in ('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000012')) <> 2 then
   raise exception 'Signup did not provision patient records'; end if;
end $$;
update public.profiles set role='receptionist' where id='00000000-0000-4000-8000-000000000021';
update public.profiles set role='doctor' where id in ('00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000032');
update public.profiles set role='hospital_admin' where id='00000000-0000-4000-8000-000000000041';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000031','phase2-doctor-a','Doctor A','Consultant','Test','Test',id,'Fictional test record'
from public.departments where slug='cardiology';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000032','00000000-0000-4000-8000-000000000032','phase2-doctor-b','Doctor B','Consultant','Test','Test',id,'Fictional test record'
from public.departments where slug='cardiology';
insert into public.doctor_schedules(doctor_id,day_of_week,start_time,end_time)
select '10000000-0000-4000-8000-000000000031',d,'09:00','17:00' from generate_series(0,6) d;
select set_config('phase2.patient_a',(select id::text from public.patients where profile_id='00000000-0000-4000-8000-000000000011'),true);
select set_config('phase2.patient_b',(select id::text from public.patients where profile_id='00000000-0000-4000-8000-000000000012'),true);
select set_config('phase2.department',(select id::text from public.departments where slug='cardiology'),true);
insert into public.medical_reports(patient_id,report_code,title,category,report_date)
values(current_setting('phase2.patient_a')::uuid,'PHASE2-FIXTURE-REPORT','Synthetic fixture','Blood Test',current_date);

create function pg_temp.expect_denied(statement text) returns void language plpgsql as $$
begin
 begin execute statement; exception when insufficient_privilege then return; end;
 raise exception 'Expected permission failure: %',statement;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select pg_temp.expect_denied($q$update public.profiles set role='super_admin' where id=auth.uid()$q$);
select pg_temp.expect_denied($q$update public.patients set profile_id='00000000-0000-4000-8000-000000000012' where profile_id=auth.uid()$q$);
select pg_temp.expect_denied('select * from public.medical_reports');
do $$ begin
 if (select count(*) from public.read_own_reports())<>1 then raise exception 'Own report read failed'; end if;
end $$;
select pg_temp.expect_denied($q$select * from public.read_patient_reports(current_setting('phase2.patient_b')::uuid)$q$);
do $$ begin
 if exists(select 1 from public.patients where id=current_setting('phase2.patient_b')::uuid) then
   raise exception 'Patient can read another patient'; end if;
end $$;
select set_config('phase2.appointment',(public.book_appointment_atomic('',current_setting('phase2.patient_a')::uuid,
 'Ignored caller name','ignored@example.test','9999999999','10000000-0000-4000-8000-000000000031',
 current_setting('phase2.department')::uuid,current_date+14,'10:00','Synthetic test','online')).id::text,true);
do $$ declare a public.appointments; begin
 select * into a from public.appointments where id=current_setting('phase2.appointment')::uuid;
 if a.patient_name<>'Patient A' or a.payment_status<>'pending' then raise exception 'Identity or payment state trusted client input'; end if;
 if (select count(*) from public.payments where reference_id=a.id)<>1 then raise exception 'Financial reference missing'; end if;
 begin
   perform public.book_appointment_atomic('',current_setting('phase2.patient_a')::uuid,'Patient A','a@example.test','9999999999',
    a.doctor_id,a.department_id,a.appointment_date,a.slot_time,'','pay_at_hospital');
   raise exception 'Duplicate slot was accepted';
 exception when unique_violation then null;
   when raise_exception then if sqlerrm<>'Slot is unavailable' then raise; end if;
 end;
end $$;
select pg_temp.expect_denied($q$select public.create_visit(current_setting('phase2.patient_a')::uuid,'10000000-0000-4000-8000-000000000031',null)$q$);
do $$ declare b public.package_bookings; price integer; begin
 select offer_price into price from public.health_packages where slug='preventive-health-checkup';
 insert into public.package_bookings(booking_ref,patient_id,patient_name,patient_email,patient_phone,package_id,preferred_date,amount,payment_status,status)
 select 'PHASE2-PACKAGE',current_setting('phase2.patient_b')::uuid,'Forged identity','forged@example.test','9999999999',id,current_date+1,1,'paid','confirmed'
 from public.health_packages where slug='preventive-health-checkup' returning * into b;
 if b.patient_id is distinct from current_setting('phase2.patient_a')::uuid or b.amount is distinct from price
   or b.payment_status is distinct from 'pending' then raise exception 'Package identity, tariff or payment defaults were bypassed'; end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
do $$ begin
 if exists(select 1 from public.appointments where id=current_setting('phase2.appointment')::uuid) then
   raise exception 'Appointment isolation failed'; end if;
end $$;
select pg_temp.expect_denied($q$select public.cancel_appointment(current_setting('phase2.appointment')::uuid)$q$);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000021',true);
select set_config('phase2.visit',(public.create_visit(current_setting('phase2.patient_a')::uuid,
 '10000000-0000-4000-8000-000000000031',current_setting('phase2.appointment')::uuid)).id::text,true);
do $$ declare v public.visits; begin
 v=public.create_visit(current_setting('phase2.patient_a')::uuid,'10000000-0000-4000-8000-000000000031',current_setting('phase2.appointment')::uuid);
 if v.id<>current_setting('phase2.visit')::uuid or v.status<>'registered' or v.arrived_at is not null then raise exception 'Visit creation is not idempotent'; end if;
end $$;
select pg_temp.expect_denied('select * from public.clinical_notes');
select pg_temp.expect_denied('update public.audit_logs set action=''tampered''');
select pg_temp.expect_denied('delete from public.audit_logs');
do $$ begin
 if public.is_staff_role() then raise exception 'Reception still has administrator access'; end if;
end $$;
select pg_temp.expect_denied($q$select public.create_doctor_with_schedule('{}')$q$);

reset role;
insert into public.clinical_notes(visit_id,author_id,body,status,finalized_at)
values(current_setting('phase2.visit')::uuid,'00000000-0000-4000-8000-000000000031','{"assessment":"Synthetic fixture"}','final',now());
do $$ begin
 begin
   update public.clinical_notes set body='{}' where visit_id=current_setting('phase2.visit')::uuid;
   raise exception 'Finalized note was overwritten';
 exception when raise_exception then if sqlerrm<>'Finalized notes require an amendment' then raise; end if;
 end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000031',true);
select pg_temp.expect_denied('select * from public.clinical_notes');
do $$ begin
 if (select count(*) from public.read_patient_reports(current_setting('phase2.patient_a')::uuid))<>1 then
  raise exception 'Assigned doctor report access failed'; end if;
end $$;
do $$ declare r jsonb; begin
 r=public.read_visit_notes(current_setting('phase2.visit')::uuid);
 if (r->'note'->'body'->>'assessment') is distinct from 'Synthetic fixture' then raise exception 'Assigned doctor read failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000032',true);
select pg_temp.expect_denied($q$select public.read_visit_notes(current_setting('phase2.visit')::uuid)$q$);
select pg_temp.expect_denied($q$select * from public.read_patient_reports(current_setting('phase2.patient_a')::uuid)$q$);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000041',true);
select pg_temp.expect_denied($q$select public.read_visit_notes(current_setting('phase2.visit')::uuid)$q$);
select pg_temp.expect_denied('update public.clinical_notes set body=''{}''');
do $$ declare d public.doctors; begin
 d=public.create_doctor_with_schedule(jsonb_build_object('full_name','Phase2 master fixture','slug','phase2-master-fixture',
  'designation','Consultant','qualification','Test','specialization','Test','department_id',current_setting('phase2.department'),
  'biography','Fictional master data fixture','consultation_fee',1200));
 if (select count(*) from public.doctor_schedules where doctor_id=d.id)<>6 then raise exception 'Doctor schedule creation failed'; end if;
end $$;
do $$ begin
 if not exists(select 1 from public.audit_logs where action='READ' and entity_type='clinical_notes'
   and entity_ref=current_setting('phase2.visit') and actor_id='00000000-0000-4000-8000-000000000031') then
   raise exception 'Clinical read was not audited'; end if;
end $$;

reset role;
update public.visits set doctor_id='10000000-0000-4000-8000-000000000032' where id=current_setting('phase2.visit')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000031',true);
select pg_temp.expect_denied($q$select public.read_visit_notes(current_setting('phase2.visit')::uuid)$q$);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000032',true);
do $$ begin
 if (public.read_visit_notes(current_setting('phase2.visit')::uuid)->'note'->>'author_id') is distinct from '00000000-0000-4000-8000-000000000031' then
   raise exception 'Reassignment lost note authorship'; end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select public.cancel_appointment(current_setting('phase2.appointment')::uuid);
do $$ begin
 if not exists(select 1 from public.payments where reference_id=current_setting('phase2.appointment')::uuid and status='pending') then
   raise exception 'Cancellation rewrote payment state'; end if;
 if not exists(select 1 from public.available_slots('10000000-0000-4000-8000-000000000031',current_date+14) where "time"='10:00' and available) then
   raise exception 'Cancellation did not release slot'; end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
select pg_temp.expect_denied('select * from public.appointments');
do $$ declare a public.appointments; begin
 a=public.book_appointment_atomic('',null,'Unlinked Guest','phase2-patient-a@example.test','9999999999',
  '10000000-0000-4000-8000-000000000031',current_setting('phase2.department')::uuid,current_date+14,'11:00','','pay_at_hospital');
 if a.id is null or a.patient_id=current_setting('phase2.patient_a')::uuid then raise exception 'Guest booking failed or linked another patient'; end if;
end $$;
do $$ begin
 if (select count(*) from public.departments)<>12 then raise exception 'Anonymous catalogue access broke'; end if;
end $$;
reset role;
rollback;
select 'PASS: signup, identity, slot uniqueness, role isolation, audited clinical reads, reassignment, finalization and cancellation' as phase2_access_result;
