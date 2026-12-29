alter table public.profiles add column can_verify_lab boolean not null default false;
-- Provision role/verifier permission through an authorized account-management process,
-- not signup metadata or self-service profile updates.
create table public.lab_catalogue(id uuid primary key, data jsonb not null, version integer not null check(version>0));
create unique index lab_code_unique on public.lab_catalogue((data->>'code'));
create table public.lab_orders(id uuid primary key,visit_id uuid not null references public.visits(id),data jsonb not null,version integer not null check(version>0));
create unique index lab_sample_unique on public.lab_orders((data->>'sample_reference')) where coalesce(data->>'sample_reference','')<>'';
create table public.lab_result_versions(id uuid primary key,order_id uuid not null references public.lab_orders(id),data jsonb not null,created_at timestamptz not null default now());
create table private.lab_requests(id uuid primary key,actor_id uuid not null,payload jsonb not null,result jsonb not null);
alter table public.lab_catalogue enable row level security;
alter table public.lab_orders enable row level security;
alter table public.lab_result_versions enable row level security;
revoke all on public.lab_catalogue,public.lab_orders,public.lab_result_versions from anon,authenticated;
create trigger lab_results_immutable before update or delete on public.lab_result_versions for each row execute function private.billing_immutable();
create trigger lab_catalogue_audit after insert or update or delete on public.lab_catalogue for each row execute function private.record_change();
create trigger lab_order_audit after insert or update or delete on public.lab_orders for each row execute function private.record_change();
create trigger lab_result_audit after insert on public.lab_result_versions for each row execute function private.record_change();

create function private.lab_visit_allowed(p_visit uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.visits v join public.doctors d on d.id=v.doctor_id where v.id=p_visit and v.status<>'cancelled' and d.is_active and d.profile_id=(select auth.uid()));
$$;
revoke all on function private.lab_visit_allowed(uuid) from public,anon,authenticated;

create function public.laboratory_read() returns jsonb language plpgsql security definer set search_path='' as $$
declare role text=private.actor_role()::text; orders jsonb; catalogue jsonb; visits jsonb; actor public.profiles;
begin
 if role is null or role not in ('doctor','lab_technician','hospital_admin','super_admin') then raise insufficient_privilege; end if;
 select * into actor from public.profiles where id=(select auth.uid());
 select coalesce(jsonb_agg(data||jsonb_build_object('version',version) order by data->>'code'),'[]'::jsonb) into catalogue from public.lab_catalogue;
 select coalesce(jsonb_agg(o.data||jsonb_build_object('version',o.version,'result_draft',case when role='doctor' then '' else o.data->>'result_draft' end,'critical',case when role='doctor' then coalesce((r.results->-1->>'critical')::boolean,false) else (o.data->>'critical')::boolean end,'results',r.results) order by o.data->>'created_at'),'[]'::jsonb) into orders
 from public.lab_orders o cross join lateral (select coalesce(jsonb_agg(rv.data order by rv.created_at,rv.id),'[]'::jsonb) results from public.lab_result_versions rv where rv.order_id=o.id) r
 where role='lab_technician' or (role='doctor' and private.lab_visit_allowed(o.visit_id));
 select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'patient_name',p.full_name,'patient_code',p.patient_code)),'[]'::jsonb) into visits from public.visits v join public.patients p on p.id=v.patient_id where role='doctor' and private.lab_visit_allowed(v.id);
 insert into public.audit_logs(actor_id,actor_name,actor_role,action,entity_type,entity_ref) values(actor.id,actor.full_name,actor.role,'READ','laboratory','worklist');
 return jsonb_build_object('catalogue',catalogue,'orders',orders,'visits',visits,'can_verify',role='lab_technician' and actor.can_verify_lab);
end $$;

