create or replace function public.queue_action(p_visit_id uuid,p_version integer,p_action text,p_reason text default '',p_doctor_id uuid default null,
 p_date date default null,p_time time default null,p_confirmed boolean default false) returns public.visits
language plpgsql security definer set search_path='' as $$
declare v public.visits; prior public.visits; a public.appointments; target public.doctors; role public.user_role=private.actor_role();
 today date=(now() at time zone 'Asia/Kolkata')::date; next_time time; day date; target_id uuid; actor uuid=auth.uid();
begin
 if role is null or role not in ('super_admin','hospital_admin','receptionist','doctor') then raise insufficient_privilege; end if;
 if p_action not in ('arrive','skip','resume','move','reassign','urgent','routine','cancel','start') or p_action is null then raise invalid_parameter_value; end if;
 if role='doctor' and p_action<>'start' then raise insufficient_privilege; end if;
 if p_action='start' and role<>'doctor' then raise insufficient_privilege; end if;
 -- Lock order matches cancellation: appointment before visit. One queue writer at a time prevents lost ordering changes.
 perform pg_advisory_xact_lock(6042026);
 select a1.* into a from public.appointments a1 join public.visits v1 on v1.appointment_id=a1.id where v1.id=p_visit_id for update of a1;
 select * into v from public.visits where id=p_visit_id for update;
 if v.id is null then raise invalid_parameter_value; end if;
 if role='doctor' and not exists(select 1 from public.doctors where id=v.doctor_id and profile_id=actor and is_active) then raise insufficient_privilege; end if;
 if v.queue_version is distinct from p_version then raise exception 'Stale queue. Refresh before retrying'; end if;
 if v.status in ('cancelled','completed','in_consultation') then raise exception 'Visit is no longer editable'; end if;
 if a.id is not null and a.status not in ('pending','confirmed') then raise exception 'Booking is no longer active'; end if;
 if p_action in ('skip','move','reassign','urgent','routine','cancel') and length(trim(coalesce(p_reason,''))) not between 5 and 300 then raise invalid_parameter_value using message='Reason required'; end if;
 if not exists(select 1 from public.patients where id=v.patient_id and is_active) or not exists(select 1 from public.doctors where id=v.doctor_id and is_active) then raise exception 'Inactive patient or doctor'; end if;
 prior=v;
 if p_action='arrive' then
  if p_confirmed is distinct from true or v.arrived_at is not null or coalesce(v.queue_at::date,today)>today then raise invalid_parameter_value; end if;
  if v.queue_at is null or v.queue_at<(now() at time zone 'Asia/Kolkata') then
   select s.time::time into next_time from public.available_slots(v.doctor_id,today) s where s.available order by s.time limit 1;
   if next_time is null or a.id is null then raise exception 'No available slot for late arrival'; end if;
   update public.appointments set appointment_date=today,slot_time=next_time,
    status_history=status_history||jsonb_build_array(jsonb_build_object('action','late_arrival','previous_date',a.appointment_date,'previous_time',a.slot_time,'timestamp',now())) where id=a.id;
   v.queue_at=today+next_time;
  end if;
  v.arrived_at=now(); v.status='waiting'; v.queue_skipped=false;
 elsif p_action='skip' then v.queue_skipped=true;
 elsif p_action='resume' then v.queue_skipped=false;
 elsif p_action in ('urgent','routine') then v.urgent=(p_action='urgent');
 elsif p_action in ('move','reassign') then
  target_id=case when p_action='reassign' then p_doctor_id else v.doctor_id end;
  select * into target from public.doctors where id=target_id and is_active;
  day=coalesce(p_date,v.queue_at::date);
  if target.id is null or a.id is null or day is null or p_time is null then raise invalid_parameter_value; end if;
  if not exists(select 1 from public.available_slots(target.id,day) s where s.available and s.time=left(p_time::text,5)) then raise exception 'Slot is unavailable'; end if;
  update public.appointments set doctor_id=target.id,department_id=target.department_id,appointment_date=day,slot_time=p_time,
   status_history=status_history||jsonb_build_array(jsonb_build_object('action',p_action,'previous_doctor',a.doctor_id,'previous_date',a.appointment_date,'previous_time',a.slot_time,'reason',trim(p_reason),'timestamp',now())) where id=a.id;
  if day is distinct from v.queue_at::date then v.status='registered'; v.arrived_at=null; v.queue_skipped=false; end if;
  v.doctor_id=target.id; v.queue_at=day+p_time;
 elsif p_action='cancel' then
  if a.id is not null then perform public.cancel_appointment(a.id); end if;
  v.status='cancelled';
 elsif p_action='start' then
  if v.status<>'waiting' or v.arrived_at is null or v.queue_skipped or v.queue_at::date<>today then raise exception 'Patient is not eligible'; end if;
  if exists(select 1 from public.visits where doctor_id=v.doctor_id and status='in_consultation') then raise exception 'A consultation is already active'; end if;
  if exists(select 1 from public.visits other where other.doctor_id=v.doctor_id and other.status='waiting' and not other.queue_skipped
   and other.queue_at::date=today and (not v.urgent and other.urgent or other.urgent=v.urgent and (other.queue_at,other.created_at,other.id)<(v.queue_at,v.created_at,v.id))) then raise exception 'Another patient is ahead in the queue'; end if;
  v.status='in_consultation';
 end if;
 update public.visits set doctor_id=v.doctor_id,queue_at=v.queue_at,arrived_at=v.arrived_at,status=v.status,queue_skipped=v.queue_skipped,urgent=v.urgent where id=v.id returning * into v;
 insert into public.queue_events(visit_id,doctor_id,actor_id,action,reason,before_state,after_state)
 values(v.id,v.doctor_id,actor,p_action,trim(coalesce(p_reason,'')),to_jsonb(prior),to_jsonb(v));
 return v;
end $$;

