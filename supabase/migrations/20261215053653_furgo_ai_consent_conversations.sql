-- WP03. No legal publication, legacy retirement or provider execution on installation.
begin;
create table furgo_ai.consent_documents (
 service_id text not null references furgo_ai.services, version text not null,
 disclosure text not null check (char_length(disclosure) between 1 and 20000),
 published_by uuid not null, published_at timestamptz not null default now(),
 primary key(service_id,version)
);
create table furgo_ai.consent_required (
 service_id text primary key references furgo_ai.services, version text,
 foreign key(service_id,version) references furgo_ai.consent_documents
);
insert into furgo_ai.consent_required(service_id) select service_id from furgo_ai.services;
create table furgo_ai.consent_events (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 service_id text not null, version text not null,
 status text not null check(status in ('granted','withdrawn')),
 occurred_at timestamptz not null default clock_timestamp(),
 foreign key(service_id,version) references furgo_ai.consent_documents
);
create index consent_latest on furgo_ai.consent_events(user_id,service_id,id desc);
create function furgo_ai.consent_event_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' and not exists(select from auth.users where id=old.user_id) then return old; end if;
 raise exception 'Consent history is immutable' using errcode='42501';
end;
$$;
create trigger consent_immutable before update or delete on furgo_ai.consent_events
 for each row execute function furgo_ai.consent_event_guard();
create trigger documents_immutable before update or delete on furgo_ai.consent_documents
 for each row execute function furgo_ai.immutable_record();

-- Serialize consent changes against protected operations, including WP02 financial writes.
create function furgo_ai.consent_lock(p_user uuid,p_service text,p_exclusive boolean) returns void
language plpgsql volatile set search_path='' as $$
begin
 if p_exclusive then perform pg_advisory_xact_lock(hashtextextended(p_user::text||':'||p_service,7303));
 else perform pg_advisory_xact_lock_shared(hashtextextended(p_user::text||':'||p_service,7303)); end if;
 perform 1 from furgo_ai.consent_required where service_id=p_service for share;
end;
$$;
create or replace function furgo_ai.consent_allowed(p_user uuid,p_service text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from furgo_ai.consent_required r
 join lateral (select version,status from furgo_ai.consent_events e
   where e.user_id=p_user and e.service_id=r.service_id order by id desc limit 1) e on true
 where r.service_id=p_service and r.version=e.version and e.status='granted');
