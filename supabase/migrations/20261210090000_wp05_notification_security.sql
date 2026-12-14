-- WP05.3 security only. Apply manually after the hosted backup/restore gate.
-- This file does not change notification storage or activate delivery.
begin;

-- The hosted table-wide grants override older column grants. Reset both levels
-- before restoring only the operations used by the current portals.
do $$
declare target regclass;
declare column_name text;
begin
  for target in select unnest(array[
    'public.portal_notifications'::regclass,
    'public.portal_notification_preferences'::regclass,
    'public.portal_push_subscriptions'::regclass,
    'public.pet_health_records'::regclass
  ]) loop
    execute format('revoke all privileges on table %s from public, anon, authenticated', target);
    for column_name in
      select attname from pg_attribute
      where attrelid = target and attnum > 0 and not attisdropped
    loop
      execute format('revoke select (%1$I), insert (%1$I), update (%1$I), references (%1$I) on table %2$s from public, anon, authenticated', column_name, target);
    end loop;
  end loop;
end;
$$;

grant select on public.portal_notifications to authenticated;
grant update (read_at) on public.portal_notifications to authenticated;
grant select on public.portal_notification_preferences to authenticated;
grant insert (user_id, preferences) on public.portal_notification_preferences to authenticated;
-- PostgREST upsert includes the conflict key in its update assignment.
grant update (user_id, preferences) on public.portal_notification_preferences to authenticated;

-- Health Record CRUD is existing customer functionality. Keep its precise
-- writable columns, including the unified cutover's due_state field.
grant select, delete on public.pet_health_records to authenticated;
grant insert (pet_id, care_type, care_name, product_name, completed_on,
  next_due_on, clinic, notes, attachments, reminder_days, due_state)
  on public.pet_health_records to authenticated;
grant update (care_type, care_name, product_name, completed_on, next_due_on,
  clinic, notes, attachments, reminder_days, due_state, updated_at)
  on public.pet_health_records to authenticated;

-- Subscription keys are accessed by the service role and the scoped RPCs,
-- never by a direct customer table request.
create or replace function public.save_portal_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare existing_owner uuid;
declare affected integer;
begin
  if actor is null or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Account access is required.';
  end if;
  if p_endpoint is null or length(p_endpoint) not between 16 and 2048
     or p_endpoint !~ '^https://[^[:space:]]+$'
     or p_p256dh is null or length(p_p256dh) not between 40 and 200
     or p_p256dh !~ '^[A-Za-z0-9_-]+$'
     or p_auth is null or length(p_auth) not between 10 and 100
     or p_auth !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'The browser push subscription is invalid.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('furgo-push:' || actor::text, 0));
  select user_id into existing_owner from public.portal_push_subscriptions
    where endpoint = p_endpoint for update;
  if existing_owner is not null and existing_owner <> actor then
    raise sqlstate 'PT409' using message = 'This device has another account subscription.';
  end if;
  if existing_owner is null and (
    select count(*) from public.portal_push_subscriptions where user_id = actor
  ) >= 5 then
    raise sqlstate 'PT409' using message = 'Five devices are already connected.';
  end if;

  insert into public.portal_push_subscriptions
    (user_id, endpoint, p256dh, auth, user_agent, updated_at)
  values (actor, p_endpoint, p_p256dh, p_auth, left(coalesce(p_user_agent, ''), 255), now())
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, updated_at = now()
    where public.portal_push_subscriptions.user_id = actor;
  get diagnostics affected = row_count;
  if affected = 0 then
    raise sqlstate 'PT409' using message = 'This device has another account subscription.';
  end if;
