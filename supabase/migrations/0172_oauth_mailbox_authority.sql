begin;

update furgo_registration.settings set enabled = false where enabled;

create function furgo_registration.google_identity_controls_email(identity_data jsonb, email text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    lower(identity_data->>'email') = lower(email)
    and identity_data->'email_verified' = 'true'::jsonb
    and (lower(email) like '%@gmail.com' or (
      jsonb_typeof(identity_data #> '{custom_claims,hd}') = 'string'
      and nullif(btrim(identity_data #>> '{custom_claims,hd}'),'') is not null
    )), false);
$$;

-- Native automatic linking can commit before the token hook. Reject new
-- associations to a confirmed account unless Google controls its mailbox.
create function furgo_registration.guard_google_identity_link()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select from auth.users account
    where account.id = new.user_id and (account.email_confirmed_at is not null
      or account.phone_confirmed_at is not null or furgo_registration.has_staff_access(account.id))
      and not furgo_registration.google_identity_controls_email(new.identity_data, account.email)
  ) then
    raise sqlstate 'PT403' using message = 'Use an email sign-in link to verify current access to this mailbox.';
  end if;
  return new;
end;
$$;
create trigger furgo_guard_google_identity_link before insert on auth.identities
for each row when (new.provider = 'google') execute function furgo_registration.guard_google_identity_link();

-- Check the current provider data for every OAuth session, including accounts
-- with old associations and accounts whose Google email authority has changed.
create function furgo_registration.google_mailbox_authoritative(actor uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from auth.users u
    join auth.identities i on i.user_id = u.id and i.provider = 'google'
    where u.id = actor and u.email_confirmed_at is not null and nullif(u.email,'') is not null
    group by u.id,u.email
    -- The token hook has no identity ID. All Google identities on the account
    -- must satisfy this check so a second identity cannot borrow the first's proof.
    having bool_and(furgo_registration.google_identity_controls_email(i.identity_data,u.email))
  )
  and not exists (
    select from auth.identities i where i.user_id = actor and i.provider not in ('google','email','phone')
  );
$$;

create function furgo_registration.session_uses_oauth(claims jsonb)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(claims->'amr','[]'::jsonb) @> '[{"method":"oauth"}]'::jsonb
    or coalesce(claims->'amr','[]'::jsonb) @> '["oauth"]'::jsonb
    or exists (
      select from auth.mfa_amr_claims a
      where a.session_id = nullif(claims->>'session_id','')::uuid
        and a.authentication_method = 'oauth'
    );
$$;

create function furgo_registration.session_mailbox_allowed(actor uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not furgo_registration.session_uses_oauth(auth.jwt())
    or (coalesce(auth.jwt()->'furgo_google_mailbox_authorized','false'::jsonb) = 'true'::jsonb
        and furgo_registration.google_mailbox_authoritative(actor));
$$;

create or replace function furgo_registration.current_access_allowed()
returns boolean language sql stable security definer set search_path = '' as $$
  select furgo_registration.session_mailbox_allowed(auth.uid())
     and furgo_registration.access_allowed(auth.uid());
$$;

create or replace function public.furgo_registration_access_token(event jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := (event->>'user_id')::uuid;
  method text := trim(both '"' from event->>'authentication_method');
  oauth boolean := method = 'oauth' or furgo_registration.session_uses_oauth(event->'claims');
begin
  if oauth and not furgo_registration.google_mailbox_authoritative(actor) then
    return jsonb_build_object('error',jsonb_build_object('http_code',403,
      'message','Use an email sign-in link to verify current access to this mailbox.'));
  end if;
  if method = 'password' and not (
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
  if oauth then
    event := jsonb_set(event,'{claims,furgo_google_mailbox_authorized}','true'::jsonb);
  end if;
  return event;
end;
$$;

-- The previous wrapper still performs current terms and age checks. Apply the
-- mailbox guard before it can return an existing customer or staff profile.
alter function public.registration_state() rename to registration_state_with_policies;
alter function public.registration_state_with_policies() set schema furgo_registration;
revoke execute on function furgo_registration.registration_state_with_policies()
  from public, anon, authenticated, service_role;

create function public.registration_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare state jsonb;
begin
  if not furgo_registration.session_mailbox_allowed(auth.uid()) then
    return '{"stage":"mailbox_required"}'::jsonb;
  end if;
  state := furgo_registration.registration_state_with_policies();
  if state->>'stage' = 'complete' and furgo_registration.email_link_session() then
    state := state || '{"canSetPassword":true}'::jsonb;
  end if;
  return state || jsonb_build_object('enrollmentEnabled',
    coalesce((select enabled from furgo_registration.settings where singleton),false));
end;
$$;

revoke execute on function furgo_registration.google_identity_controls_email(jsonb,text),
  furgo_registration.guard_google_identity_link(), furgo_registration.google_mailbox_authoritative(uuid),
  furgo_registration.session_uses_oauth(jsonb), furgo_registration.session_mailbox_allowed(uuid)
  from public, anon, authenticated, service_role;
revoke execute on function public.registration_state() from public, anon, authenticated, service_role;
grant execute on function public.registration_state() to authenticated;

notify pgrst, 'reload schema';

commit;
