-- Only nivarana-hms-test. Committed disposable fixtures; always run paired cleanup.
begin;
select set_config('request.jwt.claim.sub','',true);
do $$ begin if exists(select 1 from public.profiles where id in ('00000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-000000000052','00000000-0000-4000-8000-000000000053')) then raise exception 'Race fixture namespace occupied';end if;end $$;
insert into auth.users(id,email,raw_user_meta_data) values
('00000000-0000-4000-8000-000000000051','bed-race-doctor@example.test','{"full_name":"Synthetic Bed Race Doctor"}'),
('00000000-0000-4000-8000-000000000052','bed-race-admin@example.test','{"full_name":"Synthetic Bed Race Admin"}'),
('00000000-0000-4000-8000-000000000053','bed-race-patient@example.test','{"full_name":"Synthetic Bed Race Patient"}');
update public.profiles set role='doctor' where id='00000000-0000-4000-8000-000000000051';
update public.profiles set role='hospital_admin' where id='00000000-0000-4000-8000-000000000052';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-000000000051','synthetic-bed-race','Synthetic Bed Race Doctor','Consultant','Test','Test',id,'Synthetic only' from public.departments where slug='cardiology';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000052',true);
select public.inpatient_command('{"action":"bed","id":"20000000-0000-4000-8000-000000000051","request_id":"90000000-0000-4000-8000-000000000051","version":0,"confirmed":true,"body":"","reason":"Synthetic race setup","reference":"SYNTHETIC","ward":"SYNTHETIC-RACE","room":"Test","label":"Race","active":true}');
commit;
