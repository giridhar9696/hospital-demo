-- Dedicated test project. Synthetic identities, signed-in role simulation; everything rolls back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000061','phase6-reception@example.test','{"full_name":"Billing Reception"}'),
 ('00000000-0000-4000-8000-000000000062','phase6-admin@example.test','{"full_name":"Billing Admin"}'),
 ('00000000-0000-4000-8000-000000000063','phase6-patient@example.test','{"full_name":"Billing Patient"}');
update public.profiles set role='receptionist' where id='00000000-0000-4000-8000-000000000061';
update public.profiles set role='hospital_admin' where id='00000000-0000-4000-8000-000000000062';
insert into public.doctors(id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000061','phase6-doctor','Billing Doctor','Consultant','Test','Test',id,'Synthetic fixture' from public.departments where slug='cardiology';
insert into public.appointments(id,reference,patient_id,patient_name,patient_email,patient_phone,doctor_id,department_id,appointment_date,slot_time,consultation_fee,payment_method,payment_status,status)
select ('20000000-0000-4000-8000-00000000006'||n)::uuid,'PHASE6-'||n,p.id,'Billing Patient','phase6-patient@example.test','9999999963','10000000-0000-4000-8000-000000000061',d.id,current_date+n,'10:00',1000,'online','pending','confirmed'
from generate_series(1,3) n cross join public.patients p cross join public.departments d where p.profile_id='00000000-0000-4000-8000-000000000063' and d.slug='cardiology';
select set_config('p6.charge',(select id::text from public.visit_charges where appointment_id='20000000-0000-4000-8000-000000000061'),true);
select set_config('p6.second',(select id::text from public.visit_charges where appointment_id='20000000-0000-4000-8000-000000000062'),true);
select set_config('p6.third',(select id::text from public.visit_charges where appointment_id='20000000-0000-4000-8000-000000000063'),true);
create function pg_temp.expect_error(statement text,expected text) returns void language plpgsql as $$
begin begin execute statement; exception when others then if sqlstate=expected then return; end if; raise; end; raise exception 'Expected SQLSTATE %, statement %',expected,statement; end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000063',true);
select pg_temp.expect_error('select public.billing_read()','42501');
select pg_temp.expect_error($q$select public.billing_gateway_event('fake-event','{}')$q$,'42501');
select set_config('p6.order',public.billing_reserve_order('20000000-0000-4000-8000-000000000061')::text,true);
do $$ begin if (public.billing_reserve_order('20000000-0000-4000-8000-000000000061')->>'create')::boolean then raise exception 'Duplicate provider order reservation'; end if; end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000061',true);
select set_config('p6.input',jsonb_build_object('action','collect','request_id','30000000-0000-4000-8000-000000000061','charge_id',current_setting('p6.charge'),'amount_paise',100000,'method','upi','reference','TEST-UPI-6','confirmed',true,'reason','','collection_id',null)::text,true);
select pg_temp.expect_error($q$select public.billing_command(current_setting('p6.input')::jsonb||'{"confirmed":false}')$q$,'22023');
select set_config('p6.collection',(public.billing_command(current_setting('p6.input')::jsonb)->>'id'),true);
select public.billing_command(current_setting('p6.input')::jsonb);
select pg_temp.expect_error($q$select public.billing_command(current_setting('p6.input')::jsonb||'{"amount_paise":100}')$q$,'P0001');
select pg_temp.expect_error($q$select public.billing_command(current_setting('p6.input')::jsonb||jsonb_build_object('request_id',gen_random_uuid()))$q$,'P0001');
select pg_temp.expect_error($q$select public.billing_command(current_setting('p6.input')::jsonb||jsonb_build_object('request_id',gen_random_uuid(),'charge_id',current_setting('p6.second')))$q$,'23505');
select pg_temp.expect_error($q$insert into public.collections(charge_id,amount_paise,method,status,idempotency_key) values(current_setting('p6.charge')::uuid,1,'cash','received',gen_random_uuid())$q$,'42501');
select set_config('p6.refund',jsonb_build_object('action','refund','request_id','30000000-0000-4000-8000-000000000062','charge_id',current_setting('p6.charge'),'amount_paise',40000,'method','cash','reference','TEST-REFUND-6','confirmed',true,'reason','External refund completed','collection_id',current_setting('p6.collection'))::text,true);
select pg_temp.expect_error($q$select public.billing_command(current_setting('p6.refund')::jsonb)$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000062',true);
select public.billing_command(current_setting('p6.refund')::jsonb);
select public.billing_command(current_setting('p6.refund')::jsonb);
select pg_temp.expect_error($q$select public.billing_command(current_setting('p6.refund')::jsonb||jsonb_build_object('request_id',gen_random_uuid(),'reference','TEST-EXCESS','amount_paise',60001))$q$,'P0001');
select public.billing_command(jsonb_build_object('action','defer','request_id',gen_random_uuid(),'charge_id',current_setting('p6.second'),'amount_paise',0,'method','cash','reference','','confirmed',false,'reason','Patient will pay later','collection_id',null));
select public.billing_read();
reset role;
select set_config('request.jwt.claim.sub','',true);
select public.billing_bind_order((current_setting('p6.order')::jsonb->>'id')::uuid,'order_PHASE6',100000,'INR');
select pg_temp.expect_error($q$select public.billing_gateway_event('invalid-amount','{"id":"pay_TEST6","order_id":"order_PHASE6","amount":1,"currency":"INR","status":"captured"}')$q$,'22023');
select public.billing_gateway_event('event-failed','{"id":"pay_FAILED6","order_id":"order_PHASE6","amount":100000,"currency":"INR","status":"failed"}');
select public.billing_gateway_event('event-captured','{"id":"pay_TEST6","order_id":"order_PHASE6","amount":100000,"currency":"INR","status":"captured"}');
select public.billing_gateway_event('event-captured','{"id":"pay_TEST6","order_id":"order_PHASE6","amount":100000,"currency":"INR","status":"captured"}');
select public.billing_gateway_event('event-captured-other-source','{"id":"pay_TEST6","order_id":"order_PHASE6","amount":100000,"currency":"INR","status":"captured"}');
select public.billing_gateway_event('event-old-failure','{"id":"pay_TEST6","order_id":"order_PHASE6","amount":100000,"currency":"INR","status":"failed"}');
select pg_temp.expect_error($q$update public.collections set amount_paise=1 where id=current_setting('p6.collection')::uuid$q$,'P0001');
select pg_temp.expect_error($q$delete from public.collection_refunds where collection_id=current_setting('p6.collection')::uuid$q$,'P0001');
do $$ declare ch uuid=current_setting('p6.charge')::uuid; r jsonb; begin
 if (select count(*) from public.collections where charge_id=ch)<>2 then raise exception 'Duplicate/lost collections'; end if;
 if (select sum(amount_paise) from public.collections where charge_id=ch)<>200000 then raise exception 'Delayed capture was lost'; end if;
 if (select sum(amount_paise) from public.collection_refunds where collection_id=current_setting('p6.collection')::uuid)<>40000 then raise exception 'Duplicate refund'; end if;
 select receipt into r from public.collections where id=current_setting('p6.collection')::uuid;
 if r->>'patient_name'<>'Billing Patient' or r->>'actor_name'<>'Billing Reception' or r->>'amount_paise'<>'100000' then raise exception 'Receipt snapshot invalid'; end if;
 if (select status from private.gateway_orders where provider_order_id='order_PHASE6')<>'received' then raise exception 'Stale failure downgraded capture'; end if;
 if (select status from public.appointments where id='20000000-0000-4000-8000-000000000061')<>'confirmed' then raise exception 'Financial posting changed clinical state'; end if;
end $$;
-- Refund after capture, then a newly delivered duplicate capture must not reset pending.
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000062',true);
select public.billing_command(jsonb_build_object('action','refund','request_id',gen_random_uuid(),'charge_id',current_setting('p6.charge'),'amount_paise',60000,'method','cash','reference','TEST-REFUND-REST','confirmed',true,'reason','Remaining external refund','collection_id',current_setting('p6.collection')));
reset role;
select set_config('request.jwt.claim.sub','',true);
select set_config('p6.online',(select id::text from public.collections where provider_payment_id='pay_TEST6'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000062',true);
select public.billing_command(jsonb_build_object('action','refund','request_id',gen_random_uuid(),'charge_id',current_setting('p6.charge'),'amount_paise',100000,'method','cash','reference','TEST-REFUND-ONLINE','confirmed',true,'reason','Online refund completed externally','collection_id',current_setting('p6.online')));
reset role;
select set_config('request.jwt.claim.sub','',true);
select public.billing_gateway_event('event-capture-after-refund','{"id":"pay_TEST6","order_id":"order_PHASE6","amount":100000,"currency":"INR","status":"captured"}');
do $$ begin if (select payment_status from public.appointments where id='20000000-0000-4000-8000-000000000061')<>'pending' then raise exception 'Duplicate capture overwrote refund projection'; end if; end $$;
-- Cancelled booking with no visit: still post a real late capture, do not resurrect it.
update public.appointments set status='cancelled' where id='20000000-0000-4000-8000-000000000061';
select public.billing_gateway_event('event-captured-after-cancel','{"id":"pay_TEST6","order_id":"order_PHASE6","amount":100000,"currency":"INR","status":"captured"}');
do $$ begin if (select status from public.appointments where id='20000000-0000-4000-8000-000000000061')<>'cancelled' then raise exception 'Capture resurrected cancellation'; end if; end $$;
select 'Phase 6 billing checks passed' as result;
rollback;
