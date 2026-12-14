-- WP05.4: switch only customer order and booking notifications to compact
-- personal records. Apply after the WP05.3 security and hybrid migrations.
-- Existing portal_notifications rows, read states and preferences stay intact.
begin;

-- Realtime only needs the owned compact reference; content is resolved through
-- get_customer_notification_feed, which applies category preferences first.
grant select on public.portal_notification_personal to authenticated;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public'
         and tablename = 'portal_notification_personal') then
    alter publication supabase_realtime add table public.portal_notification_personal;
  end if;
end;
$$;

create or replace function public.notify_customer_order_status()
returns trigger language plpgsql security definer set search_path = '' as $$
declare changed_at timestamptz := coalesce(new.updated_at, new.created_at, now());
declare legacy_key text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status
     and new.payment_status is not distinct from old.payment_status then
    return new;
  end if;
  legacy_key := new.id || ':' || md5(coalesce(new.status, '') || ':' ||
    coalesce(new.payment_status, '') || ':' || changed_at::text);

  -- An event created before cutover remains in the original inbox only.
  if exists (select 1 from public.portal_notifications
    where recipient_user_id = new.user_id
      and event_type = 'marketplace_order_status' and entity_id = legacy_key) then
    return new;
  end if;
  if exists (select 1 from public.portal_notification_deduplication
    where recipient_user_id = new.user_id and source_kind = 'legacy'
      and event_key = md5('marketplace_order_status:' || legacy_key)
      and expires_at > now()) then
    return new;
  end if;
  begin
    insert into public.portal_notification_personal
      (recipient_user_id, category, source_type, source_id, event_key, source_event_at)
    values (new.user_id, 'marketplace_orders', 'marketplace_order', new.id,
      md5(legacy_key), clock_timestamp())
    on conflict (recipient_user_id, category, source_type, source_id, event_key)
      do nothing;
  exception when others then
    -- A notification fault must never roll back an order or payment update.
    raise warning 'Marketplace notification write failed (SQLSTATE %).', sqlstate;
  end;
  return new;
end;
$$;
revoke all on function public.notify_customer_order_status()
  from public, anon, authenticated;

create or replace function public.notify_customer_service_booking_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare row_data jsonb := to_jsonb(new);
declare prior_data jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
declare booking_id text := coalesce(row_data->>'id', '');
declare booking_status text := coalesce(nullif(trim(row_data->>'status'), ''), 'updated');
declare owner_id uuid := nullif(row_data->>'user_id', '')::uuid;
declare source_kind text := case tg_table_name
  when 'grooming_bookings' then 'grooming_booking'
  when 'pet_hotel_bookings' then 'hotel_booking'
  when 'pet_daycare_bookings' then 'daycare_booking'
  else null end;
declare changed_at text := coalesce(row_data->>'updated_at', row_data->>'created_at', now()::text);
declare legacy_key text;
begin
  if tg_op = 'UPDATE' and row_data->>'status' is not distinct from prior_data->>'status' then
    return new;
  end if;
  if source_kind is null then return new; end if;
  legacy_key := tg_table_name || ':' || booking_id || ':' ||
    md5(booking_status || ':' || changed_at);
  if exists (select 1 from public.portal_notifications
    where recipient_user_id = owner_id
      and event_type = 'service_booking_update' and entity_id = legacy_key) then
    return new;
  end if;
  if exists (select 1 from public.portal_notification_deduplication d
    where d.recipient_user_id = owner_id and d.source_kind = 'legacy'
      and d.event_key = md5('service_booking_update:' || legacy_key)
      and d.expires_at > now()) then
    return new;
  end if;
  begin
    insert into public.portal_notification_personal
      (recipient_user_id, category, source_type, source_id, event_key, source_event_at)
    values (owner_id, 'service_bookings', source_kind, booking_id,
      md5(legacy_key), clock_timestamp())
    on conflict (recipient_user_id, category, source_type, source_id, event_key)
      do nothing;
  exception when others then
    -- Booking persistence is independent from optional notification delivery.
    raise warning 'Service booking notification write failed (SQLSTATE %).', sqlstate;
  end;
  return new;
end;
$$;
revoke all on function public.notify_customer_service_booking_update()
  from public, anon, authenticated;

commit;
