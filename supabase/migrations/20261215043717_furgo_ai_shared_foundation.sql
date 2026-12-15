-- WP01. Private, versioned configuration and request lifecycle only.
-- Pricing values, balances and provider execution belong to later work packages.
begin;

create schema furgo_ai;
revoke all on schema furgo_ai from public, anon, authenticated, service_role;

create table furgo_ai.services (
  service_id text primary key check (service_id in ('pet_assistant','nutritionist')),
  active_version bigint not null check (active_version > 0)
);
create table furgo_ai.models (
  model_id text primary key check (model_id ~ '^[a-z0-9][a-z0-9.-]{0,79}$'),
  reasoning_settings text[] not null check (cardinality(reasoning_settings) > 0)
);
-- An anchor for a future pricing definition. No prices are initialized in WP01.
create table furgo_ai.pricing_versions (
  service_id text not null references furgo_ai.services(service_id),
  version bigint not null check (version > 0),
  created_at timestamptz not null default now(),
  primary key (service_id, version)
);
create table furgo_ai.config_versions (
  service_id text not null references furgo_ai.services(service_id),
  version bigint not null check (version > 0),
  rollout text not null check (rollout in ('disabled','internal','all')),
  pricing_version bigint,
  created_by uuid,
  created_at timestamptz not null default now(),
  primary key (service_id, version),
  foreign key (service_id, pricing_version) references furgo_ai.pricing_versions(service_id, version)
);
alter table furgo_ai.services add foreign key (service_id, active_version)
  references furgo_ai.config_versions(service_id, version) deferrable initially deferred;
