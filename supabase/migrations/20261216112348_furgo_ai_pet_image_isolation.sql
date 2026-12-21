-- WP06A.4S: preserve ready images of other pets across targeted pet retirement.
begin;
alter table furgo_ai.image_attachments add column pet_provenance uuid;
alter table furgo_ai.image_attachments add column historical_view_allowed boolean not null default false;
-- Current request provenance is authoritative; a NULL means unknown/unassociated.
update furgo_ai.image_attachments a set pet_provenance=r.selected_pet_id from furgo_ai.requests r where r.id=a.request_id;
create function furgo_ai.capture_image_pet_provenance() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select r.selected_pet_id into new.pet_provenance from furgo_ai.requests r where r.id=new.request_id and r.user_id=new.user_id and r.service_id=new.service_id;
 return new;
end $$;
create trigger capture_image_pet_provenance before insert on furgo_ai.image_attachments for each row execute function furgo_ai.capture_image_pet_provenance();
-- Private server-written context distinguishes the nested retirement update from Clear Chat.
create table furgo_ai.image_retirement_context(xid bigint not null, conversation_id uuid not null, pet_id uuid not null, primary key(xid,conversation_id));
alter table furgo_ai.image_retirement_context enable row level security;
revoke all on furgo_ai.image_retirement_context from public,anon,authenticated,service_role;
create or replace function furgo_ai.queue_invalidated_images() returns trigger language plpgsql security definer set search_path='' as $$
declare retired uuid;
begin
 if new.generation is distinct from old.generation or (old.canonical and not new.canonical) then
  select pet_id into retired from furgo_ai.image_retirement_context where xid=txid_current() and conversation_id=old.id;
  if retired is null then
   -- Clear Chat and all other invalidations continue to tombstone every attachment.
   update furgo_ai.image_attachments set state='deleted',deleted_at=clock_timestamp() where conversation_id=old.id and state in ('pending','ready');
  else
   update furgo_ai.image_attachments set state='deleted',deleted_at=clock_timestamp() where conversation_id=old.id and state in ('pending','ready') and pet_provenance=retired;
   -- Preserve only settled ready images for viewing; stale pending uploads stay fenced.
   update furgo_ai.image_attachments a set historical_view_allowed=true where a.conversation_id=old.id and a.state='ready' and a.pet_provenance is distinct from retired
     and exists(select from furgo_ai.image_upload_attempts t where t.attachment_id=a.id and t.object_path=a.object_path and t.state='settled');
  end if;
 end if;
 return new;
end $$;
create or replace function furgo_ai.retire_pet_context() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.user_id is not distinct from old.user_id then return new; end if;
 insert into furgo_ai.legacy_pet_tombstones values(old.user_id,old.id) on conflict do nothing;
 -- Nutrition conversations can contain messages associated with this pet too.
 -- Private transactional context is written only by this server-owned trigger.
 insert into furgo_ai.image_retirement_context(xid,conversation_id,pet_id)
 select txid_current(),c.id,old.id from furgo_ai.conversations c
 where c.service_id='nutritionist' and c.canonical and c.user_id=old.user_id
   and (exists(select from furgo_ai.messages m where m.conversation_id=c.id and m.pet_id=old.id)
     or exists(select from furgo_ai.requests r where r.conversation_id=c.id and r.selected_pet_id=old.id));
 update furgo_ai.conversations set generation=generation+1,cleared_at=clock_timestamp()
 where service_id='nutritionist' and canonical and user_id=old.user_id
   and (exists(select from furgo_ai.messages m where m.conversation_id=furgo_ai.conversations.id and m.pet_id=old.id)
     or exists(select from furgo_ai.requests r where r.conversation_id=furgo_ai.conversations.id and r.selected_pet_id=old.id));
 delete from furgo_ai.image_retirement_context where xid=txid_current() and pet_id=old.id;
 delete from furgo_ai.messages where pet_id=old.id or conversation_id in
   (select id from furgo_ai.conversations where pet_id=old.id and canonical);
 update furgo_ai.messages m set generation=c.generation from furgo_ai.conversations c
 where m.conversation_id=c.id and c.service_id='nutritionist' and c.user_id=old.user_id
   and m.generation<>c.generation;
 update furgo_ai.conversations set generation=generation+1,cleared_at=clock_timestamp(),
   canonical=false where pet_id=old.id and canonical;
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$$;
create or replace function public.furgo_ai_image_authorize(p_user uuid,p_image uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_attachments%rowtype; c furgo_ai.conversations%rowtype; r furgo_ai.requests%rowtype;
begin
 select * into a from furgo_ai.image_attachments where id=p_image and user_id=p_user for update;
 if not found or p_action not in ('finalize','view','delete') then raise exception 'Image unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=a.request_id for update;
 perform furgo_ai.consent_lock(p_user,a.service_id,false);
 select * into c from furgo_ai.conversations where id=a.conversation_id for update;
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
commit;
