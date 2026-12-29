-- Synthetic records only. Run on the separate test project. Everything rolls back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000051','phase3-reception@example.test','{"full_name":"Reception fixture"}'),
 ('00000000-0000-4000-8000-000000000052','phase3-patient@example.test','{"full_name":"Patient fixture"}'),
 ('00000000-0000-4000-8000-000000000053','phase3-doctor@example.test','{"full_name":"Doctor fixture"}');
update public.profiles set role='receptionist' where id='00000000-0000-4000-8000-000000000051';
update public.profiles set role='doctor' where id='00000000-0000-4000-8000-000000000053';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000053','00000000-0000-4000-8000-000000000053','phase3-doctor','Phase 3 Doctor','Consultant','Test','Test',id,'Fictional test record'
from public.departments where slug='cardiology';
insert into public.doctor_schedules(doctor_id,day_of_week,start_time,end_time)
select '10000000-0000-4000-8000-000000000053',d,'09:00','17:00' from generate_series(0,6) d;
select set_config('phase3.patient',(select id::text from public.patients where profile_id='00000000-0000-4000-8000-000000000052'),true);
select set_config('phase3.department',(select id::text from public.departments where slug='cardiology'),true);
do $$ begin
 if has_function_privilege('anon','public.reception_search_patients(text)','execute')
   or has_function_privilege('anon','public.reception_register_patient(uuid,jsonb)','execute')
   or has_function_privilege('anon','public.reception_book_visit(uuid,uuid,uuid,date,time,boolean)','execute')
   or has_function_privilege('anon','public.reception_open_booking(uuid,uuid,boolean,text)','execute')
   or has_function_privilege('anon','public.reception_day(date,uuid)','execute') then raise exception 'Anonymous reception RPC access'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000052',true);
do $$ begin
 begin perform public.reception_search_patients('fixture'); raise exception 'Patient search permitted'; exception when insufficient_privilege then null; end;
 begin perform public.reception_day(current_date); raise exception 'Patient day access permitted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000053',true);
do $$ begin
 begin perform public.reception_day(current_date); raise exception 'Doctor reception access permitted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000051',true);
select set_config('phase3.registration',(public.reception_register_patient('20000000-0000-4000-8000-000000000051',
 '{"full_name":"Shared Reception Fixture","phone":"9999999951","email":"","gender":"Prefer not to say"}')).id::text,true);
do $$ declare p public.patients; other public.patients; begin
 p=public.reception_register_patient('20000000-0000-4000-8000-000000000051','{"full_name":"Shared Reception Fixture","phone":"9999999951","email":"","gender":"Prefer not to say"}');
 if p.id<>current_setting('phase3.registration')::uuid or p.patient_code is null or p.profile_id is not null or p.email is not null then raise exception 'Registration identity or replay failed'; end if;
 other=public.reception_register_patient('20000000-0000-4000-8000-000000000052','{"full_name":"Shared Reception Fixture","phone":"9999999951","email":"","gender":"Prefer not to say"}');
 if other.id=p.id or other.patient_code=p.patient_code then raise exception 'Shared demographics merged patients'; end if;
 if (select count(*) from public.reception_search_patients('9999999951'))<>2 then raise exception 'Patient search failed'; end if;
 begin perform public.reception_register_patient('20000000-0000-4000-8000-000000000051','{"full_name":"Changed fixture","phone":"9999999951"}');
  raise exception 'Changed registration replay accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.reception_book_visit('30000000-0000-4000-8000-000000000051',p.id,'10000000-0000-4000-8000-000000000053',current_date+14,'09:00',false);
  raise exception 'Unconfirmed identity accepted'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('phase3.walkin',(public.reception_book_visit('30000000-0000-4000-8000-000000000051',current_setting('phase3.registration')::uuid,
 '10000000-0000-4000-8000-000000000053',current_date+14,'09:00',true)).id::text,true);
