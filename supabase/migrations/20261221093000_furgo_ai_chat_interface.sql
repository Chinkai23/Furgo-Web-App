-- WP07.2: preserve existing owner/generation/image fences and expose stored response metadata.
-- Opaque IDs only; signed URLs and private paths still require the image endpoint.
-- Text-only message shapes, pagination, ownership and generation fences are unchanged.
begin;
create or replace function public.furgo_ai_history(p_conversation uuid,p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or furgo_registration.current_access_allowed() is not true or
   furgo_ai.owned_conversation(u,p_conversation) is not true then
   raise exception 'Conversation unavailable' using errcode='42501'; end if;
 select coalesce(jsonb_agg((to_jsonb(x)-'sequence'-'history_image_ids')
   ||jsonb_build_object('sequence',x.sequence::text)
   ||case when cardinality(x.history_image_ids)>0 then jsonb_build_object('image_ids',x.history_image_ids) else '{}'::jsonb end
   order by x.sequence),'[]'::jsonb) into result from (
   select m.id,m.sequence,m.role,m.content,m.created_at,m.pet_id,m.request_id,m.completion_status,m.response_metadata,
     (select array_agg(a.id order by bound.n)
       from furgo_ai.requests r
       cross join lateral unnest(r.image_binding) with ordinality bound(image,n)
       join furgo_ai.image_attachments a on a.id=bound.image and a.request_id=r.id
       where m.role='user' and r.id=m.request_id and r.user_id=u
         and r.conversation_id=c.id and r.service_id=c.service_id
         and a.user_id=u and a.conversation_id=c.id and a.service_id=c.service_id
         and a.state='ready' and a.expires_at>now()
         and (a.generation=c.generation or a.historical_view_allowed)
     ) as history_image_ids
   from furgo_ai.messages m join furgo_ai.conversations c on c.id=m.conversation_id and c.generation=m.generation
   where c.id=p_conversation and (p_before is null or m.sequence<p_before)
   order by m.sequence desc limit 20
 ) x;
 return result;
end;
$$;

-- Read-only discovery, including the original pet snapshot of each resumable request.
create function public.furgo_ai_chat_state(p_service text,p_pet uuid default null,p_client_request_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; c furgo_ai.conversations%rowtype; pending jsonb; enabled boolean;
begin
 u:=furgo_ai.customer_owner(p_service);
 select * into c from furgo_ai.conversations where user_id=u and service_id=p_service and canonical
  and (p_service='nutritionist' or pet_id=p_pet) and furgo_ai.owned_conversation(u,id);
 enabled:=furgo_ai.allowed(u,p_service) and furgo_ai.consent_allowed(u,p_service);
 select coalesce(jsonb_agg(jsonb_build_object('request_id',r.id,'pet_id',r.selected_pet_id,'mode',r.mode,
  'state',coalesce(e.state,r.state),'outcome',e.outcome,'requires_fresh_images',cardinality(r.image_binding)>0)
  order by r.created_at desc),'[]'::jsonb) into pending
 from furgo_ai.requests r left join furgo_ai.executions e on e.request_id=r.id
 where r.user_id=u and r.service_id=p_service and r.conversation_id=c.id and r.conversation_generation=c.generation
  and enabled and public.furgo_ai_execution_authorized(r.id)
  and (e.state in ('paused','dispatched','unknown','captured') or
   (e.state='settled' and e.outcome='limit' and not exists(select from furgo_ai.requests child where child.parent_id=r.id)));
 return jsonb_build_object('conversation_id',c.id,'generation',c.generation::text,'pet_id',c.confirmed_pet_id,
  'lookup',(select jsonb_build_object('request_id',r.id,'pet_id',r.selected_pet_id,'mode',r.mode,'state',coalesce(e.state,r.state),'outcome',e.outcome,'requires_fresh_images',cardinality(r.image_binding)>0) from furgo_ai.requests r left join furgo_ai.executions e on e.request_id=r.id where r.user_id=u and r.service_id=p_service and r.client_request_id=p_client_request_id and r.conversation_id=c.id and r.conversation_generation=c.generation),
  'pending',pending,'images_available',enabled and exists(select from furgo_ai.services s join furgo_ai.mode_versions m
    on m.service_id=s.service_id and m.config_version=s.active_version where s.service_id=p_service
    and m.enabled and furgo_ai.image_accounting_eligible(m.model_id)));
end $$;
revoke all on function public.furgo_ai_chat_state(text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_chat_state(text,uuid,uuid) to authenticated;
-- Persist only server-owned response decorations on existing authorized messages.
create function public.furgo_ai_store_response_metadata(p_request uuid,p_metadata jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype;
begin
 if jsonb_typeof(p_metadata) is distinct from 'object' or octet_length(p_metadata::text)>65536 then
  raise exception 'Metadata unavailable' using errcode='22023';end if;
 select * into r from furgo_ai.requests where id=p_request;
 if not found then return false;end if;
 perform furgo_ai.consent_lock(r.user_id,r.service_id,false);
 perform 1 from furgo_ai.conversations where id=r.conversation_id for share;
 if public.furgo_ai_execution_authorized(r.id) is not true then return false;end if;
 update furgo_ai.messages set response_metadata=p_metadata where request_id=r.id and role='assistant'
  and generation=r.conversation_generation;
 return found;
end $$;
revoke all on function public.furgo_ai_store_response_metadata(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.furgo_ai_store_response_metadata(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
