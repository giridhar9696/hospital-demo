-- Run twice concurrently after phase4_concurrency_setup.sql. One success, one stale rejection.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000071',true);
select (public.queue_action((select id from public.visits where doctor_id='10000000-0000-4000-8000-000000000071' order by queue_at limit 1),2,'start')).status as started;
select pg_sleep(0.5);
commit;
