-- Dedicated test project only. Fixtures and all operational changes roll back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000061','phase4-reception@example.test','{"full_name":"Reception fixture"}'),
 ('00000000-0000-4000-8000-000000000062','phase4-doctor@example.test','{"full_name":"Doctor fixture"}'),
 ('00000000-0000-4000-8000-000000000063','phase4-other@example.test','{"full_name":"Other doctor"}'),
 ('00000000-0000-4000-8000-000000000064','phase4-patient@example.test','{"full_name":"Patient fixture"}');
update public.profiles set role='receptionist' where id='00000000-0000-4000-8000-000000000061';
update public.profiles set role='doctor' where id in ('00000000-0000-4000-8000-000000000062','00000000-0000-4000-8000-000000000063');
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000062','00000000-0000-4000-8000-000000000062','phase4-doctor','Phase 4 Doctor','Consultant','Test','Test',id,'Fictional test record' from public.departments where slug='cardiology';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000063','00000000-0000-4000-8000-000000000063','phase4-other','Phase 4 Other','Consultant','Test','Test',id,'Fictional test record' from public.departments where slug='cardiology';
insert into public.doctor_schedules(doctor_id,day_of_week,start_time,end_time,slot_duration_minutes)
select d.id,n,'00:00','23:59',1 from public.doctors d cross join generate_series(0,6) n where d.slug in ('phase4-doctor','phase4-other');
select set_config('p4.patient',(select id::text from public.patients where profile_id='00000000-0000-4000-8000-000000000064'),true);
select set_config('p4.day',((now() at time zone 'Asia/Kolkata')::date)::text,true);
create function pg_temp.expect_error(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement; exception when others then if sqlstate=expected then return; end if; raise; end;
 raise exception 'Expected SQLSTATE %, statement %',expected,statement;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000064',true);
select pg_temp.expect_error($q$select public.queue_day(current_date)$q$,'42501');
select pg_temp.expect_error($q$select public.queue_action(null,0,'arrive')$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000061',true);
select set_config('p4.v1',(public.reception_book_visit(gen_random_uuid(),current_setting('p4.patient')::uuid,'10000000-0000-4000-8000-000000000062',current_setting('p4.day')::date,'23:50',true)).id::text,true);
select set_config('p4.v2',(public.reception_book_visit(gen_random_uuid(),current_setting('p4.patient')::uuid,'10000000-0000-4000-8000-000000000062',current_setting('p4.day')::date,'23:51',true)).id::text,true);
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v1')::uuid,1,'arrive',p_confirmed=>false)$q$,'22023');
-- reception_book_visit's request-key update already increments the queue version.
select public.queue_action(current_setting('p4.v1')::uuid,1,'arrive',p_confirmed=>true);
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v1')::uuid,1,'arrive',p_confirmed=>true)$q$,'P0001');
select public.queue_action(current_setting('p4.v2')::uuid,1,'arrive',p_confirmed=>true);
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v2')::uuid,2,'urgent',p_reason=>'')$q$,'22023');
select public.queue_action(current_setting('p4.v2')::uuid,2,'urgent',p_reason=>'Clinical staff instructed urgency');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000063',true);
do $$ begin
 if jsonb_array_length(public.queue_day(current_setting('p4.day')::date)->'visits')<>0 then raise exception 'Unassigned doctor can see queue'; end if;
end $$;
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v1')::uuid,2,'start')$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000062',true);
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v1')::uuid,2,'start')$q$,'P0001');
select public.queue_action(current_setting('p4.v2')::uuid,3,'start');
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v1')::uuid,2,'start')$q$,'P0001');
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v1')::uuid,2,'skip',p_reason=>'Patient absent')$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000061',true);
select public.queue_action(current_setting('p4.v1')::uuid,2,'skip',p_reason=>'Patient temporarily absent');
select public.queue_action(current_setting('p4.v1')::uuid,3,'resume');
select public.queue_action(current_setting('p4.v1')::uuid,4,'reassign',p_reason=>'Clinical staff changed assignment',p_doctor_id=>'10000000-0000-4000-8000-000000000063',p_date=>current_setting('p4.day')::date,p_time=>'23:52');
select pg_temp.expect_error($q$select public.queue_action(current_setting('p4.v1')::uuid,4,'cancel',p_reason=>'Patient requested cancellation')$q$,'P0001');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000062',true);
do $$ begin
 if exists(select 1 from jsonb_array_elements(public.queue_day(current_setting('p4.day')::date)->'visits') v where v->>'id'=current_setting('p4.v1')) then raise exception 'Old doctor still sees reassigned visit'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000063',true);
