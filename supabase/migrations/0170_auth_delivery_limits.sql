begin;

-- The webhook admits a provider attempt once. Reservations survive provider
-- failures and timeouts, and every hour/day/month decision is serialized per channel.
create function furgo_registration.reserve_delivery(
  medium text, hook_id text, recipients text[], verification boolean, actor uuid default null
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  requested_count integer := cardinality(recipients);
  instant timestamptz;
  day_start timestamptz;
  month_start timestamptz;
  recipient text;
  recipient_key text;
  wa_cost integer := 0;
  wa_budget integer;
begin
  if medium not in ('email','whatsapp') or hook_id is null or char_length(hook_id) not between 1 and 160
    or requested_count is null or requested_count not between 1 and 2
    or (medium = 'whatsapp' and requested_count <> 1)
    or (select count(distinct value) from unnest(recipients) value) <> requested_count then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('furgo-auth-delivery:' || medium,0));
  instant := clock_timestamp();
  day_start := instant - interval '24 hours';
  month_start := date_trunc('month',instant,'UTC');

  delete from furgo_registration.deliveries d where d.channel = medium and d.sent_at < instant - interval '35 days';

  if exists (select from furgo_registration.deliveries d where d.channel = medium and d.event_id = hook_id)
    or (select count(*) from furgo_registration.deliveries d
      where d.channel = medium and d.sent_at > instant - interval '1 hour') + requested_count > 30
    or (select count(*) from furgo_registration.deliveries d
      where d.channel = medium and d.sent_at > day_start) + requested_count >
      (case when medium = 'email' then 90 else 100 end)
    or (select count(*) from furgo_registration.deliveries d
      where d.channel = medium and d.sent_at >= month_start) + requested_count >
      (case when medium = 'email' then 2700 else 1000 end) then
    return false;
  end if;

  if medium = 'whatsapp' then
    select whatsapp_max_cost_minor, whatsapp_monthly_budget_minor into wa_cost, wa_budget
      from furgo_registration.settings where enabled;
    if wa_cost is null or wa_cost <= 0 or
      (select coalesce(sum(cost_minor),0) from furgo_registration.deliveries d
        where d.channel = medium and d.sent_at >= month_start) + wa_cost > wa_budget
      or exists (select from furgo_registration.deliveries d where d.channel = medium and d.user_id = actor
        and d.sent_at > instant - interval '60 seconds') then
      return false;
    end if;
  end if;

  foreach recipient in array recipients loop
    if recipient is null or length(recipient) not between 3 and 254 then return false; end if;
    recipient_key := encode(sha256(convert_to(recipient,'UTF8')),'hex');
    if (select count(*) from furgo_registration.deliveries d
        where d.channel = medium and d.recipient = recipient_key and d.sent_at > day_start) >= 5
      or (medium = 'whatsapp' and (select count(*) from furgo_registration.deliveries d
        where d.channel = medium and d.recipient = recipient_key and d.sent_at > instant - interval '1 hour') >= 3)
      or (verification and exists (select from furgo_registration.deliveries d
        where d.channel = medium and d.recipient = recipient_key and d.is_verification
          and d.sent_at > instant - interval '60 seconds')) then
      return false;
    end if;
  end loop;

  insert into furgo_registration.deliveries (channel,event_id,recipient,sent_at,user_id,is_verification,cost_minor)
  select medium,hook_id,encode(sha256(convert_to(value,'UTF8')),'hex'),instant,actor,verification,wa_cost
  from unnest(recipients) value;
  return true;
end;
$$;

create function public.reserve_auth_email(hook_id text, recipients text[], verification boolean)
returns boolean language sql security definer set search_path = '' as $$
  select furgo_registration.reserve_delivery('email',hook_id,recipients,verification);
$$;

