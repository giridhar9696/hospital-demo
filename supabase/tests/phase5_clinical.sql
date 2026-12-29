-- Dedicated test project only. Run before 23:50 Asia/Kolkata. Fixtures roll back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000081','phase5-doctor@example.test','{"full_name":"Phase 5 Doctor"}'),
 ('00000000-0000-4000-8000-000000000082','phase5-other@example.test','{"full_name":"Other Doctor"}'),
 ('00000000-0000-4000-8000-000000000083','phase5-reception@example.test','{"full_name":"Reception"}'),
 ('00000000-0000-4000-8000-000000000084','phase5-patient@example.test','{"full_name":"Clinical Test Patient"}'),
 ('00000000-0000-4000-8000-000000000085','phase5-admin@example.test','{"full_name":"Administrator"}');
update public.profiles set role='doctor' where id in ('00000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000082');
update public.profiles set role='receptionist' where id='00000000-0000-4000-8000-000000000083';
update public.profiles set role='hospital_admin' where id='00000000-0000-4000-8000-000000000085';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography,registration_number)
select '10000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000081','phase5-doctor','Phase 5 Doctor','Consultant','Test','Test',id,'Synthetic fixture','TEST-REG' from public.departments where slug='cardiology';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000082','00000000-0000-4000-8000-000000000082','phase5-other','Other Doctor','Consultant','Test','Test',id,'Synthetic fixture' from public.departments where slug='cardiology';
insert into public.doctor_schedules(doctor_id,day_of_week,start_time,end_time,slot_duration_minutes)
select '10000000-0000-4000-8000-000000000081',n,'00:00','23:59',1 from generate_series(0,6) n;
select set_config('p5.patient',(select id::text from public.patients where profile_id='00000000-0000-4000-8000-000000000084'),true);
select set_config('p5.body','{"history":"HISTORY_INTERNAL","allergies":"ALLERGIES_INTERNAL","symptoms":"SYMPTOMS_INTERNAL","findings":"FINDINGS_INTERNAL","assessment":"ASSESSMENT_INTERNAL","advice":"ADVICE_INTERNAL","internal_notes":"SECRET_INTERNAL","patient_summary":"Approved patient summary","follow_up":"Return in seven days"}',true);
create function pg_temp.expect_error(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement; exception when others then if sqlstate=expected then return; end if; raise; end;
 raise exception 'Expected SQLSTATE %, statement %',expected,statement;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000083',true);
select set_config('p5.visit',(public.reception_book_visit(gen_random_uuid(),current_setting('p5.patient')::uuid,'10000000-0000-4000-8000-000000000081',(now() at time zone 'Asia/Kolkata')::date,'23:50',true)).id::text,true);
select set_config('p5.next',(public.reception_book_visit(gen_random_uuid(),current_setting('p5.patient')::uuid,'10000000-0000-4000-8000-000000000081',(now() at time zone 'Asia/Kolkata')::date,'23:51',true)).id::text,true);
select public.queue_action(current_setting('p5.visit')::uuid,1,'arrive',p_confirmed=>true);
select public.queue_action(current_setting('p5.next')::uuid,1,'arrive',p_confirmed=>true);
select pg_temp.expect_error($q$select public.consultation_read(current_setting('p5.visit')::uuid)$q$,'42501');
select pg_temp.expect_error($q$select public.consultation_summary(current_setting('p5.visit')::uuid)$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000085',true);
select pg_temp.expect_error($q$select public.consultation_read(current_setting('p5.visit')::uuid)$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000084',true);
select pg_temp.expect_error($q$select public.consultation_read(current_setting('p5.visit')::uuid)$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000082',true);
select pg_temp.expect_error($q$select public.consultation_read(current_setting('p5.visit')::uuid)$q$,'42501');
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,0,current_setting('p5.body')::jsonb)$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,0,current_setting('p5.body')::jsonb)$q$,'P0001');
select public.queue_action(current_setting('p5.visit')::uuid,2,'start');
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,0,current_setting('p5.body')::jsonb||'{"unexpected":"field"}')$q$,'22023');
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,0,jsonb_set(current_setting('p5.body')::jsonb,'{history}',to_jsonb(repeat('x',6001))))$q$,'22023');
select pg_temp.expect_error($q$insert into public.clinical_notes(visit_id,author_id) values(current_setting('p5.visit')::uuid,auth.uid())$q$,'42501');
select public.consultation_save(current_setting('p5.visit')::uuid,0,current_setting('p5.body')::jsonb);
do $$ declare ctx jsonb; begin
 ctx=public.consultation_read(current_setting('p5.visit')::uuid);
 if ctx->'note'->>'version'<>'1' or ctx->'note'->'body'->>'internal_notes'<>'SECRET_INTERNAL' then raise exception 'Saved draft recovery failed'; end if;