do $$ begin
 if not exists(select 1 from jsonb_array_elements(public.queue_day(current_setting('p4.day')::date)->'events') e where e->>'action'='reassign') then raise exception 'Reassignment alert missing'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000061',true);
select public.queue_action(current_setting('p4.v1')::uuid,5,'move',p_reason=>'Patient returns another day',p_date=>current_setting('p4.day')::date+1,p_time=>'09:00');
do $$ declare v public.visits; begin
 select * into v from public.visits where id=current_setting('p4.v1')::uuid;
 if v.status<>'registered' or v.arrived_at is not null or v.original_scheduled_at::time<>'23:50' then raise exception 'Moving day did not reset arrival or retain origin'; end if;
end $$;
select public.queue_action(current_setting('p4.v1')::uuid,6,'cancel',p_reason=>'Patient requested cancellation');
do $$ declare v public.visits; begin
 select * into v from public.visits where id=current_setting('p4.v1')::uuid;
 if v.status<>'cancelled' then raise exception 'Cancellation missing'; end if;
 if not exists(select 1 from public.payments where reference_id=v.appointment_id and status='pay_at_hospital') then raise exception 'Cancellation changed payment'; end if;
 if not exists(select 1 from public.available_slots(v.doctor_id,v.queue_at::date) s where s.time='09:00' and s.available) then raise exception 'Cancelled slot not released'; end if;
end $$;
-- Simulate an old booking whose patient arrives late today.
select set_config('p4.late',(public.reception_book_visit(gen_random_uuid(),current_setting('p4.patient')::uuid,'10000000-0000-4000-8000-000000000063',current_setting('p4.day')::date+1,'00:00',true)).id::text,true);
reset role;
update public.appointments set appointment_date=current_setting('p4.day')::date,slot_time='00:00' where id=(select appointment_id from public.visits where id=current_setting('p4.late')::uuid);
update public.visits set queue_at=current_setting('p4.day')::date,original_scheduled_at=current_setting('p4.day')::date where id=current_setting('p4.late')::uuid;
set local role authenticated;
select public.queue_action(current_setting('p4.late')::uuid,2,'arrive',p_confirmed=>true);
do $$ declare v public.visits; begin
 select * into v from public.visits where id=current_setting('p4.late')::uuid;
 if v.queue_at<=v.original_scheduled_at or v.arrived_at is null or v.status<>'waiting' then raise exception 'Late arrival not reallocated'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.queue_events where action='arrive' and visit_id=current_setting('p4.v1')::uuid)<>1 then raise exception 'Arrival duplicated or lost'; end if;
 if not exists(select 1 from public.queue_events where action='reassign' and actor_id='00000000-0000-4000-8000-000000000061' and length(reason)>5 and before_state->>'doctor_id'<>after_state->>'doctor_id') then raise exception 'Attributable reassignment missing'; end if;
 if has_function_privilege('anon','public.queue_day(date,uuid)','execute') or has_table_privilege('authenticated','public.queue_events','INSERT') then raise exception 'Queue permissions too broad'; end if;
end $$;
select 'PASS: queue roles, arrivals, alerts, versions, priority, ordering, reassignment, rescheduling, late arrival and cancellation' as phase4_result;
rollback;