do $$ declare v public.visits; a public.appointments; begin
 v=public.reception_book_visit('30000000-0000-4000-8000-000000000051',current_setting('phase3.registration')::uuid,'10000000-0000-4000-8000-000000000053',current_date+14,'09:00',true);
 if v.id<>current_setting('phase3.walkin')::uuid or v.arrived_at is not null or v.status<>'registered' then raise exception 'Walk-in replay or arrival failed'; end if;
 select * into a from public.appointments where id=v.appointment_id;
 if a.patient_id<>current_setting('phase3.registration')::uuid or a.booking_source<>'walk_in' or a.payment_status<>'pay_at_hospital' then raise exception 'Walk-in record incorrect'; end if;
 begin perform public.reception_book_visit('30000000-0000-4000-8000-000000000051',a.patient_id,a.doctor_id,current_date+14,'09:30',true);
  raise exception 'Changed visit replay accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.book_appointment_atomic('',a.patient_id,'ignored','ignored@example.test','9999999951',a.doctor_id,a.department_id,a.appointment_date,a.slot_time,'','pay_at_hospital');
  raise exception 'Website reserved occupied reception slot'; exception when unique_violation then null; when raise_exception then if sqlerrm<>'Slot is unavailable' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000052',true);
select set_config('phase3.online',(public.book_appointment_atomic('',null,'ignored','ignored@example.test','9999999952','10000000-0000-4000-8000-000000000053',
 current_setting('phase3.department')::uuid,current_date+14,'09:30','','online')).id::text,true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000051',true);
do $$ declare v public.visits; again public.visits; before_count bigint; begin
 select count(*) into before_count from public.patients;
 begin perform public.reception_open_booking(current_setting('phase3.online')::uuid,current_setting('phase3.registration')::uuid,true,'Confirmed match');
  raise exception 'Signed-in patient booking relinked'; exception when invalid_parameter_value then null; end;
 v=public.reception_open_booking(current_setting('phase3.online')::uuid,current_setting('phase3.patient')::uuid,true);
 again=public.reception_open_booking(current_setting('phase3.online')::uuid,current_setting('phase3.patient')::uuid,true);
 if v.id<>again.id or v.patient_id<>current_setting('phase3.patient')::uuid or v.arrived_at is not null or (select count(*) from public.patients)<>before_count then raise exception 'Online identity/replay failed'; end if;
 if (select status from public.payments where reference_id=current_setting('phase3.online')::uuid)<>'pending' then raise exception 'Online payment changed'; end if;
end $$;
-- Guest booking uses the exact same allocator under anonymous identity.
select set_config('request.jwt.claim.sub','',true);
select set_config('phase3.guest',(public.book_appointment_atomic('',null,'Guest Reception Fixture','phase3-patient@example.test','9999999952','10000000-0000-4000-8000-000000000053',
 current_setting('phase3.department')::uuid,current_date+14,'10:00','','online')).id::text,true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000051',true);
do $$ declare v public.visits; a public.appointments; previous uuid; begin
 select * into a from public.appointments where id=current_setting('phase3.guest')::uuid; previous=a.patient_id;
 if previous=current_setting('phase3.patient')::uuid then raise exception 'Guest email automatically linked'; end if;
 begin perform public.reception_open_booking(a.id,current_setting('phase3.patient')::uuid,true,null);
  raise exception 'Guest linkage without reason accepted'; exception when invalid_parameter_value then null; end;
 v=public.reception_open_booking(a.id,current_setting('phase3.patient')::uuid,true,'Staff confirmed identity and existing patient ID');
 if v.patient_id<>current_setting('phase3.patient')::uuid or not exists(select 1 from public.patients where id=previous) then raise exception 'Guest match failed or source deleted'; end if;
 if not exists(select 1 from public.payments where reference_id=a.id and patient_id=v.patient_id and status='pending' and amount=a.consultation_fee) then raise exception 'Payment linkage/state incorrect'; end if;
 begin perform public.reception_open_booking(a.id,current_setting('phase3.registration')::uuid,true,'Another identity');
  raise exception 'Existing visit relinked'; exception when invalid_parameter_value then null; end;
 if jsonb_array_length(public.reception_day(current_date+14)->'visits')<>3 then raise exception 'Day view missing visits'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.audit_logs where action='LINK_BOOKING' and entity_ref=current_setting('phase3.guest')
   and details->>'patient_id'=current_setting('phase3.patient') and details->>'previous_patient_id'<>current_setting('phase3.patient')
   and actor_id='00000000-0000-4000-8000-000000000051') then raise exception 'Guest match audit missing'; end if;
end $$;
select 'Phase 3 reception checks passed; fixtures rolled back' as result;
rollback;
