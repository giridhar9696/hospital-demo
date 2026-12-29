create table private.gateway_orders (
 id uuid primary key default gen_random_uuid(), charge_id uuid not null references public.visit_charges(id),
 provider_order_id text unique, amount_paise bigint not null check(amount_paise>0), currency text not null default 'INR' check(currency='INR'),
 status text not null default 'creating' check(status in ('creating','pending','failed','received')), created_at timestamptz not null default now()
);
create unique index gateway_one_open_order on private.gateway_orders(charge_id) where status in ('creating','pending','failed');
create table private.gateway_events(id text primary key, payload jsonb not null, result jsonb not null, created_at timestamptz not null default now());

-- Only the owner or a receptionist may initiate. Amount is never supplied by the browser.
create function public.billing_reserve_order(p_appointment_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.appointments; ch public.visit_charges; o private.gateway_orders;
begin
 select * into a from public.appointments where id=p_appointment_id;
 if a.id is null or not (coalesce(private.actor_role() in ('hospital_admin','super_admin','receptionist'),false) or exists(select 1 from public.patients p where p.id=a.patient_id and p.profile_id=(select auth.uid()))) then raise insufficient_privilege; end if;
 select * into ch from public.visit_charges where appointment_id=a.id for update;
 select * into a from public.appointments where id=p_appointment_id for update;
 if a.status='cancelled' or ch.amount_paise<=0 or exists(select 1 from public.collections c where c.charge_id=ch.id and c.status='received')
 or exists(select 1 from public.payments p where p.reference_id=a.id and p.status='paid') then raise exception 'Charge cannot accept another online order'; end if;
 select * into o from private.gateway_orders where charge_id=ch.id and status in ('creating','pending','failed');
 if found then return to_jsonb(o)||jsonb_build_object('create',false); end if;
 insert into private.gateway_orders(charge_id,amount_paise) values(ch.id,ch.amount_paise) returning * into o;
 return to_jsonb(o)||jsonb_build_object('create',true);
end $$;
create function public.billing_bind_order(p_reservation uuid,p_order text,p_amount bigint,p_currency text) returns jsonb language plpgsql security definer set search_path='' as $$
declare o private.gateway_orders;
begin
 select * into o from private.gateway_orders where id=p_reservation for update;
 if o.id is null or o.amount_paise<>p_amount or o.currency<>p_currency or length(coalesce(p_order,''))<5 or (o.provider_order_id is not null and o.provider_order_id<>p_order) then raise invalid_parameter_value; end if;
 update private.gateway_orders set provider_order_id=p_order,status=case when status='creating' then 'pending' else status end where id=o.id returning * into o;
 return to_jsonb(o);
end $$;

-- Backend calls only after signature validation / authenticated provider fetch.
create function public.billing_gateway_event(p_event_id text,p_entity jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o private.gateway_orders; old private.gateway_events; c public.collections; ch public.visit_charges; result jsonb;
 payment text=p_entity->>'id'; state text=p_entity->>'status'; amount bigint=(p_entity->>'amount')::bigint;
begin
 if length(coalesce(p_event_id,''))<5 or length(p_event_id)>200 or length(coalesce(payment,''))<5 or state is null or state not in ('captured','failed','authorized','created') then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event_id,0));
 select * into old from private.gateway_events where id=p_event_id;
 if found then if old.payload<>p_entity then raise exception 'Event ID reused'; end if; return old.result; end if;
 select * into o from private.gateway_orders where provider_order_id=p_entity->>'order_id' for update;
 if o.id is null or amount is null or amount<>o.amount_paise or p_entity->>'currency' is distinct from o.currency then raise invalid_parameter_value using message='Unbound order or amount/currency mismatch'; end if;
 select * into ch from public.visit_charges where id=o.charge_id for update;
 select * into c from public.collections where provider_payment_id=payment;
 if c.id is not null and (c.charge_id<>ch.id or c.amount_paise<>amount) then raise exception 'Payment ID reused'; end if;
 if state='captured' then
  if c.id is null then
   insert into public.collections(charge_id,amount_paise,method,status,idempotency_key,provider_payment_id,reference)
   values(ch.id,amount,'razorpay','received',gen_random_uuid(),payment,payment) returning * into c;
  end if;
  update private.gateway_orders set status='received' where id=o.id;
  -- Payment status only; never resurrect cancelled visits or appointments.
  update public.appointments set payment_status='paid' where id=ch.appointment_id;
  update public.payments set status='paid',razorpay_order_id=o.provider_order_id,razorpay_payment_id=payment,paid_at=coalesce(paid_at,now()) where reference_id=ch.appointment_id and reference_type='appointment';
 elsif o.status<>'received' then
  update private.gateway_orders set status=case when state='failed' then 'failed' else 'pending' end where id=o.id;
 end if;
 result=jsonb_build_object('received',true,'status',case when c.id is not null then 'received' when state='failed' then 'failed' else 'pending' end,'collection_id',c.id);
 insert into private.gateway_events(id,payload,result) values(p_event_id,p_entity,result);
 return result;
end $$;
create function public.billing_gateway_status() returns jsonb language plpgsql security definer set search_path='' as $$
begin perform private.require_reception(); return (select coalesce(jsonb_agg(jsonb_build_object('appointment_reference',a.reference,'order_id',o.provider_order_id,'reservation_id',o.id,'amount_paise',o.amount_paise,'status',o.status,'created_at',o.created_at)),'[]'::jsonb) from private.gateway_orders o join public.visit_charges ch on ch.id=o.charge_id join public.appointments a on a.id=ch.appointment_id); end $$;
revoke all on function public.billing_reserve_order(uuid),public.billing_gateway_status() from public,anon;
grant execute on function public.billing_reserve_order(uuid),public.billing_gateway_status() to authenticated;
revoke all on function public.billing_bind_order(uuid,text,bigint,text),public.billing_gateway_event(text,jsonb) from public,anon,authenticated;
grant execute on function public.billing_bind_order(uuid,text,bigint,text),public.billing_gateway_event(text,jsonb) to service_role;