create table furgo_ai.mode_versions (
  service_id text not null,
  config_version bigint not null,
  mode text not null check (mode in ('instant','think')),
  model_id text not null references furgo_ai.models(model_id),
  reasoning text not null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  enabled boolean not null,
  max_input integer not null default 4000 check (max_input = 4000),
  max_characters integer not null default 1200 check (max_characters = 1200),
  max_output integer not null,
  min_output integer not null,
  primary key (service_id, config_version, mode),
  foreign key (service_id, config_version) references furgo_ai.config_versions(service_id, version),
  check ((mode = 'instant' and max_output = 400 and min_output = 128)
      or (mode = 'think' and max_output = 800 and min_output = 256))
);
create table furgo_ai.config_audit (
  id bigint generated always as identity primary key,
  actor uuid not null,
  service_id text not null references furgo_ai.services(service_id),
  action text not null check (action = 'configure'),
  previous_config jsonb not null,
  new_config jsonb not null,
  config_version bigint not null,
  created_at timestamptz not null default now(),
  foreign key (service_id, config_version) references furgo_ai.config_versions(service_id, version)
);
-- Conversation identity only. Message storage and consent are deferred to WP03.
create table furgo_ai.conversations (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  service_id text not null references furgo_ai.services(service_id),
  created_at timestamptz not null default now(),
  unique (id, user_id, service_id)
);
create table furgo_ai.requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  service_id text not null references furgo_ai.services(service_id),
  client_request_id uuid not null,
  conversation_id uuid not null,
  mode text not null,
  config_version bigint not null,
  pricing_version bigint,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  parent_id uuid,
  state text not null default 'created'
    check (state in ('created','processing','completed','failed','recovery_pending')),
  reservation_id uuid,
  failure_code text check (failure_code in ('validation','provider','timeout','cancelled','internal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, service_id, client_request_id),
  unique (id, user_id, service_id),
  foreign key (service_id, config_version, mode)
    references furgo_ai.mode_versions(service_id, config_version, mode),
  foreign key (service_id, pricing_version) references furgo_ai.pricing_versions(service_id, version),
  foreign key (conversation_id, user_id, service_id) references furgo_ai.conversations(id, user_id, service_id)
    deferrable initially deferred,
  foreign key (parent_id, user_id, service_id) references furgo_ai.requests(id, user_id, service_id)
);
create index furgo_ai_requests_recovery_idx on furgo_ai.requests(state, updated_at)
  where state in ('created','processing','recovery_pending');
create index furgo_ai_requests_owner_idx on furgo_ai.requests(user_id, service_id, created_at desc);
create index furgo_ai_config_audit_service_idx on furgo_ai.config_audit(service_id, created_at desc);

alter table furgo_ai.services enable row level security;
alter table furgo_ai.models enable row level security;
alter table furgo_ai.pricing_versions enable row level security;
alter table furgo_ai.config_versions enable row level security;
alter table furgo_ai.mode_versions enable row level security;
alter table furgo_ai.config_audit enable row level security;
alter table furgo_ai.conversations enable row level security;
alter table furgo_ai.requests enable row level security;
-- No client table policies or grants. Public RPCs below are the only access path.
revoke all on all tables in schema furgo_ai from public, anon, authenticated, service_role;
revoke all on all sequences in schema furgo_ai from public, anon, authenticated, service_role;

create function furgo_ai.immutable_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Version and audit records are immutable' using errcode = '42501';
end;
$$;
create trigger immutable_config before update or delete on furgo_ai.config_versions
  for each row execute function furgo_ai.immutable_record();
create trigger immutable_modes before update or delete on furgo_ai.mode_versions
  for each row execute function furgo_ai.immutable_record();
create trigger immutable_pricing before update or delete on furgo_ai.pricing_versions
  for each row execute function furgo_ai.immutable_record();
create trigger immutable_audit before update or delete on furgo_ai.config_audit
  for each row execute function furgo_ai.immutable_record();

insert into furgo_ai.models values
  ('gpt-6-luna', array['none','low','medium','high','xhigh','max']),
  ('gpt-6.1-terra', array['none','low','medium','high','xhigh','max']);
insert into furgo_ai.services values ('pet_assistant',1),('nutritionist',1);
insert into furgo_ai.config_versions(service_id,version,rollout)
  select service_id,1,'disabled' from furgo_ai.services;
insert into furgo_ai.mode_versions
  (service_id,config_version,mode,model_id,reasoning,display_name,enabled,max_output,min_output)
select s.service_id,1,m.mode,m.model_id,m.reasoning,m.display_name,true,m.max_output,m.min_output
from furgo_ai.services s cross join (values
  ('instant','gpt-6-luna','none','Instant',400,128),
  ('think','gpt-6.1-terra','low','Think',800,256)
) as m(mode,model_id,reasoning,display_name,max_output,min_output);

create function furgo_ai.is_director() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and furgo_registration.current_access_allowed() is true
    and exists (select from public.portal_access p where p.user_id = auth.uid() and p.level = 'director');
$$;
create function furgo_ai.allowed(p_user uuid, p_service text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null
    and furgo_registration.access_allowed(p_user) is true
    and exists (
      select from furgo_ai.services s
      join furgo_ai.config_versions c on (c.service_id,c.version) = (s.service_id,s.active_version)
      where s.service_id = p_service and (
        c.rollout = 'all' or (c.rollout = 'internal' and exists (
          select from public.portal_access p where p.user_id = p_user
        ))
      )
    );
$$;
create function furgo_ai.configuration(p_service text, p_version bigint) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('service',c.service_id,'version',c.version,'rollout',c.rollout,
    'pricing_version',c.pricing_version,'modes',(
      select jsonb_agg(jsonb_build_object('mode',m.mode,'model_id',m.model_id,
        'reasoning',m.reasoning,'display_name',m.display_name,'enabled',m.enabled,
        'max_input',m.max_input,'max_characters',m.max_characters,
        'max_output',m.max_output,'min_output',m.min_output) order by m.mode)
      from furgo_ai.mode_versions m where (m.service_id,m.config_version) = (c.service_id,c.version)
    ))
  from furgo_ai.config_versions c where (c.service_id,c.version) = (p_service,p_version);
$$;

create function public.furgo_ai_management() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if furgo_ai.is_director() is not true then
    raise exception 'Director access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'services',(select jsonb_agg(furgo_ai.configuration(s.service_id,s.active_version) order by s.service_id)
      from furgo_ai.services s),
    'models',(select jsonb_agg(jsonb_build_object('model_id',model_id,'reasoning_settings',reasoning_settings)
      order by model_id) from furgo_ai.models)
  );
end;
$$;

create function public.furgo_ai_configure(
  p_service text, p_expected_version bigint, p_rollout text, p_modes jsonb
) returns bigint language plpgsql security definer set search_path = '' as $$
declare
  old_version bigint;
  new_version bigint;
  old_pricing bigint;
  m jsonb;
  mode_name text;
  model_name text;
  effort text;
  seen text[] := array[]::text[];