$$;
create or replace function furgo_ai.require_financial_access(p_service text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or p_service is null then raise exception 'Access denied' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(u,p_service,false);
 if furgo_registration.current_access_allowed() is not true or furgo_ai.allowed(u,p_service) is not true
   or furgo_ai.consent_allowed(u,p_service) is not true
   or not exists(select from furgo_ai.cutover_state where singleton and active) then
   raise exception 'Financial access denied' using errcode='42501'; end if;
 return u;
end;
$$;
create function public.furgo_ai_publish_consent(p_service text,p_version text,p_disclosure text,p_expected text)
returns void language plpgsql security definer set search_path='' as $$
declare v text;
begin
 if furgo_ai.is_director() is not true then raise exception 'Director required' using errcode='42501'; end if;
 if p_version is null or p_version !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$'
   or p_disclosure is null or char_length(btrim(p_disclosure)) not between 1 and 20000 then
   raise exception 'Invalid document' using errcode='22023'; end if;
 select version into v from furgo_ai.consent_required where service_id=p_service for update;
 if not found or v is distinct from p_expected then raise exception 'Version changed' using errcode='40001'; end if;
 insert into furgo_ai.consent_documents values(p_service,p_version,p_disclosure,auth.uid(),now());
 update furgo_ai.consent_required set version=p_version where service_id=p_service;
end;
$$;
create function public.furgo_ai_consent_status(p_service text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); v text; d text;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then
   raise exception 'Access denied' using errcode='42501'; end if;
 select r.version,c.disclosure into v,d from furgo_ai.consent_required r
 left join furgo_ai.consent_documents c on (c.service_id,c.version)=(r.service_id,r.version)
 where r.service_id=p_service;
 if not found then raise exception 'Unknown service' using errcode='22023'; end if;
 return jsonb_build_object('version',v,'disclosure',d,'valid',furgo_ai.consent_allowed(u,p_service));
end;
$$;
create function public.furgo_ai_set_consent(p_service text,p_version text,p_grant boolean,p_explicit boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v text; last_event furgo_ai.consent_events%rowtype; state text;
begin
 if u is null or p_service is null or furgo_registration.current_access_allowed() is not true
   or p_grant is null then raise exception 'Access denied' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(u,p_service,true);
 select version into v from furgo_ai.consent_required where service_id=p_service for share;
 if not found then raise exception 'Unknown service' using errcode='22023'; end if;
 select * into last_event from furgo_ai.consent_events where user_id=u and service_id=p_service order by id desc limit 1;
 if p_grant then
   if p_explicit is not true or v is null or p_version is distinct from v then
     raise exception 'Explicit current consent required' using errcode='42501'; end if;
   state:='granted';
 else
   if last_event.id is null then return jsonb_build_object('valid',false); end if;
   v:=last_event.version; state:='withdrawn';
 end if;
 if last_event.status is distinct from state or last_event.version is distinct from v then
   insert into furgo_ai.consent_events(user_id,service_id,version,status) values(u,p_service,v,state);
 end if;
 return jsonb_build_object('valid',furgo_ai.consent_allowed(u,p_service));
end;
$$;

alter table furgo_ai.conversations add column pet_id uuid references public.pet_profiles(id) on delete set null;
alter table furgo_ai.conversations add column canonical boolean not null default false;
alter table furgo_ai.conversations add column generation bigint not null default 1 check(generation>0);
alter table furgo_ai.conversations add column cleared_at timestamptz;
create unique index canonical_pet_conversation on furgo_ai.conversations(user_id,pet_id)
 where canonical and service_id='pet_assistant' and pet_id is not null;
create unique index canonical_nutrition_conversation on furgo_ai.conversations(user_id)
 where canonical and service_id='nutritionist';
alter table furgo_ai.requests add column conversation_generation bigint;
alter table furgo_ai.requests add column selected_pet_id uuid references public.pet_profiles(id) on delete set null;
create table furgo_ai.messages (
 sequence bigint generated always as identity primary key,
 id uuid not null unique default gen_random_uuid(),
 conversation_id uuid not null references furgo_ai.conversations(id) on delete cascade,
 user_id uuid not null, service_id text not null references furgo_ai.services,
 pet_id uuid references public.pet_profiles(id) on delete set null,
 generation bigint not null, role text not null check(role in ('user','assistant','legacy_user','legacy_assistant')),
 content text not null check(char_length(content) between 1 and 16000),
 created_at timestamptz not null default clock_timestamp(),
 request_id uuid references furgo_ai.requests(id) on delete set null,
 parent_request_id uuid, completion_status text check(completion_status in ('complete','partial')),
 attachment_refs uuid[] not null default '{}',
 unique(request_id,role)
);
create index messages_page on furgo_ai.messages(conversation_id,generation,sequence desc);
create function furgo_ai.pet_owned(u uuid,p uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.pet_profiles where id=p and user_id=u);
$$;
create function furgo_ai.conversation_for(u uuid,s text,p uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
 if s not in ('pet_assistant','nutritionist') or s is null or
   (s='pet_assistant' and furgo_ai.pet_owned(u,p) is not true)
   or (p is not null and furgo_ai.pet_owned(u,p) is not true)
 then raise exception 'Pet or service unavailable' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||':'||s||':'||
   case when s='pet_assistant' then p::text else '' end,7304));
 select id into c from furgo_ai.conversations where user_id=u and service_id=s and canonical
   and (s='nutritionist' or pet_id=p);
 if not found then
   insert into furgo_ai.conversations(id,user_id,service_id,pet_id,canonical)
   values(gen_random_uuid(),u,s,case when s='pet_assistant' then p end,true) returning id into c;
 end if;
 return c;
end;
$$;
create function furgo_ai.owned_conversation(u uuid,c uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from furgo_ai.conversations x where x.id=c and x.user_id=u and x.canonical
   and (x.service_id='nutritionist' or furgo_ai.pet_owned(u,x.pet_id)));
$$;
-- Legacy Coin purchase bypasses the new consent and independent wallets.
revoke execute on function public.purchase_pet_assistant_energy() from authenticated;
-- Replace the privileged WP01 entry point with a pet-aware entry point.
revoke execute on function public.furgo_ai_begin_request(uuid,text,uuid,text,text,uuid) from service_role;
create function public.furgo_ai_begin_context_request(p_user uuid,p_service text,p_pet uuid,p_client_request_id uuid,
 p_mode text,p_fingerprint text,p_parent uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c uuid; g bigint; v bigint; pricing bigint; r furgo_ai.requests%rowtype; inserted boolean;
begin
 if p_user is null or p_service is null then raise exception 'Access denied' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,p_service,false);
 if furgo_ai.allowed(p_user,p_service) is not true or furgo_ai.consent_allowed(p_user,p_service) is not true
 then raise exception 'Consent and rollout required' using errcode='42501'; end if;
 if p_client_request_id is null or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
   or p_mode is null or p_mode not in ('instant','think') then
   raise exception 'Invalid request' using errcode='22023'; end if;
 c:=furgo_ai.conversation_for(p_user,p_service,p_pet);
 select generation into g from furgo_ai.conversations where id=c for update;
 select active_version into v from furgo_ai.services where service_id=p_service for share;
 if not exists(select from furgo_ai.mode_versions where service_id=p_service and config_version=v
   and mode=p_mode and enabled) then raise exception 'Mode unavailable' using errcode='42501'; end if;
 if p_parent is not null and not exists(select from furgo_ai.requests where id=p_parent and user_id=p_user
   and service_id=p_service and conversation_id=c and conversation_generation=g and state='completed')
 then raise exception 'Invalid continuation' using errcode='42501'; end if;
 select pricing_version into pricing from furgo_ai.config_versions where service_id=p_service and version=v;
 insert into furgo_ai.requests(user_id,service_id,client_request_id,conversation_id,mode,config_version,
   pricing_version,fingerprint,parent_id,conversation_generation,selected_pet_id)
 values(p_user,p_service,p_client_request_id,c,p_mode,v,pricing,p_fingerprint,p_parent,g,p_pet)
 on conflict(user_id,service_id,client_request_id) do nothing returning * into r;
 inserted:=found;
 if not inserted then
   select * into strict r from furgo_ai.requests where user_id=p_user and service_id=p_service
     and client_request_id=p_client_request_id;
   if r.conversation_id<>c or r.conversation_generation is distinct from g or r.selected_pet_id is distinct from p_pet or r.mode<>p_mode
     or r.fingerprint<>p_fingerprint or r.parent_id is distinct from p_parent then
     raise exception 'Request identity conflict' using errcode='23505'; end if;
 end if;
 return jsonb_build_object('id',r.id,'state',r.state,'created',inserted,'conversation_id',c,
   'generation',g,'config_version',r.config_version,'pricing_version',r.pricing_version,
   'configuration',furgo_ai.configuration(p_service,r.config_version));
end;
$$;
-- Only a trusted server can write messages. The server must supply verified identity.
create function public.furgo_ai_write_message(p_user uuid,p_request uuid,p_role text,p_content text,
 p_pet uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; g bigint; m uuid; existing text;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select generation into g from furgo_ai.conversations where id=r.conversation_id for update;
 if furgo_ai.owned_conversation(p_user,r.conversation_id) is not true or
   furgo_ai.consent_allowed(p_user,r.service_id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true
   or r.conversation_generation is distinct from g or
   (p_pet is not null and not furgo_ai.pet_owned(p_user,p_pet)) or
   (r.service_id='pet_assistant' and p_pet is distinct from
     (select pet_id from furgo_ai.conversations where id=r.conversation_id))
 then raise exception 'Message access expired' using errcode='42501'; end if;
 if p_role is null or p_role not in ('user','assistant') or p_content is null
   or char_length(p_content) not between 1 and 16000
   or (p_role='user' and char_length(p_content)>1200) then
   raise exception 'Invalid message' using errcode='22023'; end if;
 select id,content into m,existing from furgo_ai.messages where request_id=p_request and role=p_role;
 if found then
   if existing<>p_content then raise exception 'Message conflict' using errcode='23505'; end if;
   return m;
 end if;
 insert into furgo_ai.messages(conversation_id,user_id,service_id,pet_id,generation,role,content,request_id,
   parent_request_id,completion_status)
 values(r.conversation_id,p_user,r.service_id,p_pet,g,p_role,p_content,p_request,r.parent_id,
   case when p_role='assistant' then 'complete' end) returning id into m;
 return m;
end;
$$;
create function public.furgo_ai_conversations(p_service text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then
   raise exception 'Access denied' using errcode='42501'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'pet_id',c.pet_id,'generation',c.generation)
   order by c.id),'[]'::jsonb) into result from furgo_ai.conversations c
 where c.user_id=u and c.service_id=p_service and c.canonical
   and furgo_ai.owned_conversation(u,c.id);
 return result;
end;
$$;
create function public.furgo_ai_history(p_conversation uuid,p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or furgo_registration.current_access_allowed() is not true or
   furgo_ai.owned_conversation(u,p_conversation) is not true then
   raise exception 'Conversation unavailable' using errcode='42501'; end if;
 select coalesce(jsonb_agg((to_jsonb(x)-'sequence')||jsonb_build_object('sequence',x.sequence::text) order by x.sequence),'[]'::jsonb) into result from (
   select m.id,m.sequence,m.role,m.content,m.created_at,m.pet_id,m.request_id,m.completion_status
   from furgo_ai.messages m join furgo_ai.conversations c on c.id=m.conversation_id and c.generation=m.generation
   where c.id=p_conversation and (p_before is null or m.sequence<p_before)
   order by m.sequence desc limit 20
 ) x;
 return result;
end;
$$;
create function public.furgo_ai_clear_chat(p_conversation uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); g bigint;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then
   raise exception 'Access denied' using errcode='42501'; end if;
 select generation into g from furgo_ai.conversations where id=p_conversation for update;
 if not found or furgo_ai.owned_conversation(u,p_conversation) is not true then
   raise exception 'Conversation unavailable' using errcode='42501'; end if;
 delete from furgo_ai.messages where conversation_id=p_conversation;
 update furgo_ai.conversations set generation=g+1,cleared_at=clock_timestamp() where id=p_conversation;
 return g+1;
end;
$$;
create table furgo_ai.legacy_pet_tombstones (
 user_id uuid not null, pet_id uuid not null, primary key(user_id,pet_id)
);
-- Clear pet-associated contents before deletion/transfer; financial requests remain intact.
create function furgo_ai.retire_pet_context() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.user_id is not distinct from old.user_id then return new; end if;
 insert into furgo_ai.legacy_pet_tombstones values(old.user_id,old.id) on conflict do nothing;
 -- Nutrition conversations can contain messages associated with this pet too.
 update furgo_ai.conversations set generation=generation+1,cleared_at=clock_timestamp()
 where service_id='nutritionist' and canonical and user_id=old.user_id
   and (exists(select from furgo_ai.messages m where m.conversation_id=furgo_ai.conversations.id and m.pet_id=old.id)
     or exists(select from furgo_ai.requests r where r.conversation_id=furgo_ai.conversations.id and r.selected_pet_id=old.id));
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
create trigger retire_ai_pet_context before delete or update of user_id on public.pet_profiles
 for each row execute function furgo_ai.retire_pet_context();

-- Restrict direct generic access immediately. Legacy rows remain until verified import.
create policy ai_legacy_owner_read on public.app_data as restrictive for select to authenticated
 using (storage_key<>'furgo-pet-assistant-preview-history' or
   (scope='customer' and owner_id=(select auth.uid())));
create policy ai_legacy_owner_delete on public.app_data as restrictive for delete to authenticated
 using (storage_key<>'furgo-pet-assistant-preview-history' or
   (scope='customer' and owner_id=(select auth.uid())));
create table furgo_ai.legacy_state (
 singleton boolean primary key default true check(singleton), active boolean not null default false
);
insert into furgo_ai.legacy_state values(true,false);
create table furgo_ai.legacy_imports (
 user_id uuid primary key, imported_at timestamptz not null default now(), message_count integer not null
);
create function furgo_ai.guard_legacy_chat() returns trigger
language plpgsql security definer set search_path='' as $$
declare active boolean;
begin
 select x.active into active from furgo_ai.legacy_state x where singleton for share;
 if active and (new.storage_key='furgo-pet-assistant-preview-history' or
   (tg_op='UPDATE' and old.storage_key='furgo-pet-assistant-preview-history')) then
   raise exception 'Legacy chat writes retired' using errcode='42501';
 end if;
 return new;
end;
$$;
create trigger guard_legacy_chat before insert or update on public.app_data
 for each row execute function furgo_ai.guard_legacy_chat();
-- Private owner-only activation, after backup, compatibility and privacy review.
create function furgo_ai.activate_legacy_chat(p_confirmation text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_confirmation is distinct from 'RETIRE LEGACY AI CHAT FOR WP09' then
   raise exception 'Confirmation required' using errcode='42501'; end if;
 perform 1 from furgo_ai.legacy_state where singleton for update;
 update furgo_ai.legacy_state set active=true where singleton;
end;
$$;
create function public.furgo_ai_import_legacy() returns integer
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); payload jsonb; pet text; entries jsonb; item jsonb;
 p uuid; c uuid; g bigint; n integer:=0;
 source public.app_data%rowtype; candidate public.app_data%rowtype;
 source_count integer:=0; deleted_count integer;
 canonical_id text:='customer:furgo-pet-assistant-preview-history:'||u::text;
begin
 if u is null or furgo_registration.current_access_allowed() is not true then
   raise exception 'Access denied' using errcode='42501'; end if;
 perform 1 from furgo_ai.legacy_state where singleton and active for share;
 if not found then raise exception 'Legacy migration not activated' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,7305));
 if exists(select from furgo_ai.legacy_imports where user_id=u) then return 0; end if;
 -- Lock every candidate, including a canonical ID occupied by an invalid row.
 -- The active legacy-write guard prevents new matching inserts or replacements.
 for candidate in select d.* from public.app_data d
   where (d.owner_id=u and d.storage_key='furgo-pet-assistant-preview-history')
      or d.record_id=canonical_id
   order by d.record_id for update
 loop
   source_count:=source_count+1;
   if source_count>1 or candidate.record_id<>canonical_id or candidate.owner_id is distinct from u
     or candidate.scope<>'customer' or candidate.storage_key<>'furgo-pet-assistant-preview-history' then
     raise exception 'Ambiguous or noncanonical legacy source' using errcode='22023';
   end if;
   source:=candidate;
 end loop;
 if source_count=0 then return 0; end if;
 payload:=source.payload;
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>2000000 then
   raise exception 'Invalid legacy history' using errcode='22023'; end if;
 for pet,entries in select key,value from jsonb_each(payload) loop
   if pet !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or jsonb_typeof(entries) is distinct from 'array' then
     raise exception 'Invalid legacy history' using errcode='22023'; end if;
   p:=pet::uuid;
   if furgo_ai.pet_owned(u,p) is not true then raise exception 'Pet unavailable' using errcode='42501'; end if;
   c:=furgo_ai.conversation_for(u,'pet_assistant',p);
   select generation into g from furgo_ai.conversations where id=c for update;
   for item in select value from jsonb_array_elements(entries) loop
     if jsonb_typeof(item) is distinct from 'object' or item->>'role' is null
       or item->>'role' not in ('user','assistant') or jsonb_typeof(item->'text') is distinct from 'string'
       or char_length(item->>'text') not between 1 and 16000 then
       raise exception 'Invalid legacy message' using errcode='22023'; end if;
     -- A cleared conversation can never be restored from a legacy snapshot.
     if g=1 and not exists(select from furgo_ai.messages where conversation_id=c) then
       null;
     end if;
   end loop;
   -- Never discard a source that conflicts with newer active history.
   if g=1 and exists(select from furgo_ai.messages where conversation_id=c) then
     raise exception 'Legacy history conflicts with active conversation' using errcode='40001';
   end if;
   -- Cleared or transferred pets cannot be restored from a stale snapshot.
   if g=1 and not exists(select from furgo_ai.legacy_pet_tombstones where user_id=u and pet_id=p)
     and not exists(select from furgo_ai.messages where conversation_id=c) then
     for item in select value from jsonb_array_elements(entries) loop
       insert into furgo_ai.messages(conversation_id,user_id,service_id,pet_id,generation,role,content,completion_status,created_at)
       values(c,u,'pet_assistant',p,g,case item->>'role' when 'user' then 'legacy_user' else 'legacy_assistant' end,
         item->>'text','complete',case when jsonb_typeof(item->'createdAt')='string'
           and pg_input_is_valid(item->>'createdAt','timestamp with time zone')
           then (item->>'createdAt')::timestamptz else clock_timestamp() end);
       n:=n+1;
     end loop;
   end if;
 end loop;
 insert into furgo_ai.legacy_imports(user_id,message_count) values(u,n);
 delete from public.app_data d where d.record_id=source.record_id and d.record_id=canonical_id
   and d.scope='customer' and d.owner_id=u and d.storage_key='furgo-pet-assistant-preview-history'
   and d.payload=source.payload;
 get diagnostics deleted_count=row_count;
 if deleted_count<>1 then raise exception 'Legacy source retirement failed' using errcode='40001'; end if;
 return n;
