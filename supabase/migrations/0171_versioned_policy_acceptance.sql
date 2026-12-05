begin;

-- Abort before any change unless the expected 0169/0170 registration baseline
-- is present and no form of 0171 has been installed.
do $preflight$
begin
  if to_regclass('furgo_registration.settings') is null
    or to_regclass('furgo_registration.customers') is null
    or to_regclass('furgo_registration.deliveries') is null
    or to_regprocedure('public.registration_state()') is null
    or to_regprocedure('public.save_registration_details(text,text,boolean,text)') is null
    or to_regprocedure('public.registration_settings()') is null
    or to_regprocedure('public.arm_registration_phone(uuid)') is null
    or to_regprocedure('public.reserve_registration_whatsapp(uuid,text,text,uuid,text)') is null
    or to_regprocedure('public.begin_registration_phone_attempt(uuid)') is null
    or to_regprocedure('public.permit_registration_phone_confirmation(uuid,uuid)') is null
    or to_regprocedure('public.record_registration_password(uuid,text)') is null
    or to_regprocedure('furgo_registration.reserve_delivery(text,text,text[],boolean,uuid)') is null
    or not exists (select from pg_trigger where tgrelid = 'auth.users'::regclass
      and tgname = 'furgo_guard_phone_confirmation' and tgenabled in ('O','A'))
  then
    raise exception '0171 requires the complete 0169 and 0170 registration baseline';
  end if;
  if (select count(*) from furgo_registration.settings) <> 1
    or not exists (select from furgo_registration.settings where singleton)
    or not exists (select from pg_class where oid = 'furgo_registration.customers'::regclass and relrowsecurity)
  then
    raise exception '0171 registration settings or customer RLS baseline differs; inspect before applying';
  end if;
  if to_regclass('furgo_registration.policy_acceptances') is not null
    or to_regprocedure('public.save_registration_details(text,text,boolean,text,text)') is not null
    or to_regprocedure('public.save_registration_details(text,text,boolean,text,text,boolean)') is not null
    or to_regprocedure('public.policy_acceptance_status()') is not null
    or to_regprocedure('public.accept_current_policies(boolean,text,text)') is not null
    or to_regprocedure('furgo_registration.registration_state()') is not null
    or to_regprocedure('furgo_registration.record_policy_acceptance(boolean,text,text)') is not null
    or exists (select from information_schema.columns where table_schema = 'furgo_registration'
      and ((table_name = 'settings' and column_name in
        ('terms_version','privacy_policy_version','required_terms_version','policy_published',
          'terms_effective_date','terms_updated_date','privacy_effective_date','privacy_updated_date'))
        or (table_name = 'customers' and column_name = 'age_18_confirmed_at')))
    or exists (select from pg_trigger where tgrelid = 'furgo_registration.customers'::regclass
      and tgname = 'require_policy_acceptance_for_completion')
  then
    raise exception '0171 or a conflicting policy acceptance variant already exists; prepare a forward migration';
  end if;
end;
$preflight$;

-- Publishing the legal content is a separate operator decision. Pause new
-- enrollment until the approved version pair is set in the existing settings.
alter table furgo_registration.settings
  add column terms_version text check (terms_version ~ '^[0-9]+([.][0-9]+)+$'),
  add column privacy_policy_version text check (privacy_policy_version ~ '^[0-9]+([.][0-9]+)+$'),
  add column required_terms_version text,
  add column terms_effective_date date,
  add column terms_updated_date date,
  add column privacy_effective_date date,
  add column privacy_updated_date date,
  add column policy_published boolean not null default false;
update furgo_registration.settings set enabled = false where enabled;
update furgo_registration.settings set policy_version = '1.0',
  terms_version = '1.0', privacy_policy_version = '1.0',
  terms_effective_date = date '2026-12-12', terms_updated_date = date '2026-12-12',
  privacy_effective_date = date '2026-12-12', privacy_updated_date = date '2026-12-12',
  required_terms_version = null, policy_published = false,
  terms_url = 'https://furgo.app/#terms?version=1.0',
  privacy_url = 'https://furgo.app/#privacy?version=1.0'
where singleton;
alter table furgo_registration.settings
  add constraint registration_policy_version_pair
    check ((terms_version is null) = (privacy_policy_version is null)),
  add constraint registration_policy_versions_required
    check (not enabled or (terms_version is not null and policy_published
      and terms_effective_date <= current_date and privacy_effective_date <= current_date)),
  add constraint registration_required_terms_version
    check (required_terms_version is null or
      (terms_version is not null and required_terms_version = terms_version));