begin
  if furgo_ai.is_director() is not true then
    raise exception 'Director access required' using errcode = '42501';
  end if;
  if p_rollout is null or p_rollout not in ('disabled','internal','all')
    or jsonb_typeof(p_modes) is distinct from 'array' then
    raise exception 'Invalid configuration' using errcode = '22023';
  end if;
  if jsonb_array_length(p_modes) <> 2 then
    raise exception 'Exactly two modes required' using errcode = '22023';
  end if;
  select active_version into old_version from furgo_ai.services where service_id = p_service for update;
  if not found then raise exception 'Unknown service' using errcode = '22023'; end if;
  if old_version is distinct from p_expected_version then
    raise exception 'Configuration version changed' using errcode = '40001';
  end if;
  for m in select value from jsonb_array_elements(p_modes) loop
    if jsonb_typeof(m) is distinct from 'object'
      or not (m ?& array['mode','model_id','reasoning','display_name','enabled'])
      or (select count(*) from jsonb_object_keys(m)) <> 5
      or jsonb_typeof(m->'enabled') is distinct from 'boolean'
      or jsonb_typeof(m->'display_name') is distinct from 'string' then
      raise exception 'Invalid mode configuration' using errcode = '22023';
    end if;
    mode_name := m->>'mode'; model_name := m->>'model_id'; effort := m->>'reasoning';
    if mode_name is null or mode_name not in ('instant','think') or mode_name = any(seen)
      or char_length(btrim(m->>'display_name')) not between 1 and 60
      or not exists (select from furgo_ai.models x where x.model_id = model_name and effort = any(x.reasoning_settings)) then
      raise exception 'Invalid mode or model settings' using errcode = '22023';
    end if;
    seen := array_append(seen,mode_name);
  end loop;
  select pricing_version into old_pricing from furgo_ai.config_versions
    where service_id = p_service and version = old_version;
  new_version := old_version + 1;
  insert into furgo_ai.config_versions(service_id,version,rollout,pricing_version,created_by)
    values (p_service,new_version,p_rollout,old_pricing,auth.uid());
  for m in select value from jsonb_array_elements(p_modes) loop
    insert into furgo_ai.mode_versions(service_id,config_version,mode,model_id,reasoning,display_name,enabled,max_output,min_output)
    values (p_service,new_version,m->>'mode',m->>'model_id',m->>'reasoning',btrim(m->>'display_name'),
      (m->>'enabled')::boolean,case m->>'mode' when 'instant' then 400 else 800 end,
      case m->>'mode' when 'instant' then 128 else 256 end);
  end loop;
  update furgo_ai.services set active_version = new_version where service_id = p_service;
  insert into furgo_ai.config_audit(actor,service_id,action,previous_config,new_config,config_version)
  values (auth.uid(),p_service,'configure',furgo_ai.configuration(p_service,old_version),
    furgo_ai.configuration(p_service,new_version),new_version);
  return new_version;
end;
$$;