end;
$$;

-- Context is selected from server-owned records only. No external calls.
create function public.furgo_ai_pet_context(p_user uuid,p_service text,p_pet uuid,p_topics text[],
 p_from date default null,p_to date default null,p_request uuid default null,p_terms text[] default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; today date:=furgo_ai.local_day(now()); r furgo_ai.requests%rowtype; g bigint;
begin
 if p_user is null or furgo_ai.allowed(p_user,p_service) is not true
   or furgo_ai.consent_allowed(p_user,p_service) is not true then
   raise exception 'Consent required' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,p_service,false);
 if furgo_ai.consent_allowed(p_user,p_service) is not true then
   raise exception 'Consent required' using errcode='42501'; end if;
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user and service_id=p_service;
 if not found or r.selected_pet_id is distinct from p_pet then
   raise exception 'Request context mismatch' using errcode='42501'; end if;
 select generation into g from furgo_ai.conversations where id=r.conversation_id for share;
 if g is distinct from r.conversation_generation or furgo_ai.owned_conversation(p_user,r.conversation_id) is not true
 then raise exception 'Context expired' using errcode='42501'; end if;
 if p_pet is null then
   if p_service='nutritionist' then return jsonb_build_object('clarification_required',true); end if;
   raise exception 'Pet required' using errcode='42501';
 end if;
 if furgo_ai.pet_owned(p_user,p_pet) is not true then raise exception 'Pet unavailable' using errcode='42501'; end if;
 if (p_from is null) <> (p_to is null) or (p_from is not null and (p_to<p_from or p_to-p_from>366)) then
   raise exception 'Invalid date range' using errcode='22023'; end if;
 if p_topics is null or not p_topics <@ array['profile','care_notes','health','daily','medicine','reminders','bookings','knowledge']::text[]
 then raise exception 'Invalid context topics' using errcode='22023'; end if;
 result:=jsonb_build_object('pet_id',p_pet,'untrusted_data',true);
 if 'profile'=any(p_topics) or 'care_notes'=any(p_topics) then
   result:=result||coalesce((select jsonb_build_object('profile',
     (case when 'profile'=any(p_topics) then jsonb_build_object('breed',breed,'sex',sex,'birth_date',birth_date,
       'weight_kg',weight_kg,'neutered',neutered) else '{}'::jsonb end) ||
     (case when 'care_notes'=any(p_topics) then jsonb_build_object('remarks',remarks) else '{}'::jsonb end))
     from public.pet_profiles where id=p_pet and user_id=p_user),'{}'::jsonb);
 end if;
 if 'health'=any(p_topics) then
   result:=result||jsonb_build_object('health',coalesce((select jsonb_agg(to_jsonb(h) order by h.completed_on desc nulls last,h.id)
     from (select id,care_type,care_name,product_name,completed_on,next_due_on,notes from public.pet_health_records
       where pet_id=p_pet and (p_from is null or completed_on between p_from and p_to or next_due_on between p_from and p_to)
       order by completed_on desc nulls last,id limit 30) h),'[]'::jsonb));
 end if;
 -- Daily care and medicines are legacy per-pet JSON collections. Project only known fields.
 if 'daily'=any(p_topics) then
   result:=result||jsonb_build_object('daily',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
     'date',x->'date','weightKg',x->'weightKg','foodCount',x->'foodCount','waterCount',x->'waterCount','medicineCount',x->'medicineCount','exerciseKm',x->'exerciseKm')))
     from public.app_data d cross join lateral jsonb_array_elements(case when jsonb_typeof(d.payload->p_pet::text)='array'
       then d.payload->p_pet::text else '[]'::jsonb end) x
     where d.scope='customer' and d.owner_id=p_user and d.storage_key='furgo-demo-pet-records'
       and x->>'date' between coalesce(p_from,today-6)::text and coalesce(p_to,today)::text),'[]'::jsonb));
 end if;
 if 'medicine'=any(p_topics) then
   result:=result||jsonb_build_object('care_schedule',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
     'name',x->'name','startDate',x->'startDate','endDate',x->'endDate','frequency',x->'frequency','dosage',x->'dosage')))
     from public.app_data d cross join lateral jsonb_array_elements(case
       when 'medicine'=any(p_topics) and jsonb_typeof(d.payload->p_pet::text->'medicines')='array'
       then d.payload->p_pet::text->'medicines' else '[]'::jsonb end) x
     where d.scope='customer' and d.owner_id=p_user and d.storage_key='furgo-demo-pet-reminders'
       and coalesce(x->>'startDate','0000')<=coalesce(p_to,today+7)::text
       and coalesce(x->>'endDate','9999')>=coalesce(p_from,today)::text),'[]'::jsonb));
 end if;
 if 'reminders'=any(p_topics) then
   result:=result||jsonb_build_object('reminders',coalesce((select jsonb_agg(jsonb_build_object('kind',kind,'due_at',next_due_at)
     order by next_due_at) from public.pet_care_reminder_schedule where user_id=p_user and pet_id=p_pet
     and next_due_at is not null and furgo_ai.local_day(next_due_at) between coalesce(p_from,today) and coalesce(p_to,today+7)
   ),'[]'::jsonb));
 end if;
 if 'bookings'=any(p_topics) then
   result:=result||jsonb_build_object('bookings',coalesce((select jsonb_agg(jsonb_build_object('service',kind,'date',booking_day,'status',status))
   from (select 'hotel' kind,check_in as booking_day,status,details from public.pet_hotel_bookings where user_id=p_user
     union all select 'daycare',visit_date,status,details from public.pet_daycare_bookings where user_id=p_user) b
   where booking_day between coalesce(p_from,today) and coalesce(p_to,today+30)
     and lower(status) not in ('cancelled','completed','rejected')
     and (details->>'petId'=p_pet::text or
       (jsonb_typeof(details->'petIds')='array' and (details->'petIds') ? p_pet::text))
   ),'[]'::jsonb));
 end if;
 if 'knowledge'=any(p_topics) and p_topics is not null then
   if p_terms is not null and cardinality(p_terms)>10 then raise exception 'Too many terms' using errcode='22023'; end if;
   result:=result||jsonb_build_object('knowledge',coalesce((select jsonb_agg(to_jsonb(h) order by h.id)
     from (select id,topic,answer from public.help_faqs f where exists(
       select from unnest(p_terms) t where char_length(t) between 3 and 80
         and strpos(lower(f.topic),lower(t))>0) order by id limit 5) h),'[]'::jsonb));
 end if;
 return result;
