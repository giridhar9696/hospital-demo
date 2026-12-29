-- Dedicated test project only; synthetic fixtures and every write roll back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
('00000000-0000-4000-8000-000000000091','lab-doctor@example.test','{"full_name":"Synthetic Lab Doctor"}'),
('00000000-0000-4000-8000-000000000092','lab-tech@example.test','{"full_name":"Synthetic Lab Tech","role":"lab_technician","can_verify_lab":true}'),
('00000000-0000-4000-8000-000000000093','lab-verifier@example.test','{"full_name":"Synthetic Lab Verifier"}'),
('00000000-0000-4000-8000-000000000094','lab-admin@example.test','{"full_name":"Synthetic Lab Admin"}');
do $$ begin if exists(select 1 from public.profiles where id='00000000-0000-4000-8000-000000000092' and (role<>'patient' or can_verify_lab)) then raise exception 'Signup escalated laboratory privilege';end if;end $$;
update public.profiles set role='doctor' where id='00000000-0000-4000-8000-000000000091';
update public.profiles set role='lab_technician' where id in ('00000000-0000-4000-8000-000000000092','00000000-0000-4000-8000-000000000093');
update public.profiles set can_verify_lab=true where id='00000000-0000-4000-8000-000000000093';
update public.profiles set role='hospital_admin' where id='00000000-0000-4000-8000-000000000094';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000091','00000000-0000-4000-8000-000000000091','synthetic-lab-doctor','Synthetic Lab Doctor','Consultant','Test','Test',id,'Synthetic only' from public.departments where slug='cardiology';
insert into public.visits(id,patient_id,doctor_id,status) select '40000000-0000-4000-8000-000000000091',id,'10000000-0000-4000-8000-000000000091','in_consultation' from public.patients where profile_id='00000000-0000-4000-8000-000000000091';
create function pg_temp.expect_error(statement text,expected text) returns void language plpgsql as $$ begin begin execute statement;exception when others then if sqlstate=expected then return;end if;raise;end;raise exception 'Expected SQLSTATE %',expected;end $$;
create function pg_temp.lab_cmd(action text,id text,version integer,b text default '',reason text default '',sample text default '') returns jsonb language sql as $$ select jsonb_build_object('action',action,'id',id,'version',version,'request_id',gen_random_uuid(),'body',b,'reason',reason,'sample_reference',sample,'confirmed',true,'critical',true,'priority','routine'); $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000094',true);
select public.laboratory_command(pg_temp.lab_cmd('catalogue','30000000-0000-4000-8000-000000000091',0)||'{"test":{"code":"TEST-LAB","name":"Synthetic test","specimen":"Synthetic tube","instructions":"Synthetic only","units":"test","reference_range":"Hospital approval pending","active":true}}');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000091',true);
select set_config('lab.request',pg_temp.lab_cmd('order','40000000-0000-4000-8000-000000000091',0,'30000000-0000-4000-8000-000000000091')::text,true);
select set_config('lab.order',(public.laboratory_command(current_setting('lab.request')::jsonb)->>'id'),true);
select public.laboratory_command(current_setting('lab.request')::jsonb);
select set_config('lab.second',(public.laboratory_command(pg_temp.lab_cmd('order','40000000-0000-4000-8000-000000000091',0,'30000000-0000-4000-8000-000000000091'))->>'id'),true);
select pg_temp.expect_error($q$select public.laboratory_command(current_setting('lab.request')::jsonb||'{"priority":"urgent"}')$q$,'P0001');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000092',true);
select pg_temp.expect_error($q$update public.profiles set can_verify_lab=true where id=auth.uid()$q$,'42501');
select pg_temp.expect_error($q$select public.laboratory_command(pg_temp.lab_cmd('process',current_setting('lab.order'),1))$q$,'P0001');
select pg_temp.expect_error($q$select public.laboratory_command(pg_temp.lab_cmd('collect',current_setting('lab.order'),1,'','','SPECIMEN-TEST')||'{"confirmed":false}')$q$,'22023');
select public.laboratory_command(pg_temp.lab_cmd('collect',current_setting('lab.order'),1,'','','SPECIMEN-TEST'));
select pg_temp.expect_error($q$select public.laboratory_command(pg_temp.lab_cmd('collect',current_setting('lab.second'),1,'','','SPECIMEN-TEST'))$q$,'23505');
select public.laboratory_command(pg_temp.lab_cmd('cancel',current_setting('lab.second'),1,'','Duplicate investigation cancelled'));
select pg_temp.expect_error($q$select public.laboratory_command(pg_temp.lab_cmd('receive',current_setting('lab.order'),1))$q$,'P0001');
select public.laboratory_command(pg_temp.lab_cmd('receive',current_setting('lab.order'),2));
select public.laboratory_command(pg_temp.lab_cmd('process',current_setting('lab.order'),3));
select public.laboratory_command(pg_temp.lab_cmd('complete',current_setting('lab.order'),4,'UNVERIFIED-SENTINEL'));
select pg_temp.expect_error($q$select public.laboratory_command(pg_temp.lab_cmd('verify',current_setting('lab.order'),5))$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000091',true);
do $$ begin if public.laboratory_read()::text like '%UNVERIFIED-SENTINEL%' then raise exception 'Unverified result exposed';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000093',true);
select set_config('lab.verify',pg_temp.lab_cmd('verify',current_setting('lab.order'),5)::text,true);
select public.laboratory_command(current_setting('lab.verify')::jsonb);
select public.laboratory_command(current_setting('lab.verify')::jsonb);
select pg_temp.expect_error('select * from public.lab_result_versions','42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000091',true);
do $$ declare ctx jsonb;begin ctx=public.laboratory_read();if ctx->'orders'->0->'results'->0->>'body'<>'UNVERIFIED-SENTINEL' then raise exception 'Verified result missing';end if;end $$;
select public.laboratory_command(pg_temp.lab_cmd('acknowledge',current_setting('lab.order'),6));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000093',true);
select public.laboratory_command(pg_temp.lab_cmd('amend',current_setting('lab.order'),7,'Verified correction','Correction after review'));
select pg_temp.expect_error($q$select public.laboratory_command(pg_temp.lab_cmd('cancel',current_setting('lab.order'),8,'','Verified result retained'))$q$,'P0001');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000094',true);
do $$ begin if jsonb_array_length(public.laboratory_read()->'orders')<>0 then raise exception 'Admin saw clinical results';end if;end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
do $$ declare test_order_id uuid=current_setting('lab.order')::uuid;begin
 if (select count(*) from public.lab_orders)<>2 or (select count(*) from public.lab_result_versions r where r.order_id=test_order_id)<>2 then raise exception 'Duplicates or missing versions';end if;
 if (select data->>'acknowledged_at' from public.lab_orders o where o.id=test_order_id) is not null then raise exception 'Amendment did not reset acknowledgement';end if;
 if not exists(select 1 from public.lab_orders o where o.id=test_order_id and o.data->>'specimen_id' is not null and jsonb_array_length(o.data->'events')=7) then raise exception 'Sample history missing';end if;
end $$;
select pg_temp.expect_error('update public.lab_result_versions set data=''{}''','P0001');
select 'Laboratory database checks passed' as result;
rollback;
