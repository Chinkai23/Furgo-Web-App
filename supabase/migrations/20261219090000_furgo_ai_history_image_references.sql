-- WP06C.5: let an authenticated owner rediscover usable image inputs after reload.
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
   select m.id,m.sequence,m.role,m.content,m.created_at,m.pet_id,m.request_id,m.completion_status,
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
notify pgrst,'reload schema';
commit;
