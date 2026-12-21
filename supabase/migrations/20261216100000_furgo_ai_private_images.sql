-- WP06A.2: private image lifecycle foundation. No public object policies.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('furgo-ai-images','furgo-ai-images',false,10485760,array['image/jpeg'])
on conflict(id) do nothing;
do $$ begin
 if not exists(select from storage.buckets where id='furgo-ai-images' and public=false) then
  raise exception 'AI image bucket must be private';
 end if;
end $$;
create table furgo_ai.image_capacity (
 singleton boolean primary key default true check(singleton),
 limit_bytes bigint not null check(limit_bytes>=0),
 reserved_bytes bigint not null default 0 check(reserved_bytes>=0)
);
-- Disabled until a capacity is explicitly provisioned; text chat remains unaffected.
insert into furgo_ai.image_capacity(singleton,limit_bytes) values(true,0);
create table furgo_ai.image_attachments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null, service_id text not null, conversation_id uuid not null,
 request_id uuid not null, generation bigint not null,
 object_path text not null unique,
 reserved_bytes bigint not null check(reserved_bytes between 1 and 10485760),
 state text not null default 'pending' check(state in ('pending','ready','deleted','expired')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default (clock_timestamp()+interval '30 days'),
 deleted_at timestamptz,
 foreign key(request_id,user_id,service_id) references furgo_ai.requests(id,user_id,service_id) on delete cascade,
 foreign key(conversation_id,user_id,service_id) references furgo_ai.conversations(id,user_id,service_id) on delete cascade
);
create index ai_image_cleanup on furgo_ai.image_attachments(state,expires_at);
-- Attempt ledger deliberately has no cascading foreign keys: a worker may outlive its account.
create table furgo_ai.image_upload_attempts (
 attachment_id uuid primary key, object_path text not null unique,
 state text not null default 'in_flight' check(state in ('in_flight','uncertain','settled')),
 outcome_generation bigint not null default 0, settled_at timestamptz, created_at timestamptz not null default clock_timestamp()
);
alter table furgo_ai.image_upload_attempts enable row level security;
revoke all on furgo_ai.image_upload_attempts from public,anon,authenticated,service_role;