end;
$$;
revoke all on function public.save_portal_push_subscription(text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.save_portal_push_subscription(text,text,text,text)
  to authenticated;

create or replace function public.remove_portal_push_subscription(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise sqlstate 'PT403' using message = 'Sign in is required.';
  end if;
  delete from public.portal_push_subscriptions
    where user_id = auth.uid() and endpoint = p_endpoint;
end;
$$;
revoke all on function public.remove_portal_push_subscription(text)
  from public, anon, authenticated;
grant execute on function public.remove_portal_push_subscription(text)
  to authenticated;

-- Existing inbox opens submit read_at directly. Only an unread row may change,
-- and the database supplies the timestamp rather than trusting the browser.
create or replace function public.guard_portal_notification_read_at()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if old.read_at is not null or new.read_at is null
       or (to_jsonb(new) - 'read_at') is distinct from
          (to_jsonb(old) - 'read_at') then
      raise exception 'Only an unread notification may be marked read.';
    end if;
    new.read_at := statement_timestamp();
  end if;
  return new;
end;
$$;
revoke all on function public.guard_portal_notification_read_at()
  from public, anon, authenticated;
drop trigger if exists portal_notification_read_at_guard on public.portal_notifications;
create trigger portal_notification_read_at_guard before update on public.portal_notifications
  for each row execute function public.guard_portal_notification_read_at();

-- The legacy caller still supplies medicine/custom reminder content. Bind it
-- to an owned pet, validate Health source state, and bound daily insertion.
create or replace function public.create_customer_pet_reminder_notification(
  p_title text, p_message text, p_entity_id text
) returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare kind text := split_part(coalesce(p_entity_id, ''), ':', 1);
declare pet_id uuid;
declare record_id uuid;
declare due_date date;
declare days_before integer;
declare today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
declare pet_name text;
declare reminder_settings jsonb;
declare reminder_source jsonb;
declare notification_title text;
declare notification_message text;
begin
  if actor is null or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Account access is required.';
  end if;
  -- Client title/message parameters remain in the existing RPC signature, but
  -- notification content is derived from the verified source below.
  if length(coalesce(p_entity_id, '')) not between 1 and 240
     or kind not in ('health', 'medicine', 'custom')
     or split_part(p_entity_id, ':', 2) !~
        '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'Reminder notification details are invalid.';
  end if;
  pet_id := split_part(p_entity_id, ':', 2)::uuid;
  select name into pet_name from public.pet_profiles
    where id = pet_id and user_id = actor;
  if pet_name is null then
    raise sqlstate 'PT403' using message = 'Pet access is required.';
  end if;

  if kind = 'health' then
    if split_part(p_entity_id, ':', 3) !~
       '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or split_part(p_entity_id, ':', 4) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or split_part(p_entity_id, ':', 5) !~ '^(30|14|7|1|0)$'
       or split_part(p_entity_id, ':', 6) <> '' then
      raise exception 'Health reminder reference is invalid.';
    end if;
    record_id := split_part(p_entity_id, ':', 3)::uuid;
    due_date := split_part(p_entity_id, ':', 4)::date;
    days_before := split_part(p_entity_id, ':', 5)::integer;
    if not exists (select 1 from public.pet_health_records h
      where h.id = record_id and h.pet_id = pet_id
        and h.due_state = 'outstanding' and h.next_due_on = due_date
        and days_before = any(h.reminder_days)
        and due_date - days_before = today) then
      raise exception 'Health reminder is no longer due.';
    end if;
    notification_title := 'Health Record Reminder';
    notification_message := 'A health record for ' || pet_name ||
      case when days_before = 0 then ' is due today.'
        else ' is due in ' || days_before::text || ' days.' end;
  elsif kind = 'custom' then
    if split_part(p_entity_id, ':', 3) !~ '^[A-Za-z0-9_-]{1,80}$'
       or split_part(p_entity_id, ':', 4) <> today::text
       or split_part(p_entity_id, ':', 5) <> '' then
      raise exception 'Custom reminder reference is invalid.';
    end if;
    select payload -> pet_id::text into reminder_settings from public.app_data
      where scope = 'customer' and owner_id = actor
        and storage_key = 'furgo-demo-pet-reminders'
        and record_id = 'customer:furgo-demo-pet-reminders:' || actor::text;
    select item.value into reminder_source
      from jsonb_array_elements(case when jsonb_typeof(reminder_settings->'customReminders') = 'array'
        then reminder_settings->'customReminders' else '[]'::jsonb end) item
      where item.value->>'id' = split_part(p_entity_id, ':', 3)
        and item.value->>'date' = today::text
        and nullif(btrim(item.value->>'title'), '') is not null
      limit 1;
    if reminder_source is null then
      raise exception 'Custom reminder is no longer due.';
    end if;
    notification_title := 'Pet Reminder';
    notification_message := left(reminder_source->>'title', 120) || ' · ' || left(pet_name, 80);
  else
    if split_part(p_entity_id, ':', 3) !~ '^[A-Za-z0-9_-]{1,80}$'
       or split_part(p_entity_id, ':', 4) !~ '^\d{12,14}$'
       or split_part(p_entity_id, ':', 5) <> ''
       or to_timestamp(split_part(p_entity_id, ':', 4)::numeric / 1000)
          not between now() - interval '60 days' and now() + interval '5 minutes' then
      raise exception 'Medicine reminder reference is invalid.';
    end if;
    select payload -> pet_id::text into reminder_settings from public.app_data
      where scope = 'customer' and owner_id = actor
        and storage_key = 'furgo-demo-pet-reminders'
        and record_id = 'customer:furgo-demo-pet-reminders:' || actor::text;
    select item.value into reminder_source
      from jsonb_array_elements(case when jsonb_typeof(reminder_settings->'medicines') = 'array'
        then reminder_settings->'medicines'
        when reminder_settings->'medicine'->>'name' is not null
          then jsonb_build_array(reminder_settings->'medicine')
        else '[]'::jsonb end) item
      where item.value->>'id' = split_part(p_entity_id, ':', 3)
        or (split_part(p_entity_id, ':', 3) = 'legacy-medicine'
          and item.value->>'id' is null)
    limit 1;
    if reminder_source is null or reminder_source->>'startDate' > today::text
       or reminder_source->>'endDate' < today::text
       or nullif(btrim(reminder_source->>'name'), '') is null then
      raise exception 'Medicine reminder is no longer due.';
    end if;
    notification_title := 'Medicine & Supplement Reminder';
    notification_message := left(reminder_source->>'name', 100) ||
      case when nullif(btrim(reminder_source->>'dosage'), '') is not null
        then ' · ' || left(reminder_source->>'dosage', 80) else '' end ||
      ' is due for ' || left(pet_name, 80) || '.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('furgo-reminder:' || actor::text, 0));
  if (select count(*) from public.portal_notifications
    where recipient_user_id = actor and event_type = 'pet_reminder'
      and (created_at at time zone 'Asia/Kuala_Lumpur')::date = today) >= 100 then
    raise exception 'Daily reminder limit reached.';
  end if;
  insert into public.portal_notifications
    (recipient_user_id, event_type, title, message, entity_id)
  values (actor, 'pet_reminder', notification_title, notification_message, trim(p_entity_id))
  on conflict (recipient_user_id, event_type, entity_id) do nothing;
end;
$$;
revoke all on function public.create_customer_pet_reminder_notification(text,text,text)
  from public, anon, authenticated;
grant execute on function public.create_customer_pet_reminder_notification(text,text,text)
  to authenticated;

-- Trigger functions are called by their triggers, not by portal RPC clients.
revoke all on function public.notify_directors_of_marketplace_product_request()
  from public, anon, authenticated;
revoke all on function public.notify_suppliers_of_marketplace_order_item()
  from public, anon, authenticated;
revoke all on function public.notify_customer_order_status()
  from public, anon, authenticated;
revoke all on function public.notify_customer_service_booking_update()
  from public, anon, authenticated;
revoke all on function public.notify_customer_pet_profile_update()
  from public, anon, authenticated;
revoke all on function public.advance_support_reply_notification()
  from public, anon, authenticated;

-- Preserve all pre-existing owner and restrictive registration RLS policies.
commit;
