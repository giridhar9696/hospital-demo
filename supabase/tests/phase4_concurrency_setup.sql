-- Dedicated test project only. Run cleanup even if either concurrent action fails.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000071','phase4-race-doctor@example.test','{"full_name":"Queue race doctor"}'),
 ('00000000-0000-4000-8000-000000000072','phase4-race-reception@example.test','{"full_name":"Queue race patient"}');
update public.profiles set role='doctor' where id='00000000-0000-4000-8000-000000000071';
update public.profiles set role='receptionist' where id='00000000-0000-4000-8000-000000000072';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000071','phase4-race-doctor','Queue race doctor','Consultant','Test','Test',id,'Fictional concurrency fixture' from public.departments where slug='cardiology';
insert into public.doctor_schedules(doctor_id,day_of_week,start_time,end_time,slot_duration_minutes)
select '10000000-0000-4000-8000-000000000071',n,'00:00','23:59',1 from generate_series(0,6) n;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000072',true);
select set_config('p4.race1',(public.reception_book_visit(gen_random_uuid(),(select id from public.patients where profile_id=auth.uid()),'10000000-0000-4000-8000-000000000071',(now() at time zone 'Asia/Kolkata')::date,'23:55',true)).id::text,true);
select set_config('p4.race2',(public.reception_book_visit(gen_random_uuid(),(select id from public.patients where profile_id=auth.uid()),'10000000-0000-4000-8000-000000000071',(now() at time zone 'Asia/Kolkata')::date,'23:56',true)).id::text,true);
select public.queue_action(current_setting('p4.race1')::uuid,1,'arrive',p_confirmed=>true);
select public.queue_action(current_setting('p4.race2')::uuid,1,'arrive',p_confirmed=>true);
commit;