end;
$$;

-- Deterministic same-conversation history. Legacy roles never enter trusted history.
create function public.furgo_ai_select_history(p_user uuid,p_request uuid,p_terms text[],p_date date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r furgo_ai.requests%rowtype; g bigint;
begin
 select * into r from furgo_ai.requests where id=p_request and user_id=p_user;
 if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
 perform furgo_ai.consent_lock(p_user,r.service_id,false);
 select generation into g from furgo_ai.conversations where id=r.conversation_id for share;
 if furgo_ai.owned_conversation(p_user,r.conversation_id) is not true
   or furgo_ai.consent_allowed(p_user,r.service_id) is not true or furgo_ai.allowed(p_user,r.service_id) is not true
   or g is distinct from r.conversation_generation then raise exception 'History expired' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('role',role,'content',content,'created_at',created_at) order by sequence)
   from (select m.* from furgo_ai.messages m where conversation_id=r.conversation_id and generation=g
     and role in ('user','assistant') and (p_date is null or furgo_ai.local_day(created_at)=p_date)
     order by case when p_terms is not null and exists(select from unnest(p_terms) t
       where char_length(t) between 3 and 80 and strpos(lower(m.content),lower(t))>0) then 0 else 1 end,
       sequence desc limit 12) q),'[]'::jsonb);
