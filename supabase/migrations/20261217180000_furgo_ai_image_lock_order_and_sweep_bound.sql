-- Final WP06A review: confirmed Clear Chat/view lock inversion and explicit NULL LIMIT bypass.
-- Preserve all authorization, historical viewing, writer closure and capacity contracts.
begin;
create or replace function public.furgo_ai_image_authorize(p_user uuid,p_image uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_attachments%rowtype; c furgo_ai.conversations%rowtype; r furgo_ai.requests%rowtype;
begin
 select * into a from furgo_ai.image_attachments where id=p_image and user_id=p_user;
 if not found or p_action not in ('finalize','view','delete') then raise exception 'Image unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=a.request_id for update;
 perform furgo_ai.consent_lock(p_user,a.service_id,false);
 select * into c from furgo_ai.conversations where id=a.conversation_id for update;
 -- Match bind/provider/register lock order. Re-read after waiting: the first lookup
 -- only discovers the protected request/conversation; it grants no authorization.
 select * into a from furgo_ai.image_attachments where id=p_image and user_id=p_user for update;
 if not found or a.request_id is distinct from r.id or a.conversation_id is distinct from c.id or a.service_id is distinct from r.service_id then raise exception 'Image unavailable' using errcode='42501'; end if;
 if furgo_ai.owned_conversation(p_user,c.id) is not true then raise exception 'Image unavailable' using errcode='42501'; end if;
 -- Only a server-preserved ready attachment may be viewed or deleted across a pet-retirement generation.
 -- Finalization and all provider/request paths retain their original strict generation checks.
 if c.generation is distinct from a.generation and not (a.historical_view_allowed and a.state='ready' and p_action in ('view','delete')) then raise exception 'Image unavailable' using errcode='42501'; end if;
 if p_action='finalize' and (furgo_ai.allowed(p_user,a.service_id) is not true or furgo_ai.consent_allowed(p_user,a.service_id) is not true or r.state<>'created') then raise exception 'Image unavailable' using errcode='42501'; end if;
 if p_action='delete' then
  if a.state in ('pending','ready') then update furgo_ai.image_attachments set state='deleted',deleted_at=clock_timestamp() where id=a.id; end if;
  return jsonb_build_object('id',a.id,'path',a.object_path,'delete',true);
 end if;
 if a.expires_at<=clock_timestamp() or a.state in ('deleted','expired') then raise exception 'Image expired' using errcode='42501'; end if;
 if p_action='finalize' then
  if not exists(select from furgo_ai.image_upload_attempts where attachment_id=a.id and state='settled') then raise exception 'Upload outcome unresolved' using errcode='55000'; end if;
  if a.state<>'pending' or a.created_at<clock_timestamp()-interval '1 hour' then raise exception 'Upload expired' using errcode='42501'; end if;
  update furgo_ai.image_attachments set state='ready' where id=a.id;
 elsif a.state<>'ready' then raise exception 'Image unavailable' using errcode='42501'; end if;
 return jsonb_build_object('id',a.id,'path',a.object_path,'expires_in',300);
end $$;
create or replace function furgo_ai.image_writer_live(p_user uuid,p_id uuid) returns furgo_ai.image_attachments
language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_attachments%rowtype; r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype;
begin
 select * into a from furgo_ai.image_attachments where id=p_id and user_id=p_user;
 if not found or a.state<>'pending' or a.expires_at<=clock_timestamp() or a.created_at<=clock_timestamp()-interval '1 hour' then raise exception 'Writer unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=a.request_id and user_id=p_user for update;
 if not found then raise exception 'Writer unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,a.service_id,false);
 select * into c from furgo_ai.conversations where id=a.conversation_id for update;
 select * into a from furgo_ai.image_attachments where id=p_id and user_id=p_user for update;
 if not found or a.request_id is distinct from r.id or a.conversation_id is distinct from c.id or a.service_id is distinct from r.service_id
 or a.state<>'pending' or a.expires_at<=clock_timestamp() or a.created_at<=clock_timestamp()-interval '1 hour' then raise exception 'Writer unavailable' using errcode='42501'; end if;
 if not found or r.state<>'created' or r.service_id<>a.service_id or r.conversation_id<>a.conversation_id or
 c.generation is distinct from a.generation or c.generation is distinct from r.conversation_generation or
 furgo_ai.owned_conversation(p_user,c.id) is not true or furgo_ai.allowed(p_user,a.service_id) is not true or
 furgo_ai.consent_allowed(p_user,a.service_id) is not true or
 (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true) then
 raise exception 'Writer unavailable' using errcode='42501'; end if;
 return a;
end $$;
revoke all on function furgo_ai.image_writer_live(uuid,uuid) from public,anon,authenticated,service_role;
create or replace function public.furgo_ai_image_cleanup_candidates(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_limit is null or p_limit not between 1 and 500 then raise exception 'Invalid limit' using errcode='22023'; end if;
 with selected as (select id from furgo_ai.image_attachments where state in ('pending','ready')
  and (expires_at<=clock_timestamp() or (state='pending' and created_at<clock_timestamp()-interval '1 hour'))
  order by created_at for update skip locked limit p_limit)
 update furgo_ai.image_attachments a set state='expired',deleted_at=clock_timestamp() from selected s where a.id=s.id;
 select coalesce(jsonb_agg(jsonb_build_object('path',object_path,'attachment_id',attachment_id)),'[]'::jsonb) into result
 from (select * from furgo_ai.image_cleanup_queue where confirmed_at is null order by queued_at limit p_limit) q;
 return result;
end $$;
commit;