-- Called with the customer's verified JWT before the trusted backend starts a request.
create function public.furgo_ai_access(p_service text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and furgo_registration.current_access_allowed() is true
    and furgo_ai.allowed(auth.uid(),p_service);
$$;

-- Service-role only. The future backend must verify the customer JWT and call
-- furgo_ai_access with that JWT before calling this RPC with the verified user ID.
create function public.furgo_ai_begin_request(
  p_user uuid, p_service text, p_client_request_id uuid, p_mode text,
  p_fingerprint text, p_parent uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v bigint;
  pricing bigint;
  r furgo_ai.requests%rowtype;
  inserted boolean;
  conversation uuid := gen_random_uuid();
begin
  if p_client_request_id is null or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
    or p_mode is null or p_mode not in ('instant','think') then
    raise exception 'Invalid request identity' using errcode = '22023';
  end if;
  select active_version into v from furgo_ai.services where service_id = p_service for share;
  if not found or furgo_ai.allowed(p_user,p_service) is not true then
    raise exception 'Service access denied' using errcode = '42501';
  end if;
  if not exists (select from furgo_ai.mode_versions where service_id = p_service
    and config_version = v and mode = p_mode and enabled) then
    raise exception 'Mode unavailable' using errcode = '42501';
  end if;
  if p_parent is not null and not exists (select from furgo_ai.requests
    where id = p_parent and user_id = p_user and service_id = p_service and state = 'completed') then
    raise exception 'Invalid continuation' using errcode = '42501';
  end if;
  if p_parent is not null then
    select conversation_id into strict conversation from furgo_ai.requests
      where id = p_parent and user_id = p_user and service_id = p_service;
  end if;
  select pricing_version into pricing from furgo_ai.config_versions where service_id = p_service and version = v;
  insert into furgo_ai.requests(user_id,service_id,client_request_id,conversation_id,mode,config_version,pricing_version,fingerprint,parent_id)
    values (p_user,p_service,p_client_request_id,conversation,p_mode,v,pricing,p_fingerprint,p_parent)
    on conflict (user_id,service_id,client_request_id) do nothing returning * into r;
  inserted := found;
  if inserted and p_parent is null then
    insert into furgo_ai.conversations(id,user_id,service_id) values (conversation,p_user,p_service);
  end if;
  if not inserted then
    select * into strict r from furgo_ai.requests
      where user_id = p_user and service_id = p_service and client_request_id = p_client_request_id;
    if r.fingerprint <> p_fingerprint or r.mode <> p_mode or r.parent_id is distinct from p_parent then
      raise exception 'Request identity reused with different input' using errcode = '23505';
    end if;
  end if;
  return jsonb_build_object('id',r.id,'state',r.state,'created',inserted,'conversation_id',r.conversation_id,'config_version',r.config_version,
    'pricing_version',r.pricing_version,'configuration',furgo_ai.configuration(r.service_id,r.config_version));
end;
$$;

create function public.furgo_ai_transition_request(
  p_user uuid, p_service text, p_id uuid, p_state text,
  p_reservation uuid default null, p_failure text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r furgo_ai.requests%rowtype;
begin
  select * into r from furgo_ai.requests
    where id = p_id and user_id = p_user and service_id = p_service for update;
  if not found then raise exception 'Request unavailable' using errcode = '42501'; end if;
  if p_failure is not null and (p_state <> 'failed' or p_failure not in ('validation','provider','timeout','cancelled','internal')) then
    raise exception 'Invalid failure code' using errcode = '22023';
  end if;
  if r.reservation_id is not null and p_reservation is not null and r.reservation_id <> p_reservation then
    raise exception 'Reservation cannot change' using errcode = '22023';
  end if;
  if r.state = p_state then
    if r.failure_code is distinct from p_failure
      or (p_reservation is not null and r.reservation_id is distinct from p_reservation) then
      raise exception 'Conflicting replay' using errcode = '22023';
    end if;
    return jsonb_build_object('id',r.id,'state',r.state,'replayed',true);
  end if;
  if p_state is null or not (
    (r.state = 'created' and p_state in ('processing','failed')) or
    (r.state = 'processing' and p_state in ('completed','failed','recovery_pending')) or
    (r.state = 'recovery_pending' and p_state in ('completed','failed'))
  ) then raise exception 'Invalid transition' using errcode = '22023'; end if;
  update furgo_ai.requests set state = p_state, reservation_id = coalesce(p_reservation,reservation_id),
    failure_code = p_failure, updated_at = now() where id = r.id;
  return jsonb_build_object('id',r.id,'state',p_state,'replayed',false);
end;
$$;

revoke all on all functions in schema furgo_ai from public, anon, authenticated, service_role;
revoke all on function public.furgo_ai_management(), public.furgo_ai_configure(text,bigint,text,jsonb),
  public.furgo_ai_access(text), public.furgo_ai_begin_request(uuid,text,uuid,text,text,uuid),
  public.furgo_ai_transition_request(uuid,text,uuid,text,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.furgo_ai_management(), public.furgo_ai_configure(text,bigint,text,jsonb),
  public.furgo_ai_access(text) to authenticated;
grant execute on function public.furgo_ai_begin_request(uuid,text,uuid,text,text,uuid),
  public.furgo_ai_transition_request(uuid,text,uuid,text,uuid,text) to service_role;
commit;