alter table furgo_registration.customers add column age_18_confirmed_at timestamptz;

create table furgo_registration.policy_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null check (terms_version ~ '^[0-9]+([.][0-9]+)+$'),
  privacy_policy_version text not null check (privacy_policy_version ~ '^[0-9]+([.][0-9]+)+$'),
  terms_accepted_at timestamptz not null,
  privacy_acknowledged_at timestamptz not null,
  primary key (user_id, terms_version, privacy_policy_version)
);
alter table furgo_registration.policy_acceptances enable row level security;
revoke all on furgo_registration.policy_acceptances from public, anon, authenticated, service_role;

-- Keep the existing detail validation, phone state and password setup logic.
-- Move the old signature off the public API before exposing its replacement.
alter function public.registration_state() set schema furgo_registration;
alter function public.save_registration_details(text,text,boolean,text) set schema furgo_registration;
revoke execute on function furgo_registration.registration_state(),
  furgo_registration.save_registration_details(text,text,boolean,text)
  from public, anon, authenticated, service_role;

create or replace function public.registration_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enabled', enabled, 'policyVersion', policy_version,
    'termsUrl', terms_url, 'privacyUrl', privacy_url, 'captchaSiteKey', captcha_site_key,
    'termsVersion', terms_version, 'privacyPolicyVersion', privacy_policy_version,
    'policyPublished', policy_published,
    'termsEffectiveDate', terms_effective_date, 'termsUpdatedDate', terms_updated_date,
    'privacyEffectiveDate', privacy_effective_date, 'privacyUpdatedDate', privacy_updated_date)
  from furgo_registration.settings;
$$;

create function furgo_registration.has_current_policy_acceptance(actor uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select from furgo_registration.settings s
    join furgo_registration.policy_acceptances a
      on a.terms_version = s.terms_version and a.privacy_policy_version = s.privacy_policy_version
    where s.singleton and a.user_id = actor
  );
$$;

create function public.registration_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare state jsonb := furgo_registration.registration_state();
begin
  if state->>'stage' = 'phone' and (not furgo_registration.has_current_policy_acceptance(auth.uid()) or not exists (
    select from furgo_registration.customers where user_id = auth.uid() and age_18_confirmed_at is not null
  )) then
    return state || '{"stage":"details"}'::jsonb;
  end if;
  return state;
end;
$$;

-- The calling public functions check eligibility. The recorder accepts no
-- identity or timestamp from clients and serializes with settings changes.
create function furgo_registration.record_policy_acceptance(
  accepted boolean, accepted_terms_version text, acknowledged_privacy_policy_version text
) returns void language plpgsql set search_path = '' as $$
declare
  actor uuid := auth.uid();
  settings furgo_registration.settings%rowtype;
  accepted_at timestamptz;
begin
  if actor is null then raise sqlstate 'PT403' using message = 'Sign in to continue.'; end if;
  if accepted is distinct from true then
    raise sqlstate 'PT400' using message = 'Accept the Terms of Service and acknowledge the Privacy Policy to continue.';
  end if;
  select * into settings from furgo_registration.settings where singleton for share;
  if settings.terms_version is null or settings.policy_published is not true
    or settings.terms_effective_date > current_date or settings.privacy_effective_date > current_date then
    raise sqlstate 'PT503' using message = 'The registration policies are temporarily unavailable.';
  end if;
  if accepted_terms_version is distinct from settings.terms_version
      or acknowledged_privacy_policy_version is distinct from settings.privacy_policy_version then
    raise sqlstate 'PT409' using message = 'The registration policies have changed.';
  end if;
  accepted_at := clock_timestamp();
  insert into furgo_registration.policy_acceptances
    (user_id, terms_version, privacy_policy_version, terms_accepted_at, privacy_acknowledged_at)
  values (actor, settings.terms_version, settings.privacy_policy_version, accepted_at, accepted_at)
  on conflict (user_id, terms_version, privacy_policy_version) do nothing;
end;
$$;