-- The Edge Function records this after Auth accepts a password from a
-- verified email-link session. Google enrollment never enables a planted password.
create function public.record_registration_password(actor uuid, email text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into furgo_registration.password_setup (user_id,verified_email,set_at)
  select u.id,u.email,clock_timestamp() from auth.users u
    where u.id = actor and u.email_confirmed_at is not null and lower(u.email) = lower(record_registration_password.email)
      and nullif(u.encrypted_password,'') is not null
  on conflict (user_id) do update set verified_email = excluded.verified_email, set_at = excluded.set_at;
  return found;
end;
$$;

-- Called only after CAPTCHA succeeds for a current, authenticated customer.
create function public.arm_registration_phone(actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r furgo_registration.customers%rowtype;
begin
  select * into r from furgo_registration.customers where user_id = actor for update;
  if not found or r.completed_at is not null or not exists (
    select from furgo_registration.settings where enabled
  ) or not exists (
    select from auth.users u where u.id = actor and u.email_confirmed_at is not null
      and lower(u.email) = lower(r.email_at_acceptance) and (u.banned_until is null or u.banned_until <= statement_timestamp())
  ) or exists (select from public.account_controls where user_id = actor and status = 'blacklisted') then
    return jsonb_build_object('result','unavailable');
  end if;
  if r.send_permit_until > clock_timestamp() or r.dispatch_at > clock_timestamp() - interval '60 seconds' then
    return jsonb_build_object('result','cooldown');
  end if;
  update furgo_registration.customers set send_permit_until = clock_timestamp() + interval '20 seconds' where user_id = actor;
  return jsonb_build_object('result','ready','phone',r.pending_phone);
end;
$$;

create function public.reserve_registration_whatsapp(
  actor uuid, phone text, hook_id text, dispatch uuid, sealed_otp text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare r furgo_registration.customers%rowtype;
begin
  select * into r from furgo_registration.customers where user_id = actor for update;
  if not found or r.completed_at is not null or r.send_permit_until is null
    or r.send_permit_until <= clock_timestamp() or phone is distinct from r.pending_phone
    or sealed_otp is null or length(sealed_otp) not between 40 and 512 then return false; end if;

  if not furgo_registration.reserve_delivery('whatsapp',hook_id,array[phone],true,actor) then
    update furgo_registration.customers set send_permit_until = null where user_id = actor;
    return false;
  end if;

  update furgo_registration.customers set send_permit_until = null, dispatch_id = dispatch,
    delivery_hook_id = hook_id, dispatch_at = clock_timestamp(), envelope = sealed_otp, native_sent_at = null,
    attempts = 0, permit_verification = false
  where user_id = actor;
  return true;
end;
$$;

-- A separate service-only transaction consumes a try before the code is
-- inspected. Failure replies and aborted upstream requests cannot reset it.
create function public.begin_registration_phone_attempt(actor uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r furgo_registration.customers%rowtype;
begin
  select * into r from furgo_registration.customers where user_id = actor for update;
  if r.completed_at is not null and furgo_registration.access_allowed(actor) then
    return jsonb_build_object('result','complete');
  end if;
  if not found or r.native_sent_at is null or r.envelope is null
    or r.native_sent_at <= clock_timestamp() - interval '5 minutes'
    or not exists (
      select from auth.users u where u.id = actor and u.phone_change_sent_at = r.native_sent_at
        and ltrim(u.phone_change,'+') = ltrim(r.pending_phone,'+')
        and u.email_confirmed_at is not null and lower(u.email) = lower(r.email_at_acceptance)
        and (u.banned_until is null or u.banned_until <= statement_timestamp())
    ) or exists (select from public.account_controls where user_id = actor and status = 'blacklisted') then
    return jsonb_build_object('result','expired');
  end if;
  if r.attempts >= 5 then return jsonb_build_object('result','locked'); end if;
  update furgo_registration.customers set attempts = attempts + 1 where user_id = actor;
  return jsonb_build_object('result','ready','dispatch',r.dispatch_id,'phone',r.pending_phone,
    'envelope',r.envelope,'remaining',4-r.attempts);
end;
$$;

create function public.permit_registration_phone_confirmation(actor uuid, dispatch uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update furgo_registration.customers set permit_verification = true where user_id = actor
    and dispatch_id = dispatch and native_sent_at > clock_timestamp() - interval '5 minutes'
    and completed_at is null and envelope is not null;
  return found;
end;
$$;

-- Delivery receipts affect feedback only. They cannot authorize a send, refund
-- a reservation, or alter verification.
create function public.record_registration_whatsapp_delivery(hook_id text, message_id text, status text)
returns void language sql security definer set search_path = '' as $$
  update furgo_registration.deliveries set provider_id = coalesce(provider_id,message_id),
    delivery_status = case when delivery_status = 'read' then delivery_status
      when delivery_status = 'delivered' and status <> 'read' then delivery_status
      when delivery_status = 'failed' and status in ('accepted','sent') then delivery_status
      else status end
  where channel = 'whatsapp' and status in ('accepted','sent','delivered','read','failed')
    and ((hook_id is not null and event_id = hook_id and (provider_id is null or provider_id = message_id))
      or (message_id is not null and provider_id = message_id));
$$;

revoke execute on function furgo_registration.reserve_delivery(text,text,text[],boolean,uuid) from public, anon, authenticated;
revoke execute on function public.reserve_auth_email(text,text[],boolean), public.record_registration_password(uuid,text),
  public.arm_registration_phone(uuid), public.reserve_registration_whatsapp(uuid,text,text,uuid,text),
  public.begin_registration_phone_attempt(uuid), public.permit_registration_phone_confirmation(uuid,uuid),
  public.record_registration_whatsapp_delivery(text,text,text) from public, anon, authenticated;
grant execute on function public.reserve_auth_email(text,text[],boolean), public.record_registration_password(uuid,text),
  public.arm_registration_phone(uuid), public.reserve_registration_whatsapp(uuid,text,text,uuid,text),
  public.begin_registration_phone_attempt(uuid), public.permit_registration_phone_confirmation(uuid,uuid),
  public.record_registration_whatsapp_delivery(text,text,text) to service_role;
notify pgrst, 'reload schema';

commit;