create function public.laboratory_command(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare req uuid=(p_input->>'request_id')::uuid; id uuid=(p_input->>'id')::uuid; action text=p_input->>'action'; ver integer=(p_input->>'version')::integer;
 role text=private.actor_role()::text; actor public.profiles; prior private.lab_requests; cat public.lab_catalogue; ord public.lab_orders; v public.visits; pt public.patients;
 t jsonb=p_input->'test'; b text=trim(p_input->>'body'); reason text=trim(p_input->>'reason'); sample text=trim(p_input->>'sample_reference'); state text; next_state text; data jsonb; result jsonb; stamp timestamptz=clock_timestamp(); rid uuid; r jsonb;
begin
 if role is null or role not in ('doctor','lab_technician','hospital_admin','super_admin') then raise insufficient_privilege; end if;
 if req is null or id is null or action is null or action not in ('catalogue','order','collect','receive','process','complete','verify','amend','cancel','acknowledge') or ver is null or ver<0
 or b is null or reason is null or sample is null or length(b)>6000 or length(reason)>300 or length(sample)>300 then raise invalid_parameter_value; end if;
 if action in ('collect','verify','amend') and coalesce((p_input->>'confirmed')::boolean,false)=false then raise invalid_parameter_value; end if;
 if action in ('amend','cancel') and length(reason)<5 then raise invalid_parameter_value; end if;
 if action in ('complete','amend') and length(b)=0 then raise invalid_parameter_value; end if;
 select * into actor from public.profiles where id=(select auth.uid());
 perform pg_advisory_xact_lock(hashtextextended(req::text,0));
 select * into prior from private.lab_requests where private.lab_requests.id=req;
 if found then if prior.actor_id<>actor.id or prior.payload<>p_input then raise exception 'Request already used'; end if;return prior.result;end if;
 if action='catalogue' then
  if role not in ('super_admin','hospital_admin') then raise insufficient_privilege; end if;
  if t is null or jsonb_typeof(t)<>'object' or exists(select 1 from unnest(array['code','name','specimen','instructions','units','reference_range']) k where jsonb_typeof(t->k) is distinct from 'string' or length(t->>k)>300)
   or length(trim(t->>'code'))=0 or length(trim(t->>'name'))=0 or length(trim(t->>'specimen'))=0 or jsonb_typeof(t->'active') is distinct from 'boolean' then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(id::text,1));
  select * into cat from public.lab_catalogue c where c.id=id for update;
  if coalesce(cat.version,0)<>ver then raise exception 'Catalogue changed';end if;
  t=jsonb_build_object('id',id,'code',upper(trim(t->>'code')),'name',trim(t->>'name'),'specimen',trim(t->>'specimen'),'instructions',trim(t->>'instructions'),'units',trim(t->>'units'),'reference_range',trim(t->>'reference_range'),'active',(t->>'active')::boolean,'version',ver+1);
  insert into public.lab_catalogue values(id,t,ver+1) on conflict on constraint lab_catalogue_pkey do update set data=excluded.data,version=excluded.version;
 elsif action='order' then
  if role<>'doctor' or not private.lab_visit_allowed(id) then raise insufficient_privilege;end if;
  select * into v from public.visits where public.visits.id=id for update;
  if not private.lab_visit_allowed(id) then raise insufficient_privilege;end if;
  select * into cat from public.lab_catalogue c where c.id=b::uuid and (c.data->>'active')::boolean for share;
  if cat.id is null then raise invalid_parameter_value;end if;
  select * into pt from public.patients where public.patients.id=v.patient_id;
  id=gen_random_uuid();
  data=jsonb_build_object('id',id,'visit_id',v.id,'patient_id',pt.id,'patient_name',pt.full_name,'patient_code',pt.patient_code,'doctor_id',v.doctor_id,'doctor_name',actor.full_name,'test',cat.data,'priority',case when p_input->>'priority'='urgent' then 'urgent' else 'routine' end,'stage','requested','version',1,'specimen_id',null,'sample_reference','','result_draft','','critical',false,'acknowledged_at',null,'created_at',stamp,'events','[]'::jsonb);
  insert into public.lab_orders values(id,v.id,data,1);
 else
  select * into ord from public.lab_orders o where o.id=id for update;
  if ord.id is null or not(role='lab_technician' or (role='doctor' and private.lab_visit_allowed(ord.visit_id))) then raise insufficient_privilege;end if;
  if ord.version<>ver then raise exception 'Order changed';end if;
  data=ord.data; state=data->>'stage';next_state=state;
  if action='acknowledge' then
   select rv.data into r from public.lab_result_versions rv where rv.order_id=id order by rv.created_at desc,rv.id desc limit 1;
   if role<>'doctor' or state<>'verified' or coalesce((r->>'critical')::boolean,false)=false or data->>'acknowledged_at' is not null then raise insufficient_privilege;end if;
   data=data||jsonb_build_object('acknowledged_at',stamp);
  else
   if role<>'lab_technician' then raise insufficient_privilege;end if;
   if action in ('verify','amend') and not actor.can_verify_lab then raise insufficient_privilege;end if;
   if action='cancel' then if state in ('verified','cancelled') then raise exception 'Cannot cancel';end if;next_state='cancelled';
   elsif action='amend' then if state<>'verified' then raise exception 'Result not verified';end if;
   else
    next_state=case when action='collect' and state='requested' then 'sample_collected' when action='receive' and state='sample_collected' then 'received' when action='process' and state='received' then 'processing' when action='complete' and state='processing' then 'completed' when action='verify' and state='completed' then 'verified' else null end;
    if next_state is null then raise exception 'Invalid stage transition';end if;
   end if;
   if action='collect' then if length(sample)<3 then raise invalid_parameter_value;end if;data=data||jsonb_build_object('specimen_id',gen_random_uuid(),'sample_reference',sample);end if;
   if action='complete' then data=data||jsonb_build_object('result_draft',b,'critical',coalesce((p_input->>'critical')::boolean,false));end if;
   if action in ('verify','amend') then
    rid=gen_random_uuid();r=jsonb_build_object('id',rid,'body',case when action='verify' then data->>'result_draft' else b end,'critical',case when action='verify' then (data->>'critical')::boolean else coalesce((p_input->>'critical')::boolean,false) end,'reason',case when action='verify' then 'Initial verified result' else reason end,'author_id',actor.id,'author_name',actor.full_name,'created_at',stamp);
    if length(coalesce(r->>'body',''))=0 then raise invalid_parameter_value;end if;
    insert into public.lab_result_versions values(rid,id,r,stamp);data=data||jsonb_build_object('acknowledged_at',null);
   end if;
  end if;
  data=data||jsonb_build_object('stage',next_state,'version',ver+1,'events',(data->'events')||jsonb_build_array(jsonb_build_object('action',action,'actor_id',actor.id,'actor_name',actor.full_name,'reason',reason,'created_at',stamp)));
  update public.lab_orders o set data=laboratory_command.data,version=ver+1 where o.id=laboratory_command.id;
 end if;
 result=jsonb_build_object('id',id);insert into private.lab_requests values(req,actor.id,p_input,result);return result;
end $$;
revoke all on function public.laboratory_read(),public.laboratory_command(jsonb) from public,anon;
grant execute on function public.laboratory_read(),public.laboratory_command(jsonb) to authenticated;