alter table furgo_ai.image_capacity enable row level security;
alter table furgo_ai.image_attachments enable row level security;
revoke all on furgo_ai.image_capacity,furgo_ai.image_attachments from public,anon,authenticated,service_role;
-- Authenticated preflight derives identity from the verified request JWT.
create function public.furgo_ai_image_preflight(p_request uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then raise exception 'Image unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=u;
 if not found then raise exception 'Image unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(u,r.service_id,false);
 select * into c from furgo_ai.conversations where id=r.conversation_id and user_id=u and service_id=r.service_id;
 if not found or r.state<>'created' or c.generation is distinct from r.conversation_generation or
 furgo_ai.owned_conversation(u,c.id) is not true or furgo_ai.allowed(u,r.service_id) is not true or
 furgo_ai.consent_allowed(u,r.service_id) is not true or
 (r.selected_pet_id is not null and furgo_ai.pet_owned(u,r.selected_pet_id) is not true) or
 (select count(*) from furgo_ai.image_attachments where request_id=r.id and state in ('pending','ready'))>=3 then
 raise exception 'Image unavailable' using errcode='42501'; end if;
 return true;
end $$;
revoke all on function public.furgo_ai_image_preflight(uuid) from public,anon,service_role;
grant execute on function public.furgo_ai_image_preflight(uuid) to authenticated;
-- Serialize uploads per request and reserve capacity under a singleton row lock.
create function public.furgo_ai_image_register(p_user uuid,p_request uuid,p_id uuid,p_bytes bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype; cap furgo_ai.image_capacity%rowtype; path text;
begin
 if p_user is null or p_id is null or p_bytes is null or p_bytes not between 1 and 10485760 then raise exception 'Invalid image' using errcode='22023'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select * into c from furgo_ai.conversations where id=r.conversation_id for update;
 if r.state<>'created' or c.generation is distinct from r.conversation_generation or
 furgo_ai.owned_conversation(p_user,c.id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true or
 furgo_ai.consent_allowed(p_user,r.service_id) is not true or
 (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true) then
 raise exception 'Image access unavailable' using errcode='42501'; end if;
 if exists(select from furgo_ai.image_upload_attempts where attachment_id=p_id) then raise exception 'Duplicate image' using errcode='23505'; end if;
 if (select count(*) from furgo_ai.image_attachments where request_id=p_request and state in ('pending','ready'))>=3 then raise exception 'Image limit' using errcode='23514'; end if;
 select * into cap from furgo_ai.image_capacity where singleton for update;
 if cap.reserved_bytes+p_bytes>cap.limit_bytes then raise exception 'Image capacity unavailable' using errcode='54000'; end if;
 path:=p_user::text||'/'||r.service_id||'/'||c.id::text||'/'||p_id::text||'.jpg';
 insert into furgo_ai.image_attachments(id,user_id,service_id,conversation_id,request_id,generation,object_path,reserved_bytes)
 values(p_id,p_user,r.service_id,c.id,r.id,c.generation,path,p_bytes);
 insert into furgo_ai.image_upload_attempts(attachment_id,object_path) values(p_id,path);
 update furgo_ai.image_capacity set reserved_bytes=reserved_bytes+p_bytes where singleton;
 return jsonb_build_object('id',p_id,'path',path);
end $$;
create function public.furgo_ai_image_authorize(p_user uuid,p_image uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_attachments%rowtype; c furgo_ai.conversations%rowtype; r furgo_ai.requests%rowtype;
begin
 select * into a from furgo_ai.image_attachments where id=p_image and user_id=p_user for update;
 if not found or p_action not in ('finalize','view','delete') then raise exception 'Image unavailable' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=a.request_id for update;
 perform furgo_ai.consent_lock(p_user,a.service_id,false);
 select * into c from furgo_ai.conversations where id=a.conversation_id for update;
 if furgo_ai.owned_conversation(p_user,c.id) is not true or c.generation is distinct from a.generation then raise exception 'Image unavailable' using errcode='42501'; end if;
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
revoke all on function public.furgo_ai_image_register(uuid,uuid,uuid,bigint),public.furgo_ai_image_authorize(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.furgo_ai_image_register(uuid,uuid,uuid,bigint),public.furgo_ai_image_authorize(uuid,uuid,text) to service_role;
-- Bind only attachments prepared for this exact request; no implicit continuation reuse.
alter table furgo_ai.requests add column image_binding uuid[];
create function public.furgo_ai_bind_images(p_user uuid,p_request uuid,p_images uuid[]) returns boolean
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype; n integer;
begin
 if p_user is null or p_request is null or p_images is null or cardinality(p_images) not between 1 and 3 or array_position(p_images,null) is not null then raise exception 'Invalid images' using errcode='22023'; end if;
 if (select count(distinct x) from unnest(p_images) x)<>cardinality(p_images) then raise exception 'Duplicate images' using errcode='23505'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select * into c from furgo_ai.conversations where id=r.conversation_id for update;
 if r.state<>'created' or c.generation is distinct from r.conversation_generation or furgo_ai.owned_conversation(p_user,c.id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true or furgo_ai.consent_allowed(p_user,r.service_id) is not true or (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true) then raise exception 'Image unavailable' using errcode='42501'; end if;
 perform 1 from furgo_ai.image_attachments where id=any(p_images) order by id for update;
 select count(*) into n from furgo_ai.image_attachments where id=any(p_images) and user_id=p_user and request_id=r.id and service_id=r.service_id and conversation_id=r.conversation_id and generation=r.conversation_generation and state='ready' and expires_at>clock_timestamp();
 if n<>cardinality(p_images) then raise exception 'Image unavailable' using errcode='42501'; end if;
 if r.image_binding is not null and r.image_binding is distinct from p_images then raise exception 'Binding conflict' using errcode='23505'; end if;
 update furgo_ai.requests set image_binding=p_images where id=r.id and image_binding is null;
 return true;
end $$;
create function public.furgo_ai_image_provider_authorize(p_user uuid,p_request uuid,p_image uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; c furgo_ai.conversations%rowtype;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user for update;
 if not found then raise exception 'Image unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select * into c from furgo_ai.conversations where id=r.conversation_id for update;
 if r.state<>'created' or c.generation is distinct from r.conversation_generation or furgo_ai.owned_conversation(p_user,c.id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true or furgo_ai.consent_allowed(p_user,r.service_id) is not true or (r.selected_pet_id is not null and furgo_ai.pet_owned(p_user,r.selected_pet_id) is not true) or not coalesce(p_image=any(r.image_binding),false) or not exists(select from furgo_ai.image_attachments where id=p_image and user_id=p_user and request_id=r.id and service_id=r.service_id and conversation_id=r.conversation_id and generation=r.conversation_generation and state='ready' and expires_at>clock_timestamp()) then raise exception 'Image unavailable' using errcode='42501'; end if;
 return true;
end $$;
revoke all on function public.furgo_ai_bind_images(uuid,uuid,uuid[]),public.furgo_ai_image_provider_authorize(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.furgo_ai_bind_images(uuid,uuid,uuid[]),public.furgo_ai_image_provider_authorize(uuid,uuid,uuid) to service_role;
-- Durable deletion work survives cascades from account, conversation and request deletion.
create table furgo_ai.image_cleanup_queue (
 object_path text primary key, attachment_id uuid not null, reserved_bytes bigint not null,
 queued_at timestamptz not null default clock_timestamp(), confirmed_at timestamptz, claim_token uuid, claim_generation bigint
);
alter table furgo_ai.image_cleanup_queue enable row level security;
revoke all on furgo_ai.image_cleanup_queue from public,anon,authenticated,service_role;
create function furgo_ai.queue_image_cleanup() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into furgo_ai.image_cleanup_queue(object_path,attachment_id,reserved_bytes)
 values(old.object_path,old.id,old.reserved_bytes) on conflict(object_path) do nothing;
 return old;
end $$;
create trigger queue_deleted_image before delete on furgo_ai.image_attachments
 for each row execute function furgo_ai.queue_image_cleanup();
create function furgo_ai.queue_invalidated_images() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.generation is distinct from old.generation or (old.canonical and not new.canonical) then
  update furgo_ai.image_attachments set state='deleted',deleted_at=clock_timestamp()
   where conversation_id=old.id and state in ('pending','ready');
 end if;
 return new;
end $$;
create trigger invalidate_images_on_clear after update of generation,canonical on furgo_ai.conversations
 for each row execute function furgo_ai.queue_invalidated_images();
create function furgo_ai.queue_marked_image() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.state in ('deleted','expired') and old.state in ('pending','ready') then
  insert into furgo_ai.image_cleanup_queue(object_path,attachment_id,reserved_bytes)
  values(new.object_path,new.id,new.reserved_bytes) on conflict(object_path) do nothing;
 end if;
 return new;
end $$;
create trigger queue_marked_image after update of state on furgo_ai.image_attachments
 for each row execute function furgo_ai.queue_marked_image();
-- Privileged bounded sweep only marks rows; Storage API deletion and acknowledgment are separate.
create function public.furgo_ai_image_cleanup_candidates(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_limit not between 1 and 500 then raise exception 'Invalid limit' using errcode='22023'; end if;
 with selected as (select id from furgo_ai.image_attachments where state in ('pending','ready')
  and (expires_at<=clock_timestamp() or (state='pending' and created_at<clock_timestamp()-interval '1 hour'))
  order by created_at for update skip locked limit p_limit)
 update furgo_ai.image_attachments a set state='expired',deleted_at=clock_timestamp() from selected s where a.id=s.id;
 select coalesce(jsonb_agg(jsonb_build_object('path',object_path,'attachment_id',attachment_id)),'[]'::jsonb) into result
 from (select * from furgo_ai.image_cleanup_queue where confirmed_at is null order by queued_at limit p_limit) q;
 return result;
end $$;
-- Each claim follows terminal upload settlement and invalidates older claims.
create function public.furgo_ai_image_cleanup_claim(p_path text,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q furgo_ai.image_cleanup_queue%rowtype; a furgo_ai.image_upload_attempts%rowtype; t uuid;
begin
 select * into q from furgo_ai.image_cleanup_queue where object_path=p_path and attachment_id=p_id for update;
 if not found or q.confirmed_at is not null then raise exception 'Cleanup unavailable' using errcode='42501'; end if;
 select * into a from furgo_ai.image_upload_attempts where attachment_id=p_id and object_path=p_path for update;
 if not found or a.state<>'settled' then raise exception 'Upload outcome unresolved' using errcode='55000'; end if;
 t:=gen_random_uuid();
 update furgo_ai.image_cleanup_queue set claim_token=t,claim_generation=a.outcome_generation where object_path=p_path;
 return jsonb_build_object('token',t,'generation',a.outcome_generation,'path',p_path);
end $$;
create function public.furgo_ai_image_cleanup_ack(p_path text,p_id uuid,p_token uuid,p_generation bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare q furgo_ai.image_cleanup_queue%rowtype; a furgo_ai.image_upload_attempts%rowtype;
begin
 select * into q from furgo_ai.image_cleanup_queue where object_path=p_path and attachment_id=p_id for update;
 if not found or p_token is null or p_generation is null or q.claim_token is distinct from p_token or q.claim_generation is distinct from p_generation then raise exception 'Cleanup claim unavailable' using errcode='42501'; end if;
 select * into a from furgo_ai.image_upload_attempts where attachment_id=p_id and object_path=p_path for update;
 if not found or a.state<>'settled' or a.outcome_generation<>p_generation then raise exception 'Upload outcome unresolved' using errcode='55000'; end if;
 if q.confirmed_at is null then
  update furgo_ai.image_cleanup_queue set confirmed_at=clock_timestamp() where object_path=p_path;
  update furgo_ai.image_capacity set reserved_bytes=reserved_bytes-q.reserved_bytes where singleton and reserved_bytes>=q.reserved_bytes;
  if not found then raise exception 'Capacity inconsistency' using errcode='23514'; end if;
 end if;
 return true;
end $$;
-- Trusted upload worker records a terminal outcome only after its storage request has ended.
-- An ambiguous worker must use uncertain; only independently verified reconciliation may settle it.
create function public.furgo_ai_image_upload_outcome(p_id uuid,p_path text,p_outcome text)
returns text language plpgsql security definer set search_path='' as $$
declare a furgo_ai.image_upload_attempts%rowtype;
begin
 if p_outcome is null or p_outcome not in ('settled','uncertain') then raise exception 'Invalid outcome' using errcode='22023'; end if;
 select * into a from furgo_ai.image_upload_attempts where attachment_id=p_id and object_path=p_path for update;
 if not found then raise exception 'Upload unavailable' using errcode='42501'; end if;
 if a.state='settled' then return 'settled'; end if;
 if a.state='uncertain' and p_outcome='settled' then raise exception 'Reconciliation required' using errcode='55000'; end if;
 update furgo_ai.image_upload_attempts set state=p_outcome,outcome_generation=outcome_generation+1,settled_at=case when p_outcome='settled' then clock_timestamp() end where attachment_id=p_id;
 return p_outcome;
end $$;
-- Uncertain outcomes remain reserved: automated timeout or a missing-object observation
-- cannot prove the writer has stopped. Reconciliation requires a separately reviewed
-- verifiable termination protocol; no RPC can mark uncertain attempts settled yet.
revoke all on function public.furgo_ai_image_upload_outcome(uuid,text,text) from public,anon,authenticated;
grant execute on function public.furgo_ai_image_upload_outcome(uuid,text,text) to service_role;
revoke all on function public.furgo_ai_image_cleanup_candidates(integer),public.furgo_ai_image_cleanup_claim(text,uuid),public.furgo_ai_image_cleanup_ack(text,uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.furgo_ai_image_cleanup_candidates(integer),public.furgo_ai_image_cleanup_claim(text,uuid),public.furgo_ai_image_cleanup_ack(text,uuid,uuid,bigint) to service_role;
commit;
