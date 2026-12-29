-- Paise ledger. Appointments can receive verified funds before a visit exists.
alter table public.visit_charges alter column visit_id drop not null;
alter table public.visit_charges add column appointment_id uuid unique references public.appointments(id) on delete restrict;
update public.visit_charges c set appointment_id=v.appointment_id from public.visits v where v.id=c.visit_id;
insert into public.visit_charges(appointment_id,visit_id,description,amount_paise)
select a.id,v.id,'OP consultation',a.consultation_fee*100 from public.appointments a left join public.visits v on v.appointment_id=a.id
where not exists(select 1 from public.visit_charges c where c.appointment_id=a.id);

create function private.billing_charge() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='appointments' then
  insert into public.visit_charges(appointment_id,description,amount_paise) values(new.id,'OP consultation',new.consultation_fee*100) on conflict(appointment_id) do nothing;
 else update public.visit_charges set visit_id=new.id where appointment_id=new.appointment_id and visit_id is null;
 end if; return new;
end $$;
create trigger appointment_charge after insert on public.appointments for each row execute function private.billing_charge();
create trigger visit_charge_link after insert on public.visits for each row execute function private.billing_charge();

alter table public.collections add column receipt jsonb;
alter table public.collection_refunds add column reason text;
create unique index counter_upi_reference on public.collections(reference) where method='upi' and status='received';
create unique index refund_external_reference on public.collection_refunds(external_reference);
create table public.billing_deferrals(id uuid primary key default gen_random_uuid(), charge_id uuid not null references public.visit_charges(id), reason text not null, actor_id uuid not null references public.profiles(id), created_at timestamptz not null default now());
create table private.billing_requests(id uuid primary key, actor_id uuid not null, payload jsonb not null, result jsonb not null);
alter table public.billing_deferrals enable row level security;
revoke all on public.billing_deferrals from anon,authenticated;
create function private.billing_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Financial entries are immutable; record a compensating entry'; end $$;
create trigger collections_immutable before update or delete on public.collections for each row execute function private.billing_immutable();
create trigger refunds_immutable before update or delete on public.collection_refunds for each row execute function private.billing_immutable();
create trigger deferrals_immutable before update or delete on public.billing_deferrals for each row execute function private.billing_immutable();
create trigger deferrals_audit after insert on public.billing_deferrals for each row execute function private.record_change();

create function private.billing_receipt(p_collection uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',c.id,'charge_id',c.charge_id,'amount_paise',c.amount_paise,'method',c.method,'reference',coalesce(c.reference,''),
 'actor_id',c.actor_id,'actor_name',coalesce(p.full_name,'Verified online payment'),'created_at',c.created_at,'request_id',c.idempotency_key,
 'receipt_number','NIV-'||upper(c.id::text),'patient_name',a.patient_name,'patient_code',pt.patient_code,'appointment_reference',a.reference,'doctor_name',d.full_name)
 from public.collections c join public.visit_charges ch on ch.id=c.charge_id join public.appointments a on a.id=ch.appointment_id
 join public.patients pt on pt.id=a.patient_id join public.doctors d on d.id=a.doctor_id left join public.profiles p on p.id=c.actor_id where c.id=p_collection;
$$;
-- Receipt snapshots are set on INSERT and never refreshed from mutable demographics.
create function private.billing_snapshot() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.appointments; pt public.patients; actor_name text; doctor_name text;
begin
 select ap.* into a from public.appointments ap join public.visit_charges ch on ch.appointment_id=ap.id where ch.id=new.charge_id;
 select * into pt from public.patients where id=a.patient_id;
 select full_name into doctor_name from public.doctors where id=a.doctor_id;
 select full_name into actor_name from public.profiles where id=new.actor_id;
 new.receipt=jsonb_build_object('id',new.id,'charge_id',new.charge_id,'amount_paise',new.amount_paise,'method',new.method,'reference',coalesce(new.reference,''),
 'actor_id',new.actor_id,'actor_name',coalesce(actor_name,'Verified online payment'),'created_at',new.created_at,'request_id',new.idempotency_key,
 'receipt_number','NIV-'||upper(new.id::text),'patient_name',a.patient_name,'patient_code',pt.patient_code,'appointment_reference',a.reference,'doctor_name',doctor_name);
 return new;
end $$;
create trigger collection_snapshot before insert on public.collections for each row execute function private.billing_snapshot();

create function public.billing_read() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform private.require_reception();
 select coalesce(jsonb_agg(jsonb_build_object('id',ch.id,'appointment_id',a.id,'visit_id',ch.visit_id,'appointment_reference',a.reference,
 'patient_name',a.patient_name,'patient_code',pt.patient_code,'doctor_name',d.full_name,'appointment_date',a.appointment_date,
 'amount_paise',ch.amount_paise,'cancelled',a.status='cancelled',
 'legacy_unverified',exists(select 1 from public.payments pay where pay.reference_id=a.id and pay.reference_type='appointment' and pay.status='paid')
 and not exists(select 1 from public.collections c where c.charge_id=ch.id and c.method='razorpay' and c.status='received'),
 'collections',coalesce((select jsonb_agg(c.receipt order by c.created_at) from public.collections c where c.charge_id=ch.id and c.status='received'),'[]'::jsonb),
 'refunds',coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object('actor_name',p.full_name,'request_id',req.id)) from public.collection_refunds r join public.collections c on c.id=r.collection_id left join public.profiles p on p.id=r.actor_id left join private.billing_requests req on req.result->>'id'=r.id::text where c.charge_id=ch.id),'[]'::jsonb),
 'deferrals',coalesce((select jsonb_agg(to_jsonb(d)||jsonb_build_object('actor_name',p.full_name)) from public.billing_deferrals d join public.profiles p on p.id=d.actor_id where d.charge_id=ch.id),'[]'::jsonb)
 ) order by a.appointment_date desc,a.created_at desc),'[]'::jsonb) into result
 from public.visit_charges ch join public.appointments a on a.id=ch.appointment_id join public.patients pt on pt.id=a.patient_id join public.doctors d on d.id=a.doctor_id;
 return result;
end $$;

create function public.billing_command(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
  if exists(select 1 from public.payments p where p.reference_id=a.id and p.reference_type='appointment' and p.status='paid') and not exists(select 1 from public.collections c where c.charge_id=charge and c.method='razorpay' and c.status='received') then raise exception 'Previous online payment requires verification'; end if;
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
revoke all on function public.billing_read(), public.billing_command(jsonb) from public,anon;
grant execute on function public.billing_read(), public.billing_command(jsonb) to authenticated;
revoke all on function private.billing_charge(),private.billing_snapshot(),private.billing_receipt(uuid),private.billing_immutable() from public,anon,authenticated;