end;
$$;

do $$
declare t record;
begin
 for t in select tablename from pg_tables where schemaname='furgo_ai' loop
   execute format('alter table furgo_ai.%I enable row level security',t.tablename);
 end loop;
end;
$$;
revoke all on all tables in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on all sequences in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on all functions in schema furgo_ai from public,anon,authenticated,service_role;
revoke all on function public.furgo_ai_publish_consent(text,text,text,text),
 public.furgo_ai_consent_status(text),public.furgo_ai_set_consent(text,text,boolean,boolean),
 public.furgo_ai_conversations(text),public.furgo_ai_history(uuid,bigint),public.furgo_ai_clear_chat(uuid),public.furgo_ai_import_legacy(),
 public.furgo_ai_begin_context_request(uuid,text,uuid,uuid,text,text,uuid),
 public.furgo_ai_write_message(uuid,uuid,text,text,uuid),public.furgo_ai_pet_context(uuid,text,uuid,text[],date,date,uuid,text[]),
 public.furgo_ai_select_history(uuid,uuid,text[],date) from public,anon,authenticated,service_role;
grant execute on function public.furgo_ai_publish_consent(text,text,text,text),
 public.furgo_ai_consent_status(text),public.furgo_ai_set_consent(text,text,boolean,boolean),
 public.furgo_ai_conversations(text),public.furgo_ai_history(uuid,bigint),public.furgo_ai_clear_chat(uuid),public.furgo_ai_import_legacy() to authenticated;
grant execute on function public.furgo_ai_begin_context_request(uuid,text,uuid,uuid,text,text,uuid),
 public.furgo_ai_write_message(uuid,uuid,text,text,uuid),public.furgo_ai_pet_context(uuid,text,uuid,text[],date,date,uuid,text[]),
 public.furgo_ai_select_history(uuid,uuid,text[],date) to service_role;
commit;
