-- Synthetic transaction only. The dedicated test database retains no fixtures.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
('00000000-0000-4000-8000-000000000081','rx-doctor@example.test','{"full_name":"Synthetic Rx Doctor"}'),
('00000000-0000-4000-8000-000000000082','rx-pharmacist@example.test','{"full_name":"Synthetic Pharmacist","role":"pharmacist"}'),
('00000000-0000-4000-8000-000000000083','rx-admin@example.test','{"full_name":"Synthetic Admin"}');
do $$ begin if (select role from public.profiles where id='00000000-0000-4000-8000-000000000082')<>'patient' then raise exception 'Signup role escalation';end if;end $$;
update public.profiles set role='doctor' where id='00000000-0000-4000-8000-000000000081';
update public.profiles set role='pharmacist' where id='00000000-0000-4000-8000-000000000082';
update public.profiles set role='hospital_admin' where id='00000000-0000-4000-8000-000000000083';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000081','00000000-0000-4000-8000-000000000081','synthetic-rx-doctor','Synthetic Rx Doctor','Consultant','Test','Test',id,'Synthetic only' from public.departments where slug='cardiology';
insert into public.visits(id,patient_id,doctor_id,status) select '40000000-0000-4000-8000-000000000081',id,'10000000-0000-4000-8000-000000000081','in_consultation' from public.patients where profile_id='00000000-0000-4000-8000-000000000081';
create function pg_temp.expect_error(statement text,expected text) returns void language plpgsql as $$ begin begin execute statement;exception when others then if sqlstate=expected then return;end if;raise;end;raise exception 'Expected SQLSTATE %',expected;end $$;
create function pg_temp.rx_cmd(action text,id uuid) returns jsonb language sql as $$ select jsonb_build_object('action',action,'id',id,'version',0,'request_id',gen_random_uuid(),'confirmed',true,'reason','Synthetic reviewed movement','reference','SYNTHETIC-REF','replaces_id',null); $$;
select set_config('rx.catalogue',(pg_temp.rx_cmd('catalogue','30000000-0000-4000-8000-000000000081')||'{"medicine":{"code":"SYNTH-RX","name":"Synthetic medicine","strength":"Test only","form":"Test form","unit":"unit","active":true}}')::text,true);
select set_config('rx.stock',(pg_temp.rx_cmd('stock','50000000-0000-4000-8000-000000000081')||'{"medicine_id":"30000000-0000-4000-8000-000000000081","lot":"SYNTHETIC","expires_on":"2099-01-01","quantity":12}')::text,true);
select set_config('rx.sign',(pg_temp.rx_cmd('sign','40000000-0000-4000-8000-000000000081')||'{"lines":[{"id":"60000000-0000-4000-8000-000000000081","medicine":{"id":"30000000-0000-4000-8000-000000000081"},"alternatives":[],"quantity":10,"dose":"Clinician entered","route":"Test route","frequency":"Test schedule","duration":"Test duration","instructions":"Synthetic only"}]}')::text,true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000083',true);
select public.pharmacy_command(current_setting('rx.catalogue')::jsonb);
select pg_temp.expect_error('select public.pharmacy_command(current_setting(''rx.stock'')::jsonb)','42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select set_config('rx.id',public.pharmacy_command(current_setting('rx.sign')::jsonb)->>'id',true);
select public.pharmacy_command(current_setting('rx.sign')::jsonb);
select pg_temp.expect_error('select public.pharmacy_command(current_setting(''rx.sign'')::jsonb||jsonb_build_object(''request_id'',gen_random_uuid()))','P0001');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000082',true);
select public.pharmacy_command(current_setting('rx.stock')::jsonb);
select public.pharmacy_command(current_setting('rx.stock')::jsonb);
select pg_temp.expect_error('select * from public.stock_entries','42501');
select set_config('rx.issue',(pg_temp.rx_cmd('dispense',current_setting('rx.id')::uuid)||'{"line_id":"60000000-0000-4000-8000-000000000081","batch_id":"50000000-0000-4000-8000-000000000081","quantity":4}')::text,true);
select public.pharmacy_command(current_setting('rx.issue')::jsonb);
select public.pharmacy_command(current_setting('rx.issue')::jsonb);
select pg_temp.expect_error('select public.pharmacy_command(current_setting(''rx.issue'')::jsonb||''{"quantity":5}'')','P0001');
select pg_temp.expect_error('select public.pharmacy_command(current_setting(''rx.issue'')::jsonb||jsonb_build_object(''request_id'',gen_random_uuid(),''quantity'',7))','P0001');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select set_config('rx.new',public.pharmacy_command(current_setting('rx.sign')::jsonb||jsonb_build_object('request_id',gen_random_uuid(),'replaces_id',current_setting('rx.id')))->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000082',true);
select pg_temp.expect_error('select public.pharmacy_command(current_setting(''rx.issue'')::jsonb||jsonb_build_object(''request_id'',gen_random_uuid()))','P0001');
select public.pharmacy_command(current_setting('rx.issue')::jsonb||jsonb_build_object('request_id',gen_random_uuid(),'id',current_setting('rx.new'),'quantity',6));
select pg_temp.expect_error('select public.pharmacy_command(current_setting(''rx.issue'')::jsonb||jsonb_build_object(''request_id'',gen_random_uuid(),''id'',current_setting(''rx.new''),''quantity'',1))','P0001');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select set_config('rx.cancel',pg_temp.rx_cmd('cancel',current_setting('rx.new')::uuid)::text,true);
select public.pharmacy_cancel(current_setting('rx.cancel')::jsonb);
select public.pharmacy_cancel(current_setting('rx.cancel')::jsonb);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000083',true);
do $$ begin if jsonb_array_length(public.pharmacy_read()->'prescriptions')<>0 then raise exception 'Admin prescription exposure';end if;end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select quantity from public.medicine_batches where lot='SYNTHETIC')<>2 or (select count(*) from public.stock_entries)<>3 or (select count(*) from public.prescriptions)<>3 or (select count(*) from public.prescriptions where (data->>'voided')::boolean)<>1 then raise exception 'Stock/cancellation/replay inconsistency';end if;
 begin update public.stock_entries set reason='rewrite';raise exception using errcode='XX000',message='Mutable stock ledger';exception when sqlstate 'P0001' then null;end;
 begin update public.prescriptions set data='{}';raise exception using errcode='XX000',message='Mutable signed prescription';exception when sqlstate 'P0001' then null;end;
end $$;
rollback;


