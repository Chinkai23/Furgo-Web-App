begin;

do $preflight$
begin
  if not exists (select from furgo_registration.settings where singleton and enabled is false)
    or to_regprocedure('public.registration_state()') is null
    or to_regprocedure('furgo_registration.registration_state_with_policies()') is null
    or to_regprocedure('furgo_registration.google_mailbox_authoritative(uuid)') is null
    or to_regprocedure('public.record_registration_password(uuid,text)') is null
    or not exists (select from pg_trigger where tgrelid = 'auth.users'::regclass
      and tgname = 'furgo_guard_phone_confirmation' and tgenabled in ('O','A'))
  then
    raise exception 'AUTH-007 requires the active 0169-0174 baseline with enrollment closed';
  end if;
end;
$preflight$;

-- A password record is written only by the registration Edge Function after
-- Auth accepts the password. A native Auth password update alone is insufficient.
create function furgo_registration.password_setup_current(actor uuid, email text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from furgo_registration.password_setup p
    join auth.users u on u.id = p.user_id
    where p.user_id = actor and u.email_confirmed_at is not null
      and nullif(u.encrypted_password,'') is not null
      and lower(p.verified_email) = lower(email)
      and lower(u.email) = lower(email)
  );
$$;
revoke execute on function furgo_registration.password_setup_current(uuid,text)
  from public, anon, authenticated, service_role;

-- Include an existing, interrupted registration before a details save can
-- change the phone or policy receipt. The completion trigger covers any row
-- already at the phone step when this migration is applied.
create function furgo_registration.require_password_for_details()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.completed_at is null and not furgo_registration.password_setup_current(new.user_id,new.email_at_acceptance) then
    raise sqlstate 'PT400' using message = 'Set your password to continue.';
  end if;
  return new;
end;
$$;
create trigger require_password_for_details
before insert or update of email_at_acceptance, pending_phone on furgo_registration.customers
for each row execute function furgo_registration.require_password_for_details();

-- Native Auth phone verification updates completed_at from the existing
-- WhatsApp challenge trigger. Check the password at this final boundary too.
create function furgo_registration.require_password_for_completion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.completed_at is not null and (tg_op = 'INSERT' or old.completed_at is null)
    and not furgo_registration.password_setup_current(new.user_id,new.email_at_acceptance) then
    raise sqlstate 'PT409' using message = 'Set your password before completing registration.';
  end if;
  return new;
end;
$$;
create trigger require_password_for_completion
before insert or update of completed_at on furgo_registration.customers
for each row execute function furgo_registration.require_password_for_completion();

-- Keep the 0172 mailbox guard ahead of state exposure. A trusted Google OAuth
-- session may use the existing password Edge action while registration is open.
create or replace function public.registration_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  state jsonb;
  actor uuid := auth.uid();
begin
  if not furgo_registration.session_mailbox_allowed(actor) then
    return '{"stage":"mailbox_required"}'::jsonb;
  end if;
  state := furgo_registration.registration_state_with_policies();
  if state->>'stage' in ('details','phone') then
    if not furgo_registration.password_setup_current(actor,state->>'email') then
      state := state || '{"stage":"details","passwordIsSet":false}'::jsonb;
    end if;
    if furgo_registration.session_uses_oauth(auth.jwt())
      and furgo_registration.google_mailbox_authoritative(actor) then
      state := state || '{"canSetPassword":true}'::jsonb;
    end if;
  end if;
  if state->>'stage' = 'complete' and furgo_registration.email_link_session() then
    state := state || '{"canSetPassword":true}'::jsonb;
  end if;
  return state || jsonb_build_object('enrollmentEnabled',
    coalesce((select enabled from furgo_registration.settings where singleton),false));
end;
$$;

-- The native Auth API exposes DELETE /user/identities/{id} even when the
-- application has no unlink UI. Deny direct Google unlink for confirmed
-- accounts; leave unconfirmed identity cleanup used by automatic linking
-- intact. Auth user deletion cascades after its parent row is removed.
create function furgo_registration.guard_google_identity_unlink()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.provider = 'google' and exists (
    select 1 from auth.users where id = old.user_id
      and (email_confirmed_at is not null or phone_confirmed_at is not null)
  ) then
    raise sqlstate 'PT403' using message = 'Google identity unlinking is unavailable.';
  end if;
  return old;
end;
$$;
create trigger furgo_guard_google_identity_unlink before delete on auth.identities
for each row when (old.provider = 'google') execute function furgo_registration.guard_google_identity_unlink();

revoke execute on function furgo_registration.require_password_for_details(),
  furgo_registration.require_password_for_completion(),
  furgo_registration.guard_google_identity_unlink()
  from public, anon, authenticated, service_role;

notify pgrst, 'reload schema';
commit;