create function public.save_registration_details(
  full_name text, phone text, accepted boolean, accepted_terms_version text,
  acknowledged_privacy_policy_version text, confirmed_age_18 boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  prior furgo_registration.customers%rowtype;
  state jsonb;
  enrollment_enabled boolean;
  internal_version text;
begin
  if actor is null then raise sqlstate 'PT403' using message = 'Sign in to continue.'; end if;
  if confirmed_age_18 is distinct from true then
    raise sqlstate 'PT400' using message = 'Confirm that you are 18 years of age or older to continue.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('furgo-registration:' || actor::text,0));
  select * into prior from furgo_registration.customers where user_id = actor for update;
  state := public.registration_state();
  if state->>'stage' = 'complete' and prior.completed_at is not null and accepted is true and exists (
    select from furgo_registration.policy_acceptances a where a.user_id = actor
      and a.terms_version = accepted_terms_version and a.privacy_policy_version = acknowledged_privacy_policy_version
  ) then return state; end if;
  if state->>'stage' not in ('details','phone') then
    raise sqlstate 'PT403' using message = 'Sign in with a verified email to continue.';
  end if;
  select enabled, policy_version into enrollment_enabled, internal_version
    from furgo_registration.settings where singleton for share;
  if enrollment_enabled is not true then
    raise sqlstate 'PT503' using message = 'Registration is temporarily unavailable.';
  end if;

  -- The receipt and details commit or roll back together. The eligibility and
  -- password checks inside the original function still apply.
  perform furgo_registration.record_policy_acceptance(
    accepted, accepted_terms_version, acknowledged_privacy_policy_version);
  if state->>'stage' = 'phone' and btrim(full_name) = state->>'name' and phone = prior.pending_phone
      and prior.policy_version = internal_version then
    return state;
  end if;
  perform furgo_registration.save_registration_details(full_name, phone, accepted, internal_version);
  update furgo_registration.customers set age_18_confirmed_at = clock_timestamp()
    where user_id = actor and age_18_confirmed_at is null;
  return public.registration_state();
end;
$$;

-- The existing Auth phone-confirmation trigger writes completed_at in the same
-- transaction that verifies the phone. Require the current receipt at that
-- boundary, including for enrollment started before this migration.
create function furgo_registration.require_policy_acceptance_for_completion()
returns trigger language plpgsql security definer set search_path = '' as $$
declare enrollment_enabled boolean;
begin
  if new.completed_at is not null and (tg_op = 'INSERT' or old.completed_at is null) then
    select enabled into enrollment_enabled from furgo_registration.settings where singleton for share;
    if enrollment_enabled is not true then
      raise sqlstate 'PT503' using message = 'Registration is temporarily unavailable.';
    end if;
    if not furgo_registration.has_current_policy_acceptance(new.user_id) then
      raise sqlstate 'PT409' using message = 'Accept the current policies before completing registration.';
    end if;
    if new.age_18_confirmed_at is null then
      raise sqlstate 'PT409' using message = 'Confirm that you are 18 years of age or older before completing registration.';
    end if;
  end if;
  return new;
end;
$$;
create trigger require_policy_acceptance_for_completion
before insert or update of completed_at on furgo_registration.customers
for each row execute function furgo_registration.require_policy_acceptance_for_completion();

-- Existing users can check their own status, and an approved future UI may
-- use the explicit-acceptance endpoint without changing their login access.
create function public.policy_acceptance_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'currentTermsVersion', s.terms_version,
    'requiredTermsVersion', s.required_terms_version,
    'acceptedCurrentTerms', exists (
      select from furgo_registration.policy_acceptances a
      where a.user_id = auth.uid() and a.terms_version = s.terms_version
    ),
    'needsTermsAcceptance', s.required_terms_version is not null and not exists (
      select from furgo_registration.policy_acceptances a
      where a.user_id = auth.uid() and a.terms_version = s.required_terms_version
    )
  )
  from furgo_registration.settings s where s.singleton and auth.uid() is not null;
$$;

create function public.accept_current_policies(
  accepted boolean, accepted_terms_version text, acknowledged_privacy_policy_version text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Complete your Furgo registration before using this resource.';
  end if;
  perform furgo_registration.record_policy_acceptance(
    accepted, accepted_terms_version, acknowledged_privacy_policy_version);
end;
$$;

revoke execute on function furgo_registration.has_current_policy_acceptance(uuid),
  furgo_registration.record_policy_acceptance(boolean,text,text),
  furgo_registration.require_policy_acceptance_for_completion()
  from public, anon, authenticated, service_role;
revoke execute on function public.registration_state(),
  public.save_registration_details(text,text,boolean,text,text,boolean), public.policy_acceptance_status(),
  public.accept_current_policies(boolean,text,text)
  from public, anon, authenticated, service_role;
grant execute on function public.registration_state(),
  public.save_registration_details(text,text,boolean,text,text,boolean), public.policy_acceptance_status(),
  public.accept_current_policies(boolean,text,text) to authenticated;

notify pgrst, 'reload schema';

commit;
