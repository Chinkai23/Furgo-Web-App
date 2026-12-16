-- WP05.1: allow explicit pet changes in the single Nutritionist conversation;
-- keep each request immutable and restrict provider history to that request's pet.
begin;

create or replace function public.furgo_ai_begin_context_request(p_user uuid,p_service text,p_pet uuid,p_client_request_id uuid,
 p_mode text,p_fingerprint text,p_parent uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c uuid; g bigint; v bigint; pricing bigint; r furgo_ai.requests%rowtype; inserted boolean; selected_pet uuid:=p_pet;
begin
 if p_user is null or p_service is null then raise exception 'Access denied' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,p_service,false);
 if furgo_ai.allowed(p_user,p_service) is not true or furgo_ai.consent_allowed(p_user,p_service) is not true
 then raise exception 'Consent and rollout required' using errcode='42501'; end if;
 if p_client_request_id is null or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
   or p_mode is null or p_mode not in ('instant','think') then raise exception 'Invalid request' using errcode='22023'; end if;
 c:=furgo_ai.conversation_for(p_user,p_service,p_pet);
 select generation,confirmed_pet_id into g,selected_pet from furgo_ai.conversations where id=c for update;
 if p_pet is not null then selected_pet:=p_pet;
 elsif p_service='nutritionist' and selected_pet is not null and furgo_ai.pet_owned(p_user,selected_pet) is not true then
   update furgo_ai.conversations set confirmed_pet_id=null where id=c; selected_pet:=null;
 end if;
 if p_service='nutritionist' and p_pet is not null then
   update furgo_ai.conversations set confirmed_pet_id=p_pet where id=c;
 end if;
 select active_version into v from furgo_ai.services where service_id=p_service for share;
 if not exists(select from furgo_ai.mode_versions where service_id=p_service and config_version=v and mode=p_mode and enabled)
 then raise exception 'Mode unavailable' using errcode='42501'; end if;
 if p_parent is not null and not exists(select from furgo_ai.requests where id=p_parent and user_id=p_user
   and service_id=p_service and conversation_id=c and conversation_generation=g and state='completed')
 then raise exception 'Invalid continuation' using errcode='42501'; end if;
 select pricing_version into pricing from furgo_ai.config_versions where service_id=p_service and version=v;
 insert into furgo_ai.requests(user_id,service_id,client_request_id,conversation_id,mode,config_version,
   pricing_version,fingerprint,parent_id,conversation_generation,selected_pet_id)
 values(p_user,p_service,p_client_request_id,c,p_mode,v,pricing,p_fingerprint,p_parent,g,selected_pet)
 on conflict(user_id,service_id,client_request_id) do nothing returning * into r;
 inserted:=found;
 if not inserted then
   select * into strict r from furgo_ai.requests where user_id=p_user and service_id=p_service and client_request_id=p_client_request_id;
   if r.conversation_id<>c or r.conversation_generation is distinct from g or r.selected_pet_id is distinct from selected_pet
     or r.mode<>p_mode or r.fingerprint<>p_fingerprint or r.parent_id is distinct from p_parent then
     raise exception 'Request identity conflict' using errcode='23505'; end if;
 end if;
 return jsonb_build_object('id',r.id,'state',r.state,'created',inserted,'conversation_id',c,'generation',g,
   'config_version',r.config_version,'pricing_version',r.pricing_version,'selected_pet_id',selected_pet,
   'configuration',furgo_ai.configuration(p_service,r.config_version));
end; $$;

create or replace function public.furgo_ai_confirm_nutrition_pet(p_conversation uuid,p_pet uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c furgo_ai.conversations%rowtype;
begin
 if u is null or p_pet is null or furgo_ai.pet_owned(u,p_pet) is not true then raise exception 'Pet unavailable' using errcode='42501'; end if;
 select * into c from furgo_ai.conversations where id=p_conversation and user_id=u and service_id='nutritionist' and canonical for update;
 if not found then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(u,'nutritionist',false);
 if furgo_ai.consent_allowed(u,'nutritionist') is not true or furgo_ai.allowed(u,'nutritionist') is not true
 then raise exception 'Consent required' using errcode='42501'; end if;
 update furgo_ai.conversations set confirmed_pet_id=p_pet where id=p_conversation;
 return true;
end; $$;
revoke all on function public.furgo_ai_confirm_nutrition_pet(uuid,uuid) from public,anon;
grant execute on function public.furgo_ai_confirm_nutrition_pet(uuid,uuid) to authenticated;

create function public.furgo_ai_select_pet_history(p_user uuid,p_request uuid,p_pet uuid,p_terms text[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; g bigint;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user;
 if not found or r.service_id<>'nutritionist' or r.selected_pet_id is distinct from p_pet
 then raise exception 'History unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select generation into g from furgo_ai.conversations where id=r.conversation_id for share;
 if furgo_ai.owned_conversation(p_user,r.conversation_id) is not true or furgo_ai.pet_owned(p_user,p_pet) is not true
   or furgo_ai.consent_allowed(p_user,r.service_id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true
   or g is distinct from r.conversation_generation then raise exception 'History expired' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('role',role,'content',content,'created_at',created_at) order by sequence)
   from (select m.* from furgo_ai.messages m where conversation_id=r.conversation_id and generation=g
     and pet_id=p_pet and role in ('user','assistant')
     order by case when p_terms is not null and exists(select from unnest(p_terms) t
       where char_length(t) between 3 and 80 and strpos(lower(m.content),lower(t))>0) then 0 else 1 end,
       sequence desc limit 12) q),'[]'::jsonb);
end; $$;
revoke all on function public.furgo_ai_select_pet_history(uuid,uuid,uuid,text[]) from public,anon,authenticated;
grant execute on function public.furgo_ai_select_pet_history(uuid,uuid,uuid,text[]) to service_role;
commit;
