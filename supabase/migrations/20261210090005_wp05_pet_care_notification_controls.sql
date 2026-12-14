-- WP05.7 controls. Apply after WP05.6. Existing rows and preferences remain.
begin;

create or replace function public.customer_notification_preference_enabled(
  p_preferences jsonb, p_category text, p_channel text default 'website'
) returns boolean language plpgsql immutable set search_path = '' as $$
declare category_name text := p_category;
declare old_category text;
declare old_value text;
declare seen_old boolean := false;
begin
  if p_preferences->'__master'->>'enabled' = 'false' then return false; end if;
  if p_category = 'pet_care_wishes' and p_channel = 'website' then return true; end if;
  if p_category = 'pet_care_wishes' then category_name := 'pet_care_reminders'; end if;
  if p_category in ('pet_reminders','pet_health_reminders','pet_care_updates') then
    category_name := 'pet_care_reminders';
  end if;
  if p_preferences->category_name ? p_channel then
    return p_preferences->category_name->>p_channel = 'true';
  end if;
  if category_name = 'pet_care_reminders' then
    foreach old_category in array array['pet_reminders','pet_health_reminders','pet_care_updates'] loop
      old_value := p_preferences->old_category->>p_channel;
      if old_value is not null then
        seen_old := true;
        if old_value = 'false' then return false; end if;
      end if;
    end loop;
    if seen_old then return true; end if;
  end if;
  return coalesce(p_preferences->p_category->>p_channel,
    case when category_name in ('marketplace_orders','service_bookings')
      then p_preferences->'orders_services'->>p_channel end,
    p_preferences->'__default'->>p_channel,
    case when p_channel = 'website' then 'true' else 'false' end) = 'true';
end;
$$;
revoke all on function public.customer_notification_preference_enabled(jsonb,text,text)
  from public, anon, authenticated;

-- Disabling closes outstanding push attempts. Re-enabling never revives them.
create function public.wp05_stamp_customer_notification_master()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.preferences->'__master'->>'enabled' = 'false' then
      new.preferences := jsonb_set(new.preferences,'{__master,resumed_at}',
        to_jsonb(clock_timestamp()),true);
    elsif new.preferences ? '__master' then
      new.preferences := new.preferences #- '{__master,resumed_at}';
    end if;
  elsif old.preferences->'__master'->>'enabled' = 'false'
      and new.preferences->'__master'->>'enabled' is distinct from 'false' then
    new.preferences := jsonb_set(new.preferences,'{__master,resumed_at}',
      to_jsonb(clock_timestamp()),true);
  elsif old.preferences->'__master'->>'resumed_at' is not null then
    new.preferences := jsonb_set(new.preferences,'{__master,resumed_at}',
      old.preferences->'__master'->'resumed_at',true);
  elsif new.preferences ? '__master' then
    new.preferences := new.preferences #- '{__master,resumed_at}';
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_stamp_customer_notification_master()
  from public, anon, authenticated;
create trigger wp05_customer_notification_master_stamp
  before insert or update of preferences on public.portal_notification_preferences
  for each row execute function public.wp05_stamp_customer_notification_master();

create function public.wp05_close_disabled_customer_push()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.preferences->'__master'->>'enabled' = 'false'
     and old.preferences->'__master'->>'enabled' is distinct from 'false' then
    update public.portal_push_delivery_queue set status = 'terminal',
      terminal_at = clock_timestamp(), failure_code = 'notifications_disabled',
      claim_token = null, lease_until = null, next_attempt_at = null
      where recipient_user_id = new.user_id and status in ('pending','retry');
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_close_disabled_customer_push() from public, anon, authenticated;
create trigger wp05_customer_notification_master_changed
  after update of preferences on public.portal_notification_preferences
  for each row execute function public.wp05_close_disabled_customer_push();

