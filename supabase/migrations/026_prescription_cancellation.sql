-- Cancellations are new signed versions. Earlier prescriptions/issues stay immutable.
create function public.pharmacy_cancel(p_input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_req uuid=(p_input->>'request_id')::uuid;v_id uuid=(p_input->>'id')::uuid;v_actor public.profiles;v_old public.prescriptions;v_visit public.visits;v_episode public.inpatient_episodes;v_prior private.pharmacy_requests;v_data jsonb;v_result jsonb;v_reason text=trim(p_input->>'reason');v_stamp timestamptz=clock_timestamp();
begin
 if private.actor_role()::text is distinct from 'doctor' then raise insufficient_privilege;end if;
 if v_req is null or v_id is null or p_input->>'action' is distinct from 'cancel' or coalesce((p_input->>'confirmed')::boolean,false)=false or v_reason is null or length(v_reason) not between 5 and 300 then raise invalid_parameter_value;end if;
 select p.* into v_actor from public.profiles p where p.id=auth.uid();
 perform pg_advisory_xact_lock(hashtextextended(v_req::text,0));select r.* into v_prior from private.pharmacy_requests r where r.id=v_req;
 if found then if v_prior.actor_id<>v_actor.id or v_prior.payload<>p_input then raise exception 'Request already used';end if;return v_prior.result;end if;
 select p.* into v_old from public.prescriptions p where p.id=v_id;
 if v_old.id is null or not private.pharmacy_encounter_allowed(coalesce(v_old.visit_id,v_old.episode_id)) then raise insufficient_privilege;end if;
 if v_old.episode_id is null then select v.* into v_visit from public.visits v where v.id=v_old.visit_id for update;else select e.* into v_episode from public.inpatient_episodes e where e.id=v_old.episode_id for update;end if;
 if not private.pharmacy_encounter_allowed(coalesce(v_old.visit_id,v_old.episode_id)) then raise insufficient_privilege;end if;
 if coalesce((v_old.data->>'voided')::boolean,false) or exists(select 1 from public.prescriptions p where p.data->>'replaces_id'=v_old.id::text) then raise exception 'Current prescription required';end if;
 v_id=gen_random_uuid();v_data=v_old.data||jsonb_build_object('id',v_id,'doctor_id',coalesce(v_visit.doctor_id,v_episode.doctor_id),'doctor_name',v_actor.full_name,'lines','[]'::jsonb,'voided',true,'signed_at',v_stamp,'reason',v_reason,'replaces_id',v_old.id);
 insert into public.prescriptions(id,visit_id,root_id,data,episode_id) values(v_id,v_old.visit_id,v_old.root_id,v_data,v_old.episode_id);
 if v_episode.id is not null then update public.inpatient_episodes e set version=e.version+1,data=e.data||jsonb_build_object('version',e.version+1,'clearances',case when e.status='closed' then e.data->'clearances' else (e.data->'clearances')-'nursing'-'pharmacy' end) where e.id=v_episode.id;end if;
 v_result=jsonb_build_object('id',v_id);insert into private.pharmacy_requests values(v_req,v_actor.id,p_input,v_result);return v_result;
end $$;
revoke all on function public.pharmacy_cancel(jsonb) from public,anon,service_role;
grant execute on function public.pharmacy_cancel(jsonb) to authenticated;
