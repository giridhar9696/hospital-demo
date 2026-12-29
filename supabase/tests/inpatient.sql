-- Dedicated test project, synthetic fixtures, every write rolled back.
begin;
select set_config('request.jwt.claim.sub','',true);
insert into auth.users(id,email,raw_user_meta_data) values
('00000000-0000-4000-8000-000000000071','ip-doctor@example.test','{"full_name":"Synthetic IP Doctor"}'),
('00000000-0000-4000-8000-000000000072','ip-nurse@example.test','{"full_name":"Synthetic IP Nurse"}'),
('00000000-0000-4000-8000-000000000073','ip-pharmacist@example.test','{"full_name":"Synthetic IP Pharmacist"}'),
('00000000-0000-4000-8000-000000000074','ip-admin@example.test','{"full_name":"Synthetic IP Admin"}'),
('00000000-0000-4000-8000-000000000075','ip-billing@example.test','{"full_name":"Synthetic IP Billing"}'),
('00000000-0000-4000-8000-000000000076','ip-reception@example.test','{"full_name":"Synthetic IP Reception"}'),
('00000000-0000-4000-8000-000000000077','ip-lab@example.test','{"full_name":"Synthetic IP Verifier"}'),
('00000000-0000-4000-8000-000000000078','ip-other-nurse@example.test','{"full_name":"Synthetic Unassigned Nurse"}');
update public.profiles set role=case right(id::text,1) when '1' then 'doctor'::public.user_role when '2' then 'nurse'::public.user_role when '3' then 'pharmacist'::public.user_role when '4' then 'hospital_admin'::public.user_role when '5' then 'billing_staff'::public.user_role when '6' then 'receptionist'::public.user_role when '7' then 'lab_technician'::public.user_role else 'nurse'::public.user_role end where id::text like '00000000-0000-4000-8000-00000000007%';
update public.profiles set can_verify_lab=true where id='00000000-0000-4000-8000-000000000077';
insert into public.doctors(id,profile_id,slug,full_name,designation,qualification,specialization,department_id,biography)
select '10000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000071','synthetic-ip-doctor','Synthetic IP Doctor','Consultant','Test','Test',id,'Synthetic only' from public.departments where slug='cardiology';
select set_config('ip.patient',(select id::text from public.patients where profile_id='00000000-0000-4000-8000-000000000071'),true);
select set_config('ip.other',(select id::text from public.patients where profile_id='00000000-0000-4000-8000-000000000072'),true);
create function pg_temp.expect_error(statement text,expected text) returns void language plpgsql as $$ begin begin execute statement;exception when others then if sqlstate=expected then return;end if;raise;end;raise exception 'Expected SQLSTATE %',expected;end $$;
create function pg_temp.ip_cmd(action text,id uuid,extra jsonb default '{}') returns jsonb language sql as $$
 with context as (select public.inpatient_read() c),ver as (select coalesce((select x->>'version' from context,jsonb_array_elements((c->'episodes')||(c->'beds')) x where x->>'id'=id::text limit 1),'0')::integer v)
 select jsonb_build_object('action',action,'id',id,'version',v,'request_id',gen_random_uuid(),'confirmed',true,'body','Synthetic documentation only','reason','Synthetic reviewed reason','reference',gen_random_uuid(),'kind','','category','','occurred_at',clock_timestamp(),'nurse_ids','[]'::jsonb,'amount',0,'consent_status','pending','dose','','route','','outcome','','discharge_medicines','','follow_up','')||extra from ver;
