create or replace function public.billing_gateway_event(p_event_id text,p_entity jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
  -- Ledger insertion projects status; retries must preserve later refunds.
  update public.payments set razorpay_order_id=o.provider_order_id,razorpay_payment_id=payment,paid_at=coalesce(paid_at,now()) where reference_id=ch.appointment_id and reference_type='appointment';
 elsif o.status<>'received' then
  update private.gateway_orders set status=case when state='failed' then 'failed' else 'pending' end where id=o.id;
 end if;
 result=jsonb_build_object('received',true,'status',case when c.id is not null then 'received' when state='failed' then 'failed' else 'pending' end,'collection_id',c.id);
 insert into private.gateway_events(id,payload,result) values(p_event_id,p_entity,result);
 return result;
end $$;

