-- Project the ledger into existing appointment/payment status displays.
-- This projection never changes appointment clinical status.
create function private.billing_project_status() returns trigger language plpgsql security definer set search_path='' as $$
declare charge uuid; appointment uuid; due bigint; net bigint;
begin
 if tg_table_name='collections' then charge=new.charge_id;
 else select c.charge_id into charge from public.collections c where c.id=new.collection_id; end if;
 select ch.appointment_id,ch.amount_paise into appointment,due from public.visit_charges ch where ch.id=charge;
 select coalesce(sum(c.amount_paise),0)-(select coalesce(sum(r.amount_paise),0) from public.collection_refunds r join public.collections c on c.id=r.collection_id where c.charge_id=charge)
 into net from public.collections c where c.charge_id=charge and c.status='received';
 update public.appointments set payment_status=case when net>=due then 'paid'::public.payment_status else 'pending'::public.payment_status end where id=appointment;
 update public.payments set status=case when net>=due then 'paid'::public.payment_status else 'pending'::public.payment_status end,
 paid_at=case when net>=due then coalesce(paid_at,now()) else paid_at end where reference_id=appointment and reference_type='appointment';
 return new;
end $$;
create trigger collection_status after insert on public.collections for each row execute function private.billing_project_status();
create trigger refund_status_projection after insert on public.collection_refunds for each row execute function private.billing_project_status();
revoke all on function private.billing_project_status() from public,anon,authenticated;

-- Verified counter receipts also explain a projected 'paid' status. Legacy rows
-- without any receipt remain blocked until their provider evidence is reconciled.
-- Replace guards to recognise all immutable received collections.
create or replace function public.billing_read() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform private.require_reception();
 select coalesce(jsonb_agg(jsonb_build_object('id',ch.id,'appointment_id',a.id,'visit_id',ch.visit_id,'appointment_reference',a.reference,
 'patient_name',a.patient_name,'patient_code',pt.patient_code,'doctor_name',d.full_name,'appointment_date',a.appointment_date,
 'amount_paise',ch.amount_paise,'cancelled',a.status='cancelled',
 'legacy_unverified',exists(select 1 from public.payments pay where pay.reference_id=a.id and pay.reference_type='appointment' and pay.status='paid')
 and not exists(select 1 from public.collections c where c.charge_id=ch.id and c.status='received'),
 'collections',coalesce((select jsonb_agg(c.receipt order by c.created_at) from public.collections c where c.charge_id=ch.id and c.status='received'),'[]'::jsonb),
 'refunds',coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('actor_name',p.full_name,'request_id',req.id)) from public.collection_refunds r join public.collections c on c.id=r.collection_id left join public.profiles p on p.id=r.actor_id left join private.billing_requests req on req.result->>'id'=r.id::text where c.charge_id=ch.id),'[]'::jsonb),
 'deferrals',coalesce((select jsonb_agg(to_jsonb(d)||jsonb_build_object('actor_name',p.full_name)) from public.billing_deferrals d join public.profiles p on p.id=d.actor_id where d.charge_id=ch.id),'[]'::jsonb)
 ) order by a.appointment_date desc,a.created_at desc),'[]'::jsonb) into result
 from public.visit_charges ch join public.appointments a on a.id=ch.appointment_id join public.patients pt on pt.id=a.patient_id join public.doctors d on d.id=a.doctor_id;
 return result;
end $$;

create or replace function public.billing_command(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare req uuid=(p_input->>'request_id')::uuid; charge uuid=(p_input->>'charge_id')::uuid; action text=p_input->>'action'; amount bigint=(p_input->>'amount_paise')::bigint;
 method text=p_input->>'method'; ref text=trim(p_input->>'reference'); reason text=trim(p_input->>'reason'); original uuid=nullif(p_input->>'collection_id','')::uuid;
 oldreq private.billing_requests; ch public.visit_charges; a public.appointments; col public.collections; total bigint; refunded bigint; result jsonb; entry uuid=gen_random_uuid();
begin
 perform private.require_reception();
 if action='refund' and private.actor_role() not in ('hospital_admin','super_admin') then raise insufficient_privilege; end if;
 if req is null or charge is null or action is null or action not in ('collect','refund','defer') then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended(req::text,0));
 select * into oldreq from private.billing_requests where id=req;
 if found then if oldreq.actor_id<>(select auth.uid()) or oldreq.payload<>p_input then raise exception 'Request already used for different details'; end if; return oldreq.result; end if;
 select * into ch from public.visit_charges where id=charge for update;
 if not found then raise invalid_parameter_value using message='Charge unavailable'; end if;
 select * into a from public.appointments where id=ch.appointment_id for update;
 if action<>'defer' and (amount is null or amount<=0 or amount>100000000 or coalesce((p_input->>'confirmed')::boolean,false)=false) then raise invalid_parameter_value using message='Confirm funds and amount'; end if;
 if length(coalesce(ref,''))>150 or length(coalesce(reason,''))>500 then raise invalid_parameter_value; end if;
 if action in ('refund','defer') and length(coalesce(reason,''))<5 then raise invalid_parameter_value using message='Reason required'; end if;
 if action='collect' then
  if method is null or method not in ('cash','upi') or (method='upi' and length(coalesce(ref,''))<5) then raise invalid_parameter_value; end if;
  if exists(select 1 from public.payments p where p.reference_id=a.id and p.reference_type='appointment' and p.status='paid') and not exists(select 1 from public.collections c where c.charge_id=charge and c.status='received') then raise exception 'Previous online payment requires verification'; end if;
  select coalesce(sum(c.amount_paise),0) into total from public.collections c where c.charge_id=charge and c.status='received';
  select coalesce(sum(r.amount_paise),0) into refunded from public.collection_refunds r join public.collections c on c.id=r.collection_id where c.charge_id=charge;
  if a.status='cancelled' or amount>ch.amount_paise-total+refunded then raise exception 'Amount exceeds outstanding balance'; end if;
  insert into public.collections(id,charge_id,amount_paise,method,status,idempotency_key,reference,actor_id) values(entry,charge,amount,method,'received',req,ref,(select auth.uid()));
 elsif action='refund' then
  if length(coalesce(ref,''))<5 then raise invalid_parameter_value; end if;
  select * into col from public.collections where id=original and charge_id=charge and status='received' for update;
  select coalesce(sum(r.amount_paise),0) into refunded from public.collection_refunds r where r.collection_id=original;
  if col.id is null or amount>col.amount_paise-refunded then raise exception 'Amount exceeds refundable balance'; end if;
  insert into public.collection_refunds(id,collection_id,amount_paise,external_reference,reason,actor_id) values(entry,original,amount,ref,reason,(select auth.uid()));
 else insert into public.billing_deferrals(id,charge_id,reason,actor_id) values(entry,charge,reason,(select auth.uid())); end if;
 result=jsonb_build_object('id',entry,'action',action);
 insert into private.billing_requests values(req,(select auth.uid()),p_input,result);
 return result;
end $$;