$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000074',true);
select public.inpatient_command(pg_temp.ip_cmd('bed','20000000-0000-4000-8000-000000000071','{"ward":"SYNTH","room":"Test","label":"A","active":true}'));
select public.inpatient_command(pg_temp.ip_cmd('bed','20000000-0000-4000-8000-000000000072','{"ward":"SYNTH","room":"Test","label":"B","active":true}'));
select public.pharmacy_command('{"action":"catalogue","id":"30000000-0000-4000-8000-000000000071","request_id":"90000000-0000-4000-8000-000000000071","version":0,"reference":"","reason":"","medicine":{"code":"SYNTH-IP","name":"Synthetic medicine","strength":"Test strength","form":"Test form","unit":"unit","active":true}}');
select public.laboratory_command('{"action":"catalogue","id":"70000000-0000-4000-8000-000000000071","request_id":"90000000-0000-4000-8000-000000000072","version":0,"body":"","reason":"","sample_reference":"","test":{"code":"SYNTH-IP","name":"Synthetic IP test","specimen":"Test sample","instructions":"Synthetic","units":"unit","reference_range":"Pending approval","active":true}}');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000076',true);
select set_config('ip.admit',pg_temp.ip_cmd('admit',gen_random_uuid(),jsonb_build_object('patient_id',current_setting('ip.patient'),'doctor_id','10000000-0000-4000-8000-000000000071','bed_id','20000000-0000-4000-8000-000000000071','nurse_ids',jsonb_build_array('00000000-0000-4000-8000-000000000072'),'payer','Synthetic self pay'))::text,true);
select set_config('ip.id',public.inpatient_command(current_setting('ip.admit')::jsonb)->>'id',true);
select public.inpatient_command(current_setting('ip.admit')::jsonb);
select pg_temp.expect_error($q$select public.inpatient_command(current_setting('ip.admit')::jsonb||jsonb_build_object('request_id',gen_random_uuid(),'patient_id',current_setting('ip.other')))$q$,'P0001');
select public.inpatient_command(pg_temp.ip_cmd('transfer',current_setting('ip.id')::uuid,'{"bed_id":"20000000-0000-4000-8000-000000000072"}'));
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,'{"kind":"progress"}'))$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000078',true);
do $$ begin if jsonb_array_length(public.inpatient_read()->'episodes')<>0 then raise exception 'Unassigned nurse exposure';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071',true);
select set_config('ip.order',public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,jsonb_build_object('kind','medication_order','medicine_id','30000000-0000-4000-8000-000000000071','dose','Synthetic dose with units','route','Test route','due_at',clock_timestamp())))->>'id',true);
select set_config('ip.rx',public.pharmacy_command(jsonb_build_object('action','sign','id',current_setting('ip.id'),'version',0,'request_id',gen_random_uuid(),'confirmed',true,'reference','','reason','','lines','[{"id":"60000000-0000-4000-8000-000000000071","medicine":{"id":"30000000-0000-4000-8000-000000000071"},"alternatives":[],"quantity":2,"dose":"Test dose","route":"Test route","frequency":"Test schedule","duration":"Test duration","instructions":"Synthetic only"}]'::jsonb))->>'id',true);
select set_config('ip.lab',public.laboratory_command(jsonb_build_object('action','order','id',current_setting('ip.id'),'version',0,'request_id',gen_random_uuid(),'body','70000000-0000-4000-8000-000000000071','reason','','sample_reference',''))->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000072',true);
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('clearance',current_setting('ip.id')::uuid,'{"category":"nursing"}'))$q$,'P0001');
select public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,'{"kind":"observation","observations":{"pulse":"Synthetic training value with units"}}'));
select set_config('ip.mar.req',pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,jsonb_build_object('kind','administration','related_id',current_setting('ip.order'),'outcome','given'))::text,true);
select set_config('ip.mar',public.inpatient_command(current_setting('ip.mar.req')::jsonb)->>'id',true);
select public.inpatient_command(current_setting('ip.mar.req')::jsonb);
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,jsonb_build_object('kind','administration','related_id',current_setting('ip.order'),'outcome','given')))$q$,'P0001');
select public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,jsonb_build_object('kind','administration','related_id',current_setting('ip.order'),'corrects_id',current_setting('ip.mar'),'outcome','omitted')));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000073',true);
select public.pharmacy_command(jsonb_build_object('action','stock','id','50000000-0000-4000-8000-000000000071','request_id',gen_random_uuid(),'version',0,'confirmed',true,'reason','Synthetic stock receipt','reference','SYNTH-IP-STOCK','medicine_id','30000000-0000-4000-8000-000000000071','lot','SYNTH-IP','expires_on','2099-01-01','quantity',3));
select public.pharmacy_command(jsonb_build_object('action','dispense','id',current_setting('ip.rx'),'request_id',gen_random_uuid(),'version',0,'confirmed',true,'reason','','reference','SYNTH-IP-ISSUE','line_id','60000000-0000-4000-8000-000000000071','batch_id','50000000-0000-4000-8000-000000000071','quantity',2));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000077',true);
select public.laboratory_command(jsonb_build_object('action','collect','id',current_setting('ip.lab'),'request_id',gen_random_uuid(),'version',1,'confirmed',true,'body','','reason','','sample_reference','SYNTH-IP-SAMPLE'));
select public.laboratory_command(jsonb_build_object('action','receive','id',current_setting('ip.lab'),'request_id',gen_random_uuid(),'version',2,'body','','reason','','sample_reference',''));
select public.laboratory_command(jsonb_build_object('action','process','id',current_setting('ip.lab'),'request_id',gen_random_uuid(),'version',3,'body','','reason','','sample_reference',''));
select public.laboratory_command(jsonb_build_object('action','complete','id',current_setting('ip.lab'),'request_id',gen_random_uuid(),'version',4,'body','UNVERIFIED-IP-SENTINEL','reason','','sample_reference',''));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071',true);
do $$ begin if public.laboratory_read()::text like '%UNVERIFIED-IP-SENTINEL%' then raise exception 'Unverified IP result exposure';end if;end $$;
select set_config('ip.task',public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,'{"kind":"care_task","category":"diet","body":"Synthetic future diet task"}'))->>'id',true);
select public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,jsonb_build_object('kind','order_stop','related_id',current_setting('ip.task'),'body','Synthetic task stopped after review')));
select set_config('ip.summary',public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,'{"kind":"discharge_summary","body":"Synthetic diagnosis and hospital course","discharge_medicines":"Synthetic discharge instructions","follow_up":"Synthetic follow-up"}'))->>'id',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000072',true);
select public.inpatient_command(pg_temp.ip_cmd('clearance',current_setting('ip.id')::uuid,'{"category":"nursing"}'));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000073',true);
select public.inpatient_command(pg_temp.ip_cmd('clearance',current_setting('ip.id')::uuid,'{"category":"pharmacy"}'));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000075',true);
select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"charge","category":"room","amount":10000}'));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071',true);
select public.inpatient_command(pg_temp.ip_cmd('discharge',current_setting('ip.id')::uuid));
do $$ begin if public.inpatient_read()->'episodes'->0->>'status'<>'discharged' then raise exception 'Clinical discharge blocked by unpaid bill';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000075',true);
select set_config('ip.deposit',public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"deposit","category":"cash","amount":12000}'))->>'id',true);
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"final_bill"}'))$q$,'P0001');
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"concession","amount":1}'))$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000074',true);
select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,jsonb_build_object('kind','refund','category','cash','amount',2000,'related_id',current_setting('ip.deposit'))));
select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"charge","category":"service","amount":1000}'));
select set_config('ip.concession',public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"concession","amount":1000}'))->>'id',true);
select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,jsonb_build_object('kind','concession_reversal','amount',1000,'related_id',current_setting('ip.concession'))));
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,jsonb_build_object('kind','concession_reversal','amount',1000,'related_id',current_setting('ip.concession'))))$q$,'P0001');
select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"final_bill"}'));
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('clearance',current_setting('ip.id')::uuid,'{"category":"billing"}'))$q$,'P0001');
select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"payer_status","category":"credit_authorized"}'));
select public.inpatient_command(pg_temp.ip_cmd('clearance',current_setting('ip.id')::uuid,'{"category":"billing"}'));
select public.inpatient_command(pg_temp.ip_cmd('close',current_setting('ip.id')::uuid));
do $$ begin if jsonb_array_length(public.inpatient_read()->'care')<>0 then raise exception 'Admin clinical care exposure';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071',true);
select public.inpatient_command(pg_temp.ip_cmd('care',current_setting('ip.id')::uuid,jsonb_build_object('kind','discharge_summary','corrects_id',current_setting('ip.summary'),'body','Synthetic corrected signed summary','discharge_medicines','Corrected instructions','follow_up','Corrected follow-up')));
select pg_temp.expect_error('select * from public.inpatient_care','42501');
select pg_temp.expect_error('select * from public.inpatient_care_sequence_seq','42501');
select pg_temp.expect_error('select nextval(''public.inpatient_money_sequence_seq'')','42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000075',true);
select pg_temp.expect_error($q$select public.inpatient_command(pg_temp.ip_cmd('reopen_account',current_setting('ip.id')::uuid))$q$,'42501');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000074',true);
select public.inpatient_command(pg_temp.ip_cmd('reopen_account',current_setting('ip.id')::uuid));
select public.inpatient_command(pg_temp.ip_cmd('money',current_setting('ip.id')::uuid,'{"kind":"final_bill"}'));
select public.inpatient_command(pg_temp.ip_cmd('clearance',current_setting('ip.id')::uuid,'{"category":"billing"}'));
select public.inpatient_command(pg_temp.ip_cmd('close',current_setting('ip.id')::uuid));
reset role;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(*) from public.inpatient_episodes where status='closed' and bed_id is null)<>1 then raise exception 'Episode closure failed';end if;
 if (select count(*) from public.inpatient_care where data->>'kind'='administration')<>2 then raise exception 'MAR replay/correction failed';end if;
 if not exists(select 1 from public.inpatient_care where data->>'kind'='administration' and data->>'medicine_name'='Synthetic medicine' and data->>'dose'='Synthetic dose with units') then raise exception 'Medication snapshot missing';end if;
 if (select count(*) from public.prescriptions where episode_id is not null)<>1 or (select count(*) from public.lab_orders where episode_id is not null)<>1 then raise exception 'Shared IP orders failed';end if;
 if (select quantity from public.medicine_batches where lot='SYNTH-IP')<>1 then raise exception 'IP dispensing balance failed';end if;
 if not exists(select 1 from public.inpatient_episodes e,jsonb_array_elements(e.data->'events') x where x->>'action'='transfer' and x->>'from_bed_id'='20000000-0000-4000-8000-000000000071' and x->>'to_bed_id'='20000000-0000-4000-8000-000000000072' and x->>'from_location'='SYNTH / Test / A' and x->>'to_location'='SYNTH / Test / B') then raise exception 'Transfer history missing';end if;
 begin update public.inpatient_care set data='{}';raise exception using errcode='XX000',message='Mutable care record';exception when sqlstate 'P0001' then null;end;
 begin update public.inpatient_money set data='{}';raise exception using errcode='XX000',message='Mutable account ledger';exception when sqlstate 'P0001' then null;end;
end $$;
rollback;