-- Customer producers keep their business writes when the master is off.
create function public.wp05_block_disabled_customer_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare prefs jsonb;
begin
  if tg_table_name = 'portal_notifications' then
    if new.event_type not in
      ('marketplace_order_status','service_booking_update','pet_reminder','pet_care_update','furgo_update') then
      return new;
    end if;
  end if;
  select preferences into prefs from public.portal_notification_preferences
    where user_id = new.recipient_user_id;
  if prefs->'__master'->>'enabled' = 'false' then return null; end if;
  if tg_table_name = 'portal_notifications' then
    if new.event_type in ('pet_reminder','pet_care_update')
       and not public.customer_notification_preference_enabled(prefs,'pet_care_reminders','website')
       and not public.customer_notification_preference_enabled(prefs,'pet_care_reminders','browser') then
      return null;
    end if;
  elsif new.category in ('pet_reminders','pet_health_reminders','pet_care_updates')
     and new.event_key not like 'birthday:%' and new.event_key not like 'adoption:%'
     and not public.customer_notification_preference_enabled(prefs,'pet_care_reminders','website')
     and not public.customer_notification_preference_enabled(prefs,'pet_care_reminders','browser') then
    return null;
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_block_disabled_customer_notification() from public, anon, authenticated;
create trigger zz_wp05_master_legacy_insert before insert on public.portal_notifications
  for each row execute function public.wp05_block_disabled_customer_notification();
create trigger zz_wp05_master_personal_insert before insert on public.portal_notification_personal
  for each row execute function public.wp05_block_disabled_customer_notification();

-- A shared campaign published during an off period must not appear later.
create or replace function public.customer_shared_notification_eligible(
  p_actor uuid, p_published_at timestamptz
) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r join auth.users u on u.id = r.user_id
      left join public.portal_notification_preferences p on p.user_id = r.user_id
    where r.user_id = p_actor and r.role = 'customer'::public.app_role
      and r.created_at <= p_published_at and u.created_at <= p_published_at
      and coalesce(p.preferences->'__master'->>'enabled','true') = 'true'
      and (case when p.preferences->'__master'->>'resumed_at' is null then true
        when p.preferences->'__master'->>'resumed_at' ~
          '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z$'
          then p_published_at >= (p.preferences->'__master'->>'resumed_at')::timestamptz
        else false end)
      and (exists (select 1 from furgo_registration.legacy_accounts l where l.user_id = p_actor)
        or exists (select 1 from furgo_registration.customers c
          where c.user_id = p_actor and c.completed_at <= p_published_at))
  );
$$;
revoke all on function public.customer_shared_notification_eligible(uuid,timestamptz)
  from public, anon, authenticated;

-- Customer self-edits and identity changes no longer produce update alerts.
create or replace function public.notify_customer_pet_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare changed text;
begin
  if auth.uid() is null or auth.uid() = new.user_id
     or not coalesce(public.has_role(auth.uid(),'admin'),false)
     or coalesce(public.current_portal_level(auth.uid()),0) < 1 then return new; end if;
  changed := case
    when new.weight_kg is distinct from old.weight_kg then 'weight'
    when new.remarks is distinct from old.remarks then 'care_notes'
    else null end;
  if changed is null then return new; end if;
  begin
    insert into public.portal_notification_personal
      (recipient_user_id,category,source_type,source_id,event_key,source_event_at)
    values (new.user_id,'pet_care_updates','pet_profile',new.id::text,
      md5(new.id::text || ':' || changed || ':' || new.pet_data_version::text),clock_timestamp())
    on conflict (recipient_user_id,category,source_type,source_id,event_key) do nothing;
    if public.customer_notification_preference_enabled(
      (select preferences from public.portal_notification_preferences where user_id = new.user_id),
      'pet_care_reminders','browser') then
      insert into public.portal_push_delivery_queue
        (recipient_user_id,subscription_id,notification_kind,notification_id,status,next_attempt_at)
      select new.user_id,s.id,'personal',n.id,'pending',clock_timestamp()
      from public.portal_notification_personal n
        join public.portal_push_subscriptions s on s.user_id = new.user_id
      where n.recipient_user_id = new.user_id and n.source_type = 'pet_profile'
        and n.source_id = new.id::text
        and n.event_key = md5(new.id::text || ':' || changed || ':' || new.pet_data_version::text)
        and s.invalidated_at is null
      on conflict (notification_kind,notification_id,subscription_id) do nothing;
    end if;
  exception when others then
    raise warning 'Staff pet update notification failed (SQLSTATE %).',sqlstate;
  end;
  return new;
end;
$$;
revoke all on function public.notify_customer_pet_profile_update() from public, anon, authenticated;

commit;
