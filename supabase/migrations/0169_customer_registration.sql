begin;

create schema furgo_registration;
revoke all on schema furgo_registration from public;
grant usage on schema furgo_registration to authenticated;

create table furgo_registration.settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  policy_version text,
  terms_url text check (terms_url ~ '^https://[^/[:space:]@]+(/[^[:space:]]*)?$'),
  privacy_url text check (privacy_url ~ '^https://[^/[:space:]@]+(/[^[:space:]]*)?$'),
  captcha_site_key text,
  whatsapp_monthly_budget_minor integer not null default 0 check (whatsapp_monthly_budget_minor >= 0),
  whatsapp_max_cost_minor integer not null default 0 check (whatsapp_max_cost_minor >= 0),
  check (not enabled or (nullif(policy_version, '') is not null and terms_url is not null and
    privacy_url is not null and nullif(captcha_site_key, '') is not null and whatsapp_max_cost_minor > 0
    and whatsapp_monthly_budget_minor >= whatsapp_max_cost_minor))
);
insert into furgo_registration.settings default values;

-- Confirmed existing accounts retain their established access. Legacy profile phone
-- strings were self-reported and confer no verification or claim on the number.
create table furgo_registration.legacy_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade
);
insert into furgo_registration.legacy_accounts
-- Freeze the candidate boundary ahead of deployment, including confirmation time.
-- An Auth row created or first confirmed during the rollout cannot gain legacy access.
select id from auth.users
where created_at < timestamptz '2026-12-04 07:00:00+00'
  and (email_confirmed_at < timestamptz '2026-12-04 07:00:00+00'
    or phone_confirmed_at < timestamptz '2026-12-04 07:00:00+00');

create table furgo_registration.password_setup (
  user_id uuid primary key references auth.users(id) on delete cascade,
  verified_email text not null,
  set_at timestamptz not null
);

create table furgo_registration.customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_at_acceptance text not null,
  policy_version text not null,
  terms_url text not null,
  privacy_url text not null,
  accepted_at timestamptz not null,
  pending_phone text not null check (pending_phone ~ '^\+601(1[0-9]{8}|[02-9][0-9]{7})$'),
  verified_phone text unique,
  completed_at timestamptz,
  send_permit_until timestamptz,
  dispatch_id uuid,
  delivery_hook_id text,
  dispatch_at timestamptz,
  envelope text,
  native_sent_at timestamptz,
  attempts integer not null default 0 check (attempts between 0 and 5),
  permit_verification boolean not null default false,
  check ((completed_at is null) = (verified_phone is null))
);

create table furgo_registration.deliveries (
  channel text not null check (channel in ('email','whatsapp')),
  event_id text not null,
  recipient text not null,
  sent_at timestamptz not null,
  user_id uuid,
  is_verification boolean not null,
  cost_minor integer not null default 0,
  provider_id text unique,
  delivery_status text,
  primary key (channel, event_id, recipient)
);
create index registration_deliveries_time on furgo_registration.deliveries(channel, sent_at);
create index registration_deliveries_recipient on furgo_registration.deliveries(channel, recipient, sent_at);
create index registration_deliveries_actor on furgo_registration.deliveries(channel, user_id, sent_at);

alter table furgo_registration.settings enable row level security;
alter table furgo_registration.legacy_accounts enable row level security;
alter table furgo_registration.customers enable row level security;
alter table furgo_registration.password_setup enable row level security;
alter table furgo_registration.deliveries enable row level security;

create function furgo_registration.has_staff_access(actor uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.user_roles where user_id = actor and role::text in ('admin','staff','driver'))
      or exists (select from public.portal_access where user_id = actor)
      or exists (select from public.marketplace_supplier_access where supplier_user_id = actor)
      or exists (
        select from public.marketplace_seller_users member join public.marketplace_seller_profiles seller
          on seller.id = member.seller_id
        where member.user_id = actor and seller.deleted_at is null
      );
$$;

create function furgo_registration.access_allowed(actor uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from auth.users u
    left join furgo_registration.customers r on r.user_id = u.id
    left join furgo_registration.legacy_accounts l on l.user_id = u.id
    where u.id = actor
      and (u.banned_until is null or u.banned_until <= statement_timestamp())
      and not exists (select from public.account_controls c where c.user_id = actor and c.status = 'blacklisted')
      and (
        furgo_registration.has_staff_access(actor)
        or (l.user_id is not null and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null))
        or (r.completed_at is not null and r.accepted_at is not null and u.email_confirmed_at is not null
            and nullif(u.email,'') is not null and u.phone_confirmed_at is not null
            and ltrim(u.phone,'+') = ltrim(r.verified_phone,'+'))
      )
  );
$$;