end $$;
select pg_temp.expect_error($q$select public.consultation_summary(current_setting('p5.visit')::uuid)$q$,'P0001');
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,0,current_setting('p5.body')::jsonb)$q$,'P0001');
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,1,current_setting('p5.body')::jsonb,true,'20000000-0000-4000-8000-000000000081',false)$q$,'22023');
select public.consultation_save(current_setting('p5.visit')::uuid,1,current_setting('p5.body')::jsonb,true,'20000000-0000-4000-8000-000000000081',true);
select public.consultation_save(current_setting('p5.visit')::uuid,1,current_setting('p5.body')::jsonb,true,'20000000-0000-4000-8000-000000000081',true);
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,2,current_setting('p5.body')::jsonb)$q$,'P0001');
select pg_temp.expect_error($q$select public.consultation_save(current_setting('p5.visit')::uuid,2,current_setting('p5.body')::jsonb,true,gen_random_uuid(),true)$q$,'P0001');
select pg_temp.expect_error($q$select public.consultation_amend(current_setting('p5.visit')::uuid,gen_random_uuid(),'Internal correction','Correction reason','Public addition',null,false)$q$,'22023');
select public.consultation_amend(current_setting('p5.visit')::uuid,'30000000-0000-4000-8000-000000000081','INTERNAL_AMENDMENT','Clinical correction');
select public.consultation_amend(current_setting('p5.visit')::uuid,'30000000-0000-4000-8000-000000000081','INTERNAL_AMENDMENT','Clinical correction');
select pg_temp.expect_error($q$select public.consultation_amend(current_setting('p5.visit')::uuid,'30000000-0000-4000-8000-000000000081','Different replay','Clinical correction')$q$,'22023');
select public.consultation_amend(current_setting('p5.visit')::uuid,'30000000-0000-4000-8000-000000000082','SECOND_INTERNAL_AMENDMENT','Another correction','Approved additional patient text','Return tomorrow',true);
do $$ declare summary jsonb; begin
 summary=public.consultation_summary(current_setting('p5.visit')::uuid);
 if summary->'patient'->>'full_name'<>'Clinical Test Patient' or summary->'doctor'->>'full_name'<>'Phase 5 Doctor'
  or summary->>'patient_summary'<>'Approved patient summary' or summary->>'follow_up'<>'Return in seven days' or jsonb_array_length(summary->'amendments')<>1 then raise exception 'Approved print content wrong'; end if;
 if summary::text ~ 'INTERNAL|Clinical correction|Another correction|"body"|"reason"' then raise exception 'Internal content leaked into print payload'; end if;
 if (select status from public.visits where id=current_setting('p5.visit')::uuid)<>'completed' then raise exception 'Visit not completed'; end if;
end $$;
-- Completion releases the doctor for the next waiting patient.
select public.queue_action(current_setting('p5.next')::uuid,2,'start');
do $$ declare ctx jsonb; begin
 ctx=public.consultation_read(current_setting('p5.next')::uuid);
 if jsonb_array_length(ctx->'history')<>1 or ctx->'history'->0->'body'->>'history'<>'HISTORY_INTERNAL' then raise exception 'Patient history missing'; end if;
end $$;
reset role;
-- An old completed consultation must not expose later notes for the same patient.
insert into public.visits(id,patient_id,doctor_id,status,queue_at)
values('40000000-0000-4000-8000-000000000081',current_setting('p5.patient')::uuid,'10000000-0000-4000-8000-000000000081','completed',(now() at time zone 'Asia/Kolkata')-interval '1 hour');
insert into public.clinical_notes(visit_id,author_id,body,status,finalized_at)
values('40000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000081',current_setting('p5.body')::jsonb,'final',now()-interval '1 hour');
set local role authenticated;
do $$ begin
 if jsonb_array_length(public.consultation_read('40000000-0000-4000-8000-000000000081')->'history')<>0 then raise exception 'Old visit exposed later clinical notes'; end if;
end $$;
reset role;
do $$ declare n public.clinical_notes; begin
 select * into n from public.clinical_notes where visit_id=current_setting('p5.visit')::uuid;
 if n.version<>2 or n.author_id<>'00000000-0000-4000-8000-000000000081' or n.finalized_at is null or n.body is distinct from current_setting('p5.body')::jsonb then raise exception 'Original final note changed'; end if;
 if (select count(*) from public.clinical_amendments where note_id=n.id)<>2 then raise exception 'Amendment replay duplicated records'; end if;
 if (select count(*) from public.queue_events where visit_id=n.visit_id and action='complete')<>1 then raise exception 'Completion replay duplicated events'; end if;
 if not exists(select 1 from public.payments where reference_id=(select appointment_id from public.visits where id=n.visit_id) and status='pay_at_hospital') then raise exception 'Finalization changed payment'; end if;
 if not exists(select 1 from public.audit_logs where action='PRINT_SUMMARY' and entity_ref=n.visit_id::text and actor_id=n.author_id) then raise exception 'Print read not audited'; end if;
end $$;
select pg_temp.expect_error($q$update public.clinical_notes set body='{}' where visit_id=current_setting('p5.visit')::uuid$q$,'P0001');
select pg_temp.expect_error($q$update public.clinical_amendments set body='changed' where note_id=(select id from public.clinical_notes where visit_id=current_setting('p5.visit')::uuid)$q$,'P0001');
select pg_temp.expect_error($q$delete from public.clinical_amendments where note_id=(select id from public.clinical_notes where visit_id=current_setting('p5.visit')::uuid)$q$,'P0001');
do $$ begin
 if has_function_privilege('anon','public.consultation_read(uuid)','execute') or has_function_privilege('anon','public.consultation_summary(uuid)','execute') then raise exception 'Anonymous clinical RPC access'; end if;
end $$;
select 'PASS: assigned-doctor access, drafts, versions, finalization, immutable amendments, print privacy, history, completion and unchanged payments' as phase5_result;
rollback;
