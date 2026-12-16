-- WP05 safety responses and nutritionist pet context. Additive, private, no rollout activation.
begin;

alter table furgo_ai.messages add column if not exists response_metadata jsonb not null default '{}'::jsonb;
alter table furgo_ai.conversations add column if not exists confirmed_pet_id uuid references public.pet_profiles(id) on delete set null;

create table furgo_ai.local_responses (
 request_id uuid primary key references furgo_ai.requests(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 service_id text not null references furgo_ai.services(service_id),
 metadata jsonb not null check(jsonb_typeof(metadata)='object'),
 created_at timestamptz not null default clock_timestamp()
);
alter table furgo_ai.local_responses enable row level security;
revoke all on furgo_ai.local_responses from public,anon,authenticated;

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
 if p_service='nutritionist' and p_pet is not null and selected_pet is not null and selected_pet is distinct from p_pet
 then raise exception 'Start a new conversation to change the selected pet' using errcode='PT409'; end if;
 if p_pet is not null then selected_pet:=p_pet;
 elsif p_service='nutritionist' and selected_pet is not null
   and furgo_ai.pet_owned(p_user,selected_pet) is not true then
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

create function public.furgo_ai_my_pets() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'species',coalesce(to_jsonb(p)->>'species','')) order by name,id),'[]'::jsonb)
 into result from public.pet_profiles p where user_id=u;
 return result;
end; $$;
revoke all on function public.furgo_ai_my_pets() from public,anon;
grant execute on function public.furgo_ai_my_pets() to authenticated;

create function public.furgo_ai_confirm_nutrition_pet(p_conversation uuid,p_pet uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c furgo_ai.conversations%rowtype;
begin
 if u is null or p_pet is null or furgo_ai.pet_owned(u,p_pet) is not true then raise exception 'Pet unavailable' using errcode='42501'; end if;
 select * into c from furgo_ai.conversations where id=p_conversation and user_id=u and service_id='nutritionist' and canonical for update;
 if not found then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(u,'nutritionist',false);
 if furgo_ai.consent_allowed(u,'nutritionist') is not true or furgo_ai.allowed(u,'nutritionist') is not true
 then raise exception 'Consent required' using errcode='42501'; end if;
 if c.confirmed_pet_id is not null and c.confirmed_pet_id is distinct from p_pet then
   raise exception 'Start a new conversation to change the selected pet' using errcode='PT409'; end if;
 update furgo_ai.conversations set confirmed_pet_id=p_pet where id=p_conversation;
 return true;
end; $$;
revoke all on function public.furgo_ai_confirm_nutrition_pet(uuid,uuid) from public,anon;
grant execute on function public.furgo_ai_confirm_nutrition_pet(uuid,uuid) to authenticated;

create function public.furgo_ai_nutrition_context(p_user uuid,p_request uuid,p_pet uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; result jsonb;
begin
 perform furgo_ai.consent_lock(p_user,'nutritionist',false);
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user and service_id='nutritionist' and selected_pet_id=p_pet;
 if not found or public.furgo_ai_execution_authorized(p_request) is not true
   or furgo_ai.pet_owned(p_user,p_pet) is not true then raise exception 'Context unavailable' using errcode='42501'; end if;
 select jsonb_build_object('species',coalesce(to_jsonb(p)->>'species',''),'weight_kg',p.weight_kg,
   'birth_date',p.birth_date,'birth_date_type',p.birth_date_type,'neutered',p.neutered)
 into result from public.pet_profiles p where p.id=p_pet and p.user_id=p_user;
 return result;
end; $$;
revoke all on function public.furgo_ai_nutrition_context(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.furgo_ai_nutrition_context(uuid,uuid,uuid) to service_role;

create function public.furgo_ai_local_response(p_user uuid,p_request uuid,p_reply text,p_metadata jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype;
begin
 select * into strict r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||r.service_id,7320));
 if not public.furgo_ai_execution_authorized(p_request) or p_reply is null or char_length(p_reply) not between 1 and 16000
   or jsonb_typeof(p_metadata) is distinct from 'object' then raise exception 'Local response unavailable' using errcode='42501'; end if;
 if exists(select from furgo_ai.executions where request_id=p_request) then raise exception 'Request already executed'; end if;
 if exists(select from furgo_ai.local_responses where request_id=p_request) then return false; end if;
 if (select count(*) from furgo_ai.local_responses where user_id=p_user and service_id=r.service_id
      and created_at>clock_timestamp()-interval '1 minute')
    + (select count(*) from furgo_ai.quick_replies where user_id=p_user and service_id=r.service_id
      and created_at>clock_timestamp()-interval '1 minute') >= 20 then
   raise exception 'Rate limited' using errcode='54000';
 end if;
 perform public.furgo_ai_write_message(p_user,p_request,'assistant',p_reply,r.selected_pet_id);
 update furgo_ai.messages set response_metadata=p_metadata where request_id=p_request and role='assistant';
 insert into furgo_ai.local_responses(request_id,user_id,service_id,metadata) values(p_request,p_user,r.service_id,p_metadata);
 update furgo_ai.requests set state='completed',updated_at=clock_timestamp() where id=p_request;
 return true;
end; $$;
revoke all on function public.furgo_ai_local_response(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.furgo_ai_local_response(uuid,uuid,text,jsonb) to service_role;

commit;