-- No actor argument is exposed to callers. Used by Storage and Realtime policies.
create function furgo_registration.current_access_allowed()
returns boolean language sql stable security definer set search_path = '' as $$
  select furgo_registration.access_allowed(auth.uid());
$$;

create function furgo_registration.email_link_session()
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) method
    where method->>'method' in ('otp','magiclink','email/signup','recovery')
  );
$$;

create function public.registration_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enabled', enabled, 'policyVersion', policy_version, 'termsUrl', terms_url,
    'privacyUrl', privacy_url, 'captchaSiteKey', captcha_site_key) from furgo_registration.settings;
$$;

create function public.registration_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  account auth.users%rowtype;
  registration furgo_registration.customers%rowtype;
  google_name text;
  google_verified boolean;
  oauth_session boolean := coalesce(auth.jwt()->'amr','[]'::jsonb) @> '[{"method":"oauth"}]'::jsonb;
  staff boolean;
begin
  select * into account from auth.users where id = actor;
  if not found then return jsonb_build_object('stage','email'); end if;
  if account.banned_until > statement_timestamp() or exists (
    select from public.account_controls where user_id = actor and status = 'blacklisted'
  ) then return jsonb_build_object('stage','blocked'); end if;
  staff := furgo_registration.has_staff_access(actor);
  if furgo_registration.access_allowed(actor) then
    select * into registration from furgo_registration.customers where user_id = actor;
    return jsonb_build_object('stage','complete','staff',staff,'phoneVerified',account.phone_confirmed_at is not null,
      'emailVerified',account.email_confirmed_at is not null,'completedAt',registration.completed_at,
      'email',account.email,'managed',registration.user_id is not null,
      'canSetPassword',registration.user_id is not null and furgo_registration.email_link_session(),
      'passwordIsSet',exists(select from furgo_registration.password_setup where user_id = actor));
  end if;
  if account.email_confirmed_at is null or nullif(account.email, '') is null then
    return jsonb_build_object('stage','unverified');
  end if;
  select true, coalesce(i.identity_data->>'full_name',i.identity_data->>'name')
    into google_verified, google_name
    from auth.identities i where i.user_id = actor and i.provider = 'google'
      and i.identity_data->>'email_verified' = 'true'
      and lower(i.identity_data->>'email') = lower(account.email);
  -- A new Google identity without verified email cannot enter the email route
  -- solely on its provider session. A genuine email identity can use that route.
  if google_verified is not true and (
    not exists (select from auth.identities where user_id = actor and provider = 'email')
    or oauth_session
  ) then return jsonb_build_object('stage','unverified'); end if;
  select * into registration from furgo_registration.customers where user_id = actor;
  return jsonb_build_object(
    'stage',case when registration.completed_at is not null then 'blocked'
      when lower(registration.email_at_acceptance) = lower(account.email) then 'phone' else 'details' end,
    'email',account.email,'name',coalesce(nullif((select display_name from public.profiles where id = actor),''),google_name,''),
    'google',oauth_session and coalesce(google_verified,false),'phone',registration.pending_phone,
    'canSetPassword',not oauth_session and furgo_registration.email_link_session(),
    'passwordIsSet',exists(select from furgo_registration.password_setup where user_id = actor
      and lower(verified_email) = lower(account.email)),
    'deliveryStatus',(select d.delivery_status from furgo_registration.deliveries d
      where d.channel = 'whatsapp' and d.event_id = registration.delivery_hook_id),
    'expiresAt',registration.native_sent_at + interval '5 minutes',
    'resendAt',registration.dispatch_at + interval '60 seconds',
    'attemptsLeft',5 - coalesce(registration.attempts,0)
  );
end;
$$;

