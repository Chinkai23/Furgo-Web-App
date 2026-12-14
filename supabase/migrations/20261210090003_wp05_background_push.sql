-- WP05.5 background push. Apply after WP05.3 and WP05.4.
-- This prepares the worker and conditional Cron probe; it does not schedule a
-- job, configure Vault, activate a webhook, or send any outbound request.
begin;

alter table public.portal_push_delivery_queue
  add column claim_token uuid,
  add column lease_until timestamptz;
create index portal_push_delivery_claim_idx
  on public.portal_push_delivery_queue(next_attempt_at, lease_until, id)
  where status in ('pending','retry');

-- Push endpoints are untrusted URLs. Keep the accepted hosts narrow and
-- require an HTTPS path without credentials, nonstandard ports, or fragments.
create function public.wp05_push_endpoint_allowed(p_endpoint text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(length(p_endpoint) between 16 and 2048
    and p_endpoint ~ '^https://[^/:?#]+/[^#[:space:]]+$'
    and (lower(substring(p_endpoint from '^https://([^/:?#]+)')) in
      ('fcm.googleapis.com','android.googleapis.com','web.push.apple.com',
       'notify.windows.com','push.services.mozilla.com')
      or lower(substring(p_endpoint from '^https://([^/:?#]+)')) like '%.notify.windows.com'
      or lower(substring(p_endpoint from '^https://([^/:?#]+)')) like '%.push.services.mozilla.com'), false);
$$;
revoke all on function public.wp05_push_endpoint_allowed(text)
  from public, anon, authenticated;

create or replace function public.save_portal_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare existing_owner uuid;
declare existing_invalidated_at timestamptz;
begin
  if actor is null or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Account access is required.';
  end if;
  if not public.wp05_push_endpoint_allowed(p_endpoint)
     or p_p256dh is null or length(p_p256dh) not between 40 and 200
     or p_p256dh !~ '^[A-Za-z0-9_-]+$'
     or p_auth is null or length(p_auth) not between 10 and 100
     or p_auth !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'The browser push subscription is invalid.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('furgo-push:' || actor::text, 0));
  select user_id, invalidated_at into existing_owner, existing_invalidated_at
    from public.portal_push_subscriptions where endpoint = p_endpoint for update;
  if existing_owner is not null and existing_owner <> actor then
    raise sqlstate 'PT409' using message = 'This device has another account subscription.';
  end if;
  if existing_invalidated_at is not null then
    raise sqlstate 'PT410' using message = 'This device needs a fresh push subscription.';
  end if;
  if existing_owner is null and (select count(*) from public.portal_push_subscriptions
      where user_id = actor and invalidated_at is null) >= 5 then
    raise sqlstate 'PT409' using message = 'Five devices are already connected.';
  end if;
  insert into public.portal_push_subscriptions
    (user_id, endpoint, p256dh, auth, user_agent, updated_at)
  values (actor, p_endpoint, p_p256dh, p_auth,
    left(coalesce(p_user_agent,''),255), clock_timestamp())
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth,
      user_agent = excluded.user_agent, updated_at = clock_timestamp()
    where public.portal_push_subscriptions.user_id = actor
      and public.portal_push_subscriptions.invalidated_at is null;
  if not found then
    raise sqlstate 'PT409' using message = 'This device has another account subscription.';
  end if;
end;
$$;
revoke all on function public.save_portal_push_subscription(text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.save_portal_push_subscription(text,text,text,text)
  to authenticated;

create function public.wp05_current_push_subscription(p_endpoint text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and furgo_registration.current_access_allowed()
    and exists (select 1 from public.portal_push_subscriptions
      where user_id = auth.uid() and endpoint = p_endpoint
        and invalidated_at is null);
$$;
revoke all on function public.wp05_current_push_subscription(text)
  from public, anon, authenticated;
grant execute on function public.wp05_current_push_subscription(text) to authenticated;

-- Later pet-care migration replaces this compatibility hook. It keeps the
-- queue worker deployable before pet-care producers are activated.
create function public.wp05_pet_care_occurrence_visible(
  p_actor uuid,p_type text,p_source_id text,p_event_key text
) returns boolean language sql stable set search_path = '' as $$ select true; $$;
revoke all on function public.wp05_pet_care_occurrence_visible(uuid,text,text,text)
  from public, anon, authenticated;

-- The service-role worker obtains payloads only after an atomic row claim.
-- One claim owns a two-minute lease. A crash becomes eligible five minutes
-- later; the third uncompleted claim is closed by the next probe.
-- WP05.8 replaces these no-op hooks after its control and cursor tables exist.
create function public.wp05_discretionary_delivery_paused(p_category text)
returns boolean language sql stable set search_path = '' as $$ select false $$;
revoke all on function public.wp05_discretionary_delivery_paused(text) from public,anon,authenticated;
create function public.wp05_stage_shared_push_batch(p_limit integer default 100)
returns integer language sql set search_path = '' as $$ select 0 $$;
revoke all on function public.wp05_stage_shared_push_batch(integer)
  from public,anon,authenticated,service_role;
create function public.wp05_claim_push_deliveries(
  p_ids uuid[] default null, p_limit integer default 25
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare delivery public.portal_push_delivery_queue%rowtype;
declare subscription public.portal_push_subscriptions%rowtype;
declare legacy_notification public.portal_notifications%rowtype;
declare personal_notification public.portal_notification_personal%rowtype;
declare shared_notification public.portal_shared_notifications%rowtype;
declare preferences jsonb;
declare category_name text;
declare title_text text;
declare message_text text;
declare action_url text;
declare claim_id uuid;
declare result jsonb := '[]'::jsonb;
begin
  if coalesce(auth.role(),'') <> 'service_role' and session_user <> 'postgres' then
    raise sqlstate 'PT403' using message = 'Push worker access is required.';
  end if;
  for delivery in
    select * from public.portal_push_delivery_queue q
    where q.status in ('pending','retry')
      and coalesce(q.next_attempt_at,q.created_at) <= clock_timestamp()
      and (q.lease_until is null or q.lease_until <= clock_timestamp())
      and (p_ids is null or q.id = any(p_ids))
    order by coalesce(q.next_attempt_at,q.created_at), q.id
    limit least(greatest(coalesce(p_limit,25),1),25)
    for update skip locked
  loop
    if delivery.attempts >= 3 then
      update public.portal_push_delivery_queue set status = 'terminal',
        terminal_at = clock_timestamp(), failure_code = 'retry_limit',
        claim_token = null, lease_until = null, next_attempt_at = null
        where id = delivery.id;
      continue;
    end if;
    select * into subscription from public.portal_push_subscriptions
      where id = delivery.subscription_id and user_id = delivery.recipient_user_id
        and invalidated_at is null;
    if not found or not furgo_registration.access_allowed(delivery.recipient_user_id) then
      update public.portal_push_delivery_queue set status = 'terminal',
        terminal_at = clock_timestamp(), failure_code = 'account_or_device_unavailable',
        claim_token = null, lease_until = null, next_attempt_at = null
        where id = delivery.id;
      continue;
    end if;
    category_name := null; title_text := null; message_text := null; action_url := '#home';
    if delivery.notification_kind = 'legacy' then
      select * into legacy_notification from public.portal_notifications
        where id = delivery.notification_id and recipient_user_id = delivery.recipient_user_id
          and read_at is null and created_at > clock_timestamp() - interval '1 day';
      if found then
        category_name := case legacy_notification.event_type
          when 'marketplace_order_status' then 'marketplace_orders'
          when 'service_booking_update' then 'service_bookings'
          when 'pet_reminder' then case when legacy_notification.entity_id like 'health:%'
            then 'pet_health_reminders' else 'pet_reminders' end
          when 'pet_care_update' then 'pet_care_updates'
          when 'furgo_update' then 'furgo_updates' end;
        title_text := legacy_notification.title;
        message_text := legacy_notification.message;
        action_url := case when category_name in ('marketplace_orders','service_bookings')
          then '#orders' when category_name in ('pet_reminders','pet_health_reminders','pet_care_updates')
          then '#pet-profile' else '#home' end;
      end if;
    elsif delivery.notification_kind = 'personal' then
      select * into personal_notification from public.portal_notification_personal
        where id = delivery.notification_id and recipient_user_id = delivery.recipient_user_id
          and read_at is null and created_at > clock_timestamp() - interval '1 day';
      if found and public.customer_notification_source_visible(delivery.recipient_user_id,
          personal_notification.source_type,personal_notification.source_id)
          and public.wp05_pet_care_occurrence_visible(delivery.recipient_user_id,
            personal_notification.source_type,personal_notification.source_id,
            personal_notification.event_key) then
        category_name := personal_notification.category;
        title_text := case personal_notification.source_type
          when 'marketplace_order' then 'Marketplace order update'
          when 'grooming_booking' then 'Grooming booking update'
          when 'hotel_booking' then 'Pet Hotel booking update'
          when 'daycare_booking' then 'Pet Daycare booking update'
          when 'support_enquiry' then 'New reply to your enquiry'
          else 'Furgo pet care update' end;
        message_text := case category_name
          when 'marketplace_orders' then 'Your Marketplace order has an update.'
          when 'service_bookings' then 'Your service booking has an update.'
          when 'help_centre_enquiries' then 'Furgo has replied to your enquiry.'
          when 'pet_health_reminders' then 'A pet health reminder is due.'
          else 'You have a new Furgo update.' end;
        action_url := case category_name when 'marketplace_orders' then '#orders'
          when 'service_bookings' then '#orders'
          when 'help_centre_enquiries' then '#help-center?enquiry=' || personal_notification.source_id
          else '#pet-profile' end;
        if personal_notification.source_type = 'pet_profile' then
          if personal_notification.event_key like 'weight:%' then
            select 'Time for ' || left(name,80) || '''s Weight Check!' into title_text
              from public.pet_profiles where id = personal_notification.source_id::uuid;
            message_text := 'It''s time to check and update your pet''s weight.';
            action_url := '#pet-weight?id=' || personal_notification.source_id;
          elsif personal_notification.event_key like 'birthday:%' or
                personal_notification.event_key like 'adoption:%' then
            select case when personal_notification.event_key like 'birthday:%'
              then 'Happy Birthday, ' || left(name,80) || '! 🎂'
              else 'Happy Adoption Day, ' || left(name,80) || '! 🧡' end
              into title_text from public.pet_profiles
              where id = personal_notification.source_id::uuid;
            message_text := 'Furgo is celebrating this special day with your pet!';
            action_url := '#pet-profile?id=' || personal_notification.source_id;
          end if;
        end if;
      end if;
    elsif delivery.notification_kind = 'shared' then
      select * into shared_notification from public.portal_shared_notifications
        where id = delivery.notification_id and published_at <= clock_timestamp()
          and expires_at > clock_timestamp();
      if found and not public.wp05_discretionary_delivery_paused(shared_notification.category)
          and public.customer_shared_notification_eligible(delivery.recipient_user_id,
          shared_notification.published_at)
          and public.wp05_shared_channel_visible(delivery.recipient_user_id,
            shared_notification.category,'browser',shared_notification.published_at)
          and public.customer_shared_notification_read_at(delivery.recipient_user_id,
            shared_notification.id,shared_notification.category,shared_notification.published_at) is null then
        category_name := shared_notification.category;
        title_text := shared_notification.title;
        message_text := shared_notification.message;
        action_url := coalesce(shared_notification.link,'#home');
      end if;
    end if;
    select coalesce(p.preferences,'{}'::jsonb) into preferences
      from public.portal_notification_preferences p where p.user_id = delivery.recipient_user_id;
    preferences := coalesce(preferences,'{}'::jsonb);
    if category_name is null or not public.customer_notification_preference_enabled(
        preferences,category_name,'browser') then
      update public.portal_push_delivery_queue set status = 'terminal',
        terminal_at = clock_timestamp(), failure_code = 'stale_or_preference_disabled',
        claim_token = null, lease_until = null, next_attempt_at = null
        where id = delivery.id;
      continue;
    end if;
    claim_id := gen_random_uuid();
    update public.portal_push_delivery_queue set
      status = 'retry', attempts = delivery.attempts + 1,
      claim_token = claim_id, lease_until = clock_timestamp() + interval '2 minutes',
      next_attempt_at = clock_timestamp() + interval '5 minutes'
      where id = delivery.id;
    result := result || jsonb_build_array(jsonb_build_object(
      'id',delivery.id,'token',claim_id,'attempts',delivery.attempts + 1,
      'endpoint',subscription.endpoint,'p256dh',subscription.p256dh,'auth',subscription.auth,
      'title',title_text,'body',message_text,'url',action_url,
      'tag',delivery.notification_id));
  end loop;
  return result;
end;
$$;
revoke all on function public.wp05_claim_push_deliveries(uuid[],integer)
  from public, anon, authenticated;
grant execute on function public.wp05_claim_push_deliveries(uuid[],integer) to service_role;

create function public.wp05_complete_push_delivery(
  p_id uuid, p_token uuid, p_result text, p_code text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
declare delivery public.portal_push_delivery_queue%rowtype;
declare sanitized_code text := left(regexp_replace(lower(coalesce(p_code,'')),
  '[^a-z0-9_-]','','g'),80);
begin
  if coalesce(auth.role(),'') <> 'service_role' and session_user <> 'postgres' then
    raise sqlstate 'PT403' using message = 'Push worker access is required.';
  end if;
  if p_result not in ('sent','retry','invalid','skip') then
    raise exception 'Push delivery result is invalid.';
  end if;
  select * into delivery from public.portal_push_delivery_queue
    where id = p_id and claim_token = p_token and status = 'retry' for update;
  if not found then return false; end if;
  if p_result = 'sent' then
    update public.portal_push_delivery_queue set status = 'sent',
      sent_at = clock_timestamp(), failure_code = null, next_attempt_at = null,
      claim_token = null, lease_until = null where id = p_id;
  elsif p_result = 'invalid' then
    if sanitized_code not in ('http_404','http_410','unsafe_endpoint') then
      raise exception 'Invalid subscription evidence is required.';
    end if;
    update public.portal_push_delivery_queue set status = 'terminal',
      terminal_at = clock_timestamp(), failure_code = sanitized_code,
      next_attempt_at = null, claim_token = null, lease_until = null where id = p_id;
    delete from public.portal_push_subscriptions where id = delivery.subscription_id;
  elsif p_result = 'skip' or delivery.attempts >= 3 then
    update public.portal_push_delivery_queue set status = 'terminal',
      terminal_at = clock_timestamp(), failure_code = coalesce(nullif(sanitized_code,''),'retry_limit'),
      next_attempt_at = null, claim_token = null, lease_until = null where id = p_id;
  else
    update public.portal_push_delivery_queue set status = 'retry',
      failure_code = coalesce(nullif(sanitized_code,''),'transport'),
      next_attempt_at = clock_timestamp() + interval '5 minutes',
      claim_token = null, lease_until = null where id = p_id;
  end if;
  return true;
end;
$$;
revoke all on function public.wp05_complete_push_delivery(uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.wp05_complete_push_delivery(uuid,uuid,text,text) to service_role;

-- The scheduled SQL checks one indexed queue row before making a network
-- request. It is intentionally unscheduled and uses only a narrow retry secret.
create function public.wp05_push_retry_dispatch()
returns bigint language plpgsql security definer set search_path = '' as $$
declare base_url text;
declare retry_secret text;
declare request_id bigint;
begin
  if session_user <> 'postgres' then
    raise sqlstate 'PT403' using message = 'Push scheduler access is required.';
  end if;
  if not pg_try_advisory_xact_lock(hashtextextended('furgo-push-retry-dispatch',0)) then
    return null;
  end if;
  begin
    perform public.wp05_stage_shared_push_batch(200);
  exception when others then
    raise warning 'Shared notification staging failed (SQLSTATE %).', sqlstate;
  end;
  if not exists (select 1 from public.portal_push_delivery_queue
    where status in ('pending','retry') and coalesce(next_attempt_at,created_at) <= clock_timestamp()
      and (lease_until is null or lease_until <= clock_timestamp())) then
    return null;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into base_url using 'wp05_push_project_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into retry_secret using 'wp05_push_retry_secret';
  if base_url is null or base_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     or nullif(retry_secret,'') is null then
    raise exception 'Push retry configuration is incomplete.';
  end if;
  execute 'select net.http_post(url := $1, headers := $2, body := $3)'
    into request_id using base_url || '/functions/v1/notification-push',
      jsonb_build_object('Content-Type','application/json',
        'x-furgo-retry-secret',retry_secret),
      '{"action":"retry"}'::jsonb;
  return request_id;
end;
$$;
revoke all on function public.wp05_push_retry_dispatch()
  from public, anon, authenticated, service_role;
-- Future, separately approved activation only:
-- select cron.schedule('furgo-push-retry','*/5 * * * *',
--   'select public.wp05_push_retry_dispatch()');

commit;