create function public.save_registration_details(
  full_name text, phone text, accepted boolean, accepted_policy_version text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  state jsonb := public.registration_state();
  settings furgo_registration.settings%rowtype;
  prior furgo_registration.customers%rowtype;
begin
  select * into settings from furgo_registration.settings;
  if not settings.enabled then raise sqlstate 'PT503' using message = 'Registration is temporarily unavailable.'; end if;
  if state->>'stage' not in ('details','phone') then
    raise sqlstate 'PT403' using message = 'Sign in with a verified email to continue.';
  end if;
  if accepted is distinct from true or accepted_policy_version is distinct from settings.policy_version then
    raise sqlstate 'PT400' using message = 'Accept the current terms and privacy policy to continue.';
  end if;
  if full_name is null or char_length(btrim(full_name)) not between 1 and 100 then
    raise sqlstate 'PT400' using message = 'Enter your name.';
  end if;
  if phone is null or phone !~ '^\+601(1[0-9]{8}|[02-9][0-9]{7})$' then
    raise sqlstate 'PT400' using message = 'Enter a valid Malaysian mobile number.';
  end if;
  if exists (select from auth.users u where u.id <> actor and u.phone_confirmed_at is not null
      and u.phone in (save_registration_details.phone,ltrim(save_registration_details.phone,'+'))) then
    raise sqlstate 'PT409' using message = 'This phone number cannot be used. Sign in to your existing account or contact Furgo Support.';
  end if;
  -- Serialize saves before the first row exists as well as on later edits.
  perform pg_advisory_xact_lock(hashtextextended('furgo-registration:' || actor::text,0));
  select * into prior from furgo_registration.customers where user_id = actor for update;
  if prior.completed_at is not null then return public.registration_state(); end if;
  if prior.user_id is null and (state->>'google')::boolean is not true and not exists (
    select from furgo_registration.password_setup where user_id = actor
      and lower(verified_email) = lower(state->>'email')
  ) then raise sqlstate 'PT400' using message = 'Set your password to continue.'; end if;
  if prior.user_id is null and not (
    furgo_registration.email_link_session()
    or ((state->>'google')::boolean and
      coalesce(auth.jwt()->'amr','[]'::jsonb) @> '[{"method":"oauth"}]'::jsonb)
  ) then raise sqlstate 'PT403' using message = 'Open a fresh email confirmation link or sign in with Google to continue.'; end if;
  if prior.user_id is null then
    insert into furgo_registration.customers (
      user_id,email_at_acceptance,policy_version,terms_url,privacy_url,accepted_at,pending_phone
    ) values (actor,state->>'email',settings.policy_version,settings.terms_url,settings.privacy_url,clock_timestamp(),phone);
  else
    update furgo_registration.customers
    set email_at_acceptance = state->>'email', policy_version = settings.policy_version,
      terms_url = settings.terms_url, privacy_url = settings.privacy_url, accepted_at = clock_timestamp(),
      pending_phone = phone,
      send_permit_until = null,
      envelope = case when prior.pending_phone = phone then envelope end,
      native_sent_at = case when prior.pending_phone = phone then native_sent_at end,
      permit_verification = prior.pending_phone = phone and permit_verification
    where user_id = actor;
  end if;
  update public.profiles set display_name = btrim(full_name), updated_at = clock_timestamp() where id = actor;
  return public.registration_state();
end;
$$;

-- Prevent a password planted through direct signup from issuing a session when
-- the email owner verifies. Email-link and Google sessions can set up the account.
create function public.furgo_registration_access_token(event jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := (event->>'user_id')::uuid;
begin
  if event->>'authentication_method' = 'password' and not (
    furgo_registration.has_staff_access(actor)
    or exists(select from furgo_registration.legacy_accounts where user_id = actor)
    or exists (
      select from furgo_registration.customers r join auth.users u on u.id = r.user_id
        join furgo_registration.password_setup p on p.user_id = r.user_id
      where r.user_id = actor and u.email_confirmed_at is not null
        and (r.completed_at is not null or lower(u.email) = lower(r.email_at_acceptance))
    )
  ) then
    return jsonb_build_object('error',jsonb_build_object('http_code',403,
      'message','Continue using an email confirmation link or Google.'));
  end if;
  return event;
end;
$$;
revoke execute on function public.furgo_registration_access_token(jsonb) from public, anon, authenticated, service_role;
do $$ begin
  if exists (select from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.furgo_registration_access_token(jsonb) to supabase_auth_admin;
  end if;
end $$;

-- Keep creating the shared profile, role and account records. New accounts
-- only receive a contact phone when Auth already considers it confirmed.
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email, phone_e164)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name',new.raw_user_meta_data->>'full_name',''),
    new.email, case when new.phone_confirmed_at is not null and nullif(new.phone,'') is not null
      then '+' || ltrim(new.phone,'+') end)
  on conflict (id) do update set display_name = excluded.display_name, email = excluded.email,
    phone_e164 = coalesce(excluded.phone_e164,public.profiles.phone_e164), updated_at = clock_timestamp();

  insert into public.user_roles(user_id,role) values(new.id,'customer') on conflict(user_id,role) do nothing;
  insert into public.account_controls(user_id) values(new.id) on conflict(user_id) do nothing;
  return new;
end;
$$;

-- Keep verified contact sync from Auth while preserving historical contact data
-- already in profiles. User-editable metadata no longer changes stored contacts.
create function furgo_registration.sync_contact()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email,
    phone_e164 = case when new.phone_confirmed_at is not null and nullif(new.phone,'') is not null
      then '+' || ltrim(new.phone,'+') else phone_e164 end,
    updated_at = clock_timestamp()
  where id = new.id;
  return new;
end;
$$;
drop trigger on_auth_user_contact_updated on auth.users;
create trigger on_auth_user_contact_updated after update of email, phone, phone_confirmed_at on auth.users
for each row execute function furgo_registration.sync_contact();

-- The native phone verification endpoint is publicly reachable. Even a correct
-- native OTP cannot finish registration without a validated delivery challenge.
create function furgo_registration.guard_phone_confirmation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r furgo_registration.customers%rowtype;
  current_time_value timestamptz := clock_timestamp();
begin
  select * into r from furgo_registration.customers where user_id = old.id for update;
  if not found then
    if furgo_registration.access_allowed(old.id) then return new; end if;
    if new.phone is distinct from old.phone or new.phone_confirmed_at is distinct from old.phone_confirmed_at
      or (new.phone_change_sent_at is distinct from old.phone_change_sent_at and new.phone_change_sent_at is not null) then
      raise exception 'A registration phone challenge is required.';
    end if;
    return new;
  end if;
  if new.phone is distinct from old.phone or new.phone_confirmed_at is distinct from old.phone_confirmed_at then
    if r.completed_at is not null or not r.permit_verification or r.envelope is null
      or r.native_sent_at is null or r.native_sent_at <= current_time_value - interval '5 minutes'
      or r.native_sent_at is distinct from old.phone_change_sent_at
      or new.phone_confirmed_at is null or new.email_confirmed_at is null
      or lower(new.email) is distinct from lower(r.email_at_acceptance)
      or ltrim(new.phone,'+') is distinct from ltrim(r.pending_phone,'+')
      or exists (select from public.account_controls where user_id = old.id and status = 'blacklisted') then
      raise exception 'A registration phone challenge is required.';
    end if;
    update furgo_registration.customers set verified_phone = r.pending_phone, completed_at = current_time_value,
      envelope = null, send_permit_until = null, permit_verification = false where user_id = old.id;
  elsif new.phone_change_sent_at is distinct from old.phone_change_sent_at and new.phone_change_sent_at is not null then
    if r.completed_at is not null or r.envelope is null or r.native_sent_at is not null
      or r.dispatch_at <= current_time_value - interval '60 seconds'
      or new.phone_change_sent_at < r.dispatch_at - interval '60 seconds'
      or ltrim(new.phone_change,'+') is distinct from ltrim(r.pending_phone,'+') then
      raise exception 'A registration phone delivery is required.';
    end if;
    update furgo_registration.customers set native_sent_at = new.phone_change_sent_at where user_id = old.id;
  end if;
  return new;
end;
$$;
create trigger furgo_guard_phone_confirmation before update of phone, phone_confirmed_at, phone_change_sent_at
on auth.users for each row execute function furgo_registration.guard_phone_confirmation();

-- PostgREST covers RPCs and views, including legacy SECURITY DEFINER entry points.
-- The restrictive policies also cover API surfaces that do not use PostgREST.
create function public.furgo_registration_pre_request()
returns void language plpgsql stable security invoker set search_path = '' as $$
begin
  -- Resolve the private helper only after ruling out API roles without access
  -- to its schema. PostgreSQL can resolve names before evaluating a boolean AND.
  if current_user <> 'authenticated' then
    return;
  end if;
  if not furgo_registration.current_access_allowed()
    and coalesce(current_setting('request.path',true),'') not in (
      '/rpc/registration_settings','/rpc/registration_state','/rpc/save_registration_details'
    ) then
    raise sqlstate 'PT403' using message = 'Complete your Furgo registration before accessing this resource.';
  end if;
end;
$$;

do $$
declare target record;
begin
  if exists (
    select from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
      cross join lateral unnest(s.setconfig) option
    where r.rolname = 'authenticator' and option like 'pgrst.db_pre_request=%'
  ) then raise exception 'An existing PostgREST pre-request hook must be composed before installing registration.'; end if;
  if exists (select from pg_roles where rolname = 'authenticator') then
    alter role authenticator set pgrst.db_pre_request = 'public.furgo_registration_pre_request';
  end if;
  for target in
    select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r','p') and c.relrowsecurity
      and (n.nspname = 'public' or (n.nspname = 'storage' and c.relname = 'objects')
        or (n.nspname = 'realtime' and c.relname = 'messages'))
  loop
    execute format('create policy furgo_registration_required on %I.%I as restrictive for all to authenticated
      using ((select furgo_registration.current_access_allowed()))
      with check ((select furgo_registration.current_access_allowed()))',target.nspname,target.relname);
  end loop;
end;
$$;

revoke execute on all functions in schema furgo_registration from public, anon, authenticated;
grant execute on function furgo_registration.current_access_allowed() to authenticated;
revoke execute on function public.registration_settings(), public.registration_state(),
  public.save_registration_details(text,text,boolean,text), public.furgo_registration_pre_request()
  from public, anon, authenticated;
grant execute on function public.registration_settings(), public.furgo_registration_pre_request() to anon, authenticated, service_role;
grant execute on function public.registration_state(), public.save_registration_details(text,text,boolean,text) to authenticated;
notify pgrst, 'reload config';
notify pgrst, 'reload schema';

commit;
