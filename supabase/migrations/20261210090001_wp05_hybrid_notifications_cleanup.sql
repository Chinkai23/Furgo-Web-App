-- WP05.3 additive hybrid storage. Apply only after the separate security file.
-- No producers, webhook, Edge Function, or Cron job is activated here.
begin;

create index portal_notifications_customer_unread_expiry_idx
  on public.portal_notifications(created_at)
  where read_at is null and event_type in (
    'marketplace_order_status','service_booking_update','pet_reminder',
    'pet_care_update','furgo_update');
create index portal_notifications_customer_read_expiry_idx
  on public.portal_notifications(read_at)
  where read_at is not null and event_type in (
    'marketplace_order_status','service_booking_update','pet_reminder',
    'pet_care_update','furgo_update');

create table public.portal_notification_personal (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in (
    'marketplace_orders', 'service_bookings', 'pet_reminders',
    'pet_health_reminders', 'pet_care_updates', 'help_centre_enquiries'
  )),
  source_type text not null check (source_type in (
    'marketplace_order', 'grooming_booking', 'hotel_booking',
    'daycare_booking', 'pet_profile', 'pet_health_record',
    'support_enquiry', 'pet_reminder'
  )),
  source_id text not null check (length(source_id) between 1 and 160),
  event_key text not null check (length(event_key) between 1 and 160),
  source_event_at timestamptz not null,
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz,
  check (source_event_at <= created_at),
  check ((category = 'marketplace_orders' and source_type = 'marketplace_order')
      or (category = 'service_bookings' and source_type in
        ('grooming_booking','hotel_booking','daycare_booking'))
      or (category = 'pet_reminders' and source_type = 'pet_reminder')
      or (category = 'pet_health_reminders' and source_type = 'pet_health_record')
      or (category = 'pet_care_updates' and source_type = 'pet_profile')
      or (category = 'help_centre_enquiries' and source_type = 'support_enquiry')),
  unique (recipient_user_id, category, source_type, source_id, event_key)
);
create index portal_notification_personal_feed_idx
  on public.portal_notification_personal(recipient_user_id, created_at desc, id desc);
create index portal_notification_personal_unread_expiry_idx
  on public.portal_notification_personal(created_at) where read_at is null;
create index portal_notification_personal_read_expiry_idx
  on public.portal_notification_personal(read_at) where read_at is not null;
alter table public.portal_notification_personal enable row level security;
create policy portal_notification_personal_owner_read
  on public.portal_notification_personal for select to authenticated
  using (recipient_user_id = (select auth.uid()));
create policy furgo_registration_required
  on public.portal_notification_personal as restrictive for all to authenticated
  using ((select furgo_registration.current_access_allowed()))
  with check ((select furgo_registration.current_access_allowed()));
revoke all on public.portal_notification_personal from public, anon, authenticated;

-- The compact tombstone lives only for the maximum personal visibility window.
-- It prevents a producer retry from recreating a row after seven-day read cleanup.
create table public.portal_notification_deduplication (
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  source_kind text not null check (source_kind in ('legacy','personal')),
  event_key text not null check (length(event_key) = 32),
  expires_at timestamptz not null,
  primary key (recipient_user_id, source_kind, event_key)
);
create index portal_notification_deduplication_expiry_idx
  on public.portal_notification_deduplication(expires_at);
alter table public.portal_notification_deduplication enable row level security;
revoke all on public.portal_notification_deduplication from public, anon, authenticated;
insert into public.portal_notification_deduplication
  (recipient_user_id,source_kind,event_key,expires_at)
select recipient_user_id,'legacy',md5(event_type || ':' || entity_id),
  created_at + interval '60 days'
from public.portal_notifications
where event_type in ('marketplace_order_status','service_booking_update',
  'pet_reminder','pet_care_update','furgo_update')
  and created_at > now() - interval '60 days'
on conflict do nothing;

create or replace function public.guard_legacy_customer_notification_deduplication()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.event_type not in ('marketplace_order_status','service_booking_update',
    'pet_reminder','pet_care_update','furgo_update') then return new; end if;
  insert into public.portal_notification_deduplication
    (recipient_user_id,source_kind,event_key,expires_at)
  values (new.recipient_user_id,'legacy',md5(new.event_type || ':' || new.entity_id),
    new.created_at + interval '60 days') on conflict do nothing;
  if not found then return null; end if;
  return new;
end;
$$;
revoke all on function public.guard_legacy_customer_notification_deduplication()
  from public, anon, authenticated;
create trigger portal_legacy_customer_notification_deduplication
  before insert on public.portal_notifications
  for each row execute function public.guard_legacy_customer_notification_deduplication();

-- Shared content is one row per campaign/update. Historical content cannot be
-- exposed to an account that became an eligible customer after publication.
create table public.portal_shared_notifications (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('promotions_offers', 'furgo_updates')),
  title text not null check (length(btrim(title)) between 1 and 120),
  message text not null check (length(btrim(message)) between 1 and 1000),
  link text check (link is null or (length(link) <= 300 and link ~ '^#[A-Za-z0-9/?=&_-]+$')),
  published_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  malaysia_day date,
  malaysia_month date,
  check (expires_at > published_at),
  check ((category = 'promotions_offers' and expires_at <= published_at + interval '14 days')
      or (category = 'furgo_updates' and expires_at <= published_at + interval '30 days'))
);
create index portal_shared_notifications_active_idx
  on public.portal_shared_notifications(category, expires_at, published_at desc);
-- WP05.8 replaces this compatibility hook with server-stamped channel resume checks.
create function public.wp05_shared_channel_visible(p_actor uuid,p_category text,p_channel text,p_published_at timestamptz)
returns boolean language sql stable set search_path = '' as $$ select true $$;
revoke all on function public.wp05_shared_channel_visible(uuid,text,text,timestamptz)
  from public,anon,authenticated;
create unique index portal_shared_promotions_one_day_idx
  on public.portal_shared_notifications(malaysia_day)
  where category = 'promotions_offers';
alter table public.portal_shared_notifications enable row level security;
revoke all on public.portal_shared_notifications from public, anon, authenticated;

-- Content expires; this small metadata ledger retains the four-per-month
-- limit and Admin send history without retaining message or recipient copies.
create table public.portal_notification_campaign_history (
  notification_id uuid primary key,
  category text not null check (category = 'promotions_offers'),
  sent_by uuid references auth.users(id) on delete set null,
  published_at timestamptz not null,
  malaysia_day date not null unique,
  malaysia_month date not null,
  recipient_count integer not null default 0 check (recipient_count >= 0)
);
create index portal_notification_campaign_month_idx
  on public.portal_notification_campaign_history(malaysia_month);
alter table public.portal_notification_campaign_history enable row level security;
revoke all on public.portal_notification_campaign_history from public, anon, authenticated;

create or replace function public.guard_shared_notification_publish()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.published_at := clock_timestamp();
  if new.category = 'promotions_offers' then
    new.malaysia_day := (new.published_at at time zone 'Asia/Kuala_Lumpur')::date;
    new.malaysia_month := date_trunc('month', new.published_at at time zone 'Asia/Kuala_Lumpur')::date;
    perform pg_advisory_xact_lock(hashtextextended('furgo-promotion-month:' || new.malaysia_month::text, 0));
    if exists (select 1 from public.portal_notification_campaign_history
      where malaysia_day = new.malaysia_day) then
      raise exception 'A promotion was already sent today.';
    end if;
    if (select count(*) from public.portal_notification_campaign_history
      where malaysia_month = new.malaysia_month) >= 4 then
      raise exception 'The monthly promotion limit was reached.';
    end if;
  else
    new.malaysia_day := null;
    new.malaysia_month := null;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_shared_notification_publish()
  from public, anon, authenticated;
create trigger portal_shared_notification_publish_guard
  before insert on public.portal_shared_notifications
  for each row execute function public.guard_shared_notification_publish();

create or replace function public.record_shared_promotion_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.category = 'promotions_offers' then
    insert into public.portal_notification_campaign_history
      (notification_id, category, sent_by, published_at, malaysia_day, malaysia_month)
    values (new.id, new.category, auth.uid(), new.published_at,
      new.malaysia_day, new.malaysia_month);
  end if;
  return new;
end;
$$;
revoke all on function public.record_shared_promotion_history()
  from public, anon, authenticated;
create trigger portal_shared_promotion_history
  after insert on public.portal_shared_notifications
  for each row execute function public.record_shared_promotion_history();

create table public.portal_shared_notification_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  notification_id uuid not null references public.portal_shared_notifications(id) on delete cascade,
  read_at timestamptz not null default clock_timestamp(),
  primary key (user_id, notification_id)
);
create index portal_shared_notification_reads_expiry_idx
  on public.portal_shared_notification_reads(notification_id);
alter table public.portal_shared_notification_reads enable row level security;
revoke all on public.portal_shared_notification_reads from public, anon, authenticated;

-- One row per effective mark-all batch preserves the original read time of
-- older items when a later batch is marked read.
create table public.portal_shared_read_watermarks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('promotions_offers', 'furgo_updates')),
  read_before timestamptz not null,
  read_at timestamptz not null default clock_timestamp(),
  check (read_before <= read_at)
);
create index portal_shared_read_watermarks_lookup_idx
  on public.portal_shared_read_watermarks(user_id, category, read_before desc, read_at);
create index portal_shared_read_watermarks_expiry_idx
  on public.portal_shared_read_watermarks(read_at);
alter table public.portal_shared_read_watermarks enable row level security;
revoke all on public.portal_shared_read_watermarks from public, anon, authenticated;

-- Queue is reference-only: payload is derived from the notification and
-- subscription at delivery time. WP05 push producers remain disabled.
alter table public.portal_push_subscriptions add column invalidated_at timestamptz;
create index portal_push_subscriptions_invalid_idx
  on public.portal_push_subscriptions(invalidated_at) where invalidated_at is not null;
create table public.portal_push_delivery_queue (
  id uuid primary key default gen_random_uuid(),
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  -- Keep terminal metadata for seven days after a dead endpoint is removed.
  subscription_id uuid references public.portal_push_subscriptions(id) on delete set null,
  notification_kind text not null check (notification_kind in ('legacy','personal','shared')),
  notification_id uuid not null,
  status text not null default 'pending' check (status in ('pending','retry','sent','terminal')),
  attempts smallint not null default 0 check (attempts between 0 and 3),
  next_attempt_at timestamptz,
  sent_at timestamptz,
  terminal_at timestamptz,
  failure_code text check (failure_code is null or length(failure_code) <= 80),
  created_at timestamptz not null default clock_timestamp(),
  unique (notification_kind, notification_id, subscription_id)
);
create index portal_push_delivery_pending_idx
  on public.portal_push_delivery_queue(next_attempt_at)
  where status in ('pending','retry');
create index portal_push_delivery_subscription_idx
  on public.portal_push_delivery_queue(subscription_id)
  where subscription_id is not null;
create index portal_push_delivery_sent_idx
  on public.portal_push_delivery_queue(sent_at) where status = 'sent';
create index portal_push_delivery_terminal_idx
  on public.portal_push_delivery_queue(terminal_at) where status = 'terminal';
alter table public.portal_push_delivery_queue enable row level security;
revoke all on public.portal_push_delivery_queue from public, anon, authenticated;

create or replace function public.close_removed_push_subscription_deliveries()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.portal_push_delivery_queue
    set status = 'terminal', terminal_at = clock_timestamp(),
      failure_code = 'subscription_removed'
    where subscription_id = old.id and status in ('pending','retry');
  return old;
end;
$$;
revoke all on function public.close_removed_push_subscription_deliveries()
  from public, anon, authenticated;
create trigger portal_push_subscription_delivery_close
  before delete on public.portal_push_subscriptions
  for each row execute function public.close_removed_push_subscription_deliveries();

create or replace function public.customer_notification_preference_enabled(
  p_preferences jsonb, p_category text, p_channel text default 'website'
) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    p_preferences->p_category->>p_channel,
    case when p_category in ('marketplace_orders','service_bookings')
      then p_preferences->'orders_services'->>p_channel end,
    p_preferences->'__default'->>p_channel,
    case when p_channel = 'website' then 'true' else 'false' end
  ) = 'true';
$$;
revoke all on function public.customer_notification_preference_enabled(jsonb,text,text)
  from public, anon, authenticated;

create or replace function public.customer_notification_source_visible(
  p_actor uuid, p_type text, p_id text
) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare parsed_id uuid;
begin
  if p_actor is null or p_id is null then return false; end if;
  if p_type = 'marketplace_order' then
    return exists(select 1 from public.marketplace_orders
      where id = p_id and user_id = p_actor);
  elsif p_type = 'hotel_booking' then
    return exists(select 1 from public.pet_hotel_bookings
      where id = p_id and user_id = p_actor);
  elsif p_type = 'daycare_booking' then
    return exists(select 1 from public.pet_daycare_bookings
      where id = p_id and user_id = p_actor);
  end if;
  if p_id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then return false; end if;
  parsed_id := p_id::uuid;
  if p_type = 'grooming_booking' then
    return exists(select 1 from public.grooming_bookings
      where id = parsed_id and user_id = p_actor);
  elsif p_type in ('pet_profile','pet_reminder') then
    return exists(select 1 from public.pet_profiles
      where id = parsed_id and user_id = p_actor);
  elsif p_type = 'pet_health_record' then
    return exists(select 1 from public.pet_health_records h
      join public.pet_profiles p on p.id = h.pet_id
      where h.id = parsed_id and p.user_id = p_actor
        and h.due_state = 'outstanding' and h.next_due_on is not null);
  elsif p_type = 'support_enquiry' then
    return exists(select 1 from public.support_enquiries
      where id = parsed_id and user_id = p_actor);
  end if;
  return false;
end;
$$;
revoke all on function public.customer_notification_source_visible(uuid,text,text)
  from public, anon, authenticated;

create or replace function public.guard_personal_notification_source()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := clock_timestamp();
    if new.source_event_at < new.created_at - interval '60 days'
       or new.source_event_at > new.created_at then
      raise exception 'Notification source event is outside its delivery window.';
    end if;
  elsif (to_jsonb(new) - 'read_at') is distinct from
        (to_jsonb(old) - 'read_at') then
    raise exception 'Notification source and recipient are immutable.';
  end if;
  if not public.customer_notification_source_visible(
    new.recipient_user_id, new.source_type, new.source_id) then
    raise exception 'Notification source does not belong to recipient.';
  end if;
  if tg_op = 'INSERT' then
    insert into public.portal_notification_deduplication
      (recipient_user_id,source_kind,event_key,expires_at)
    values (new.recipient_user_id,'personal',
      md5(new.category || ':' || new.source_type || ':' || new.source_id || ':' || new.event_key),
      new.source_event_at + interval '60 days') on conflict do nothing;
    if not found then return null; end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_personal_notification_source()
  from public, anon, authenticated;
create trigger portal_personal_notification_source_guard
  before insert or update
  on public.portal_notification_personal
  for each row execute function public.guard_personal_notification_source();

create or replace function public.customer_shared_notification_eligible(
  p_actor uuid, p_published_at timestamptz
) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r join auth.users u on u.id = r.user_id
    where r.user_id = p_actor and r.role = 'customer'::public.app_role
      and r.created_at <= p_published_at and u.created_at <= p_published_at
      and (exists (select 1 from furgo_registration.legacy_accounts l
            where l.user_id = p_actor)
        or exists (select 1 from furgo_registration.customers c
            where c.user_id = p_actor and c.completed_at <= p_published_at))
  );
$$;
revoke all on function public.customer_shared_notification_eligible(uuid,timestamptz)
  from public, anon, authenticated;

create or replace function public.customer_shared_notification_read_at(
  p_actor uuid, p_id uuid, p_category text, p_published_at timestamptz
) returns timestamptz language sql stable security definer set search_path = '' as $$
  select nullif(least(
    coalesce((select r.read_at from public.portal_shared_notification_reads r
      where r.user_id = p_actor and r.notification_id = p_id), 'infinity'::timestamptz),
    coalesce((select min(w.read_at) from public.portal_shared_read_watermarks w
      where w.user_id = p_actor and w.category = p_category
        and w.read_before >= p_published_at), 'infinity'::timestamptz)
  ), 'infinity'::timestamptz);
$$;
revoke all on function public.customer_shared_notification_read_at(uuid,uuid,text,timestamptz)
  from public, anon, authenticated;

create or replace function public.guard_push_delivery_queue()
returns trigger language plpgsql security definer set search_path = '' as $$
declare category_name text;
declare prefs jsonb;
declare shared_row public.portal_shared_notifications%rowtype;
begin
  if not exists (select 1 from public.portal_push_subscriptions s
      where s.id = new.subscription_id and s.user_id = new.recipient_user_id
        and s.invalidated_at is null) then
    raise exception 'Push subscription does not belong to recipient.';
  end if;
  if new.notification_kind = 'legacy' then
    select case n.event_type
      when 'marketplace_order_status' then 'marketplace_orders'
      when 'service_booking_update' then 'service_bookings'
      when 'pet_reminder' then case when n.entity_id like 'health:%'
        then 'pet_health_reminders' else 'pet_reminders' end
      when 'pet_care_update' then 'pet_care_updates'
      when 'furgo_update' then 'furgo_updates' end
    into category_name from public.portal_notifications n
    where n.id = new.notification_id and n.recipient_user_id = new.recipient_user_id;
  elsif new.notification_kind = 'personal' then
    select n.category into category_name from public.portal_notification_personal n
    where n.id = new.notification_id and n.recipient_user_id = new.recipient_user_id
      and public.customer_notification_source_visible(
        new.recipient_user_id,n.source_type,n.source_id);
  else
    select * into shared_row from public.portal_shared_notifications
      where id = new.notification_id and published_at <= now() and expires_at > now();
    if found and public.customer_shared_notification_eligible(
        new.recipient_user_id,shared_row.published_at) then
      category_name := shared_row.category;
    end if;
  end if;
  if category_name is null then
    raise exception 'Push notification does not belong to recipient.';
  end if;
  select preferences into prefs from public.portal_notification_preferences
    where user_id = new.recipient_user_id;
  if not public.customer_notification_preference_enabled(
      coalesce(prefs,'{}'::jsonb),category_name,'browser') then
    raise exception 'Browser notifications are disabled for this category.';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_push_delivery_queue()
  from public, anon, authenticated;
create trigger portal_push_delivery_queue_guard before insert
  on public.portal_push_delivery_queue
  for each row execute function public.guard_push_delivery_queue();

create or replace function public.get_customer_notification_feed(p_limit integer default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare prefs jsonb;
declare result jsonb;
begin
  if actor is null or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Account access is required.';
  end if;
  select preferences into prefs from public.portal_notification_preferences
    where user_id = actor;
  prefs := coalesce(prefs, '{}'::jsonb);
  with feed as materialized (
    select n.id, 'legacy'::text as kind, n.event_type,
      n.title, n.message, n.entity_id, n.created_at, n.read_at
    from public.portal_notifications n
    where n.recipient_user_id = actor
      and n.created_at > now() - interval '60 days'
      and n.event_type in ('marketplace_order_status','service_booking_update',
        'pet_reminder','pet_care_update','furgo_update')
      and (n.read_at is null and n.created_at > now() - interval '60 days'
        or n.read_at is not null and n.read_at > now() - interval '7 days')
      and public.customer_notification_preference_enabled(prefs,
        case n.event_type
          when 'marketplace_order_status' then 'marketplace_orders'
          when 'service_booking_update' then 'service_bookings'
          when 'pet_reminder' then case when n.entity_id like 'health:%'
            then 'pet_health_reminders' else 'pet_reminders' end
          when 'pet_care_update' then 'pet_care_updates'
          else 'furgo_updates' end)
    union all
    select n.id, 'personal', n.category,
      case n.category
        when 'marketplace_orders' then 'Marketplace order update'
        when 'service_bookings' then 'Service booking update'
        when 'pet_reminders' then 'Pet reminder'
        when 'pet_health_reminders' then 'Pet health reminder'
        when 'pet_care_updates' then 'Pet care update'
        else 'Help Centre reply' end,
      case n.category
        when 'marketplace_orders' then 'Your order has an update.'
        when 'service_bookings' then 'Your booking has an update.'
        when 'pet_reminders' then 'A pet reminder is due.'
        when 'pet_health_reminders' then 'A health reminder is due.'
        when 'pet_care_updates' then 'Your pet care information was updated.'
        else 'Your enquiry has a reply.' end,
      n.source_id, n.created_at, n.read_at
    from public.portal_notification_personal n
    where n.recipient_user_id = actor
      and n.created_at > now() - interval '60 days'
      and public.customer_notification_source_visible(actor,n.source_type,n.source_id)
      and (n.read_at is null and n.created_at > now() - interval '60 days'
        or n.read_at is not null and n.read_at > now() - interval '7 days')
      and public.customer_notification_preference_enabled(prefs,n.category)
    union all
    select s.id, 'shared', s.category, s.title, s.message,
      coalesce(s.link, ''), s.published_at,
      public.customer_shared_notification_read_at(actor,s.id,s.category,s.published_at)
    from public.portal_shared_notifications s
    where s.published_at <= now() and s.expires_at > now()
      and public.customer_shared_notification_eligible(actor,s.published_at)
      and public.wp05_shared_channel_visible(actor,s.category,'website',s.published_at)
      and public.customer_notification_preference_enabled(prefs,s.category)
      and (public.customer_shared_notification_read_at(actor,s.id,s.category,s.published_at) is null
        or public.customer_shared_notification_read_at(actor,s.id,s.category,s.published_at)
          > now() - interval '7 days')
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(page) order by page.created_at desc, page.id desc)
      from (select * from feed order by created_at desc, id desc
        limit least(greatest(coalesce(p_limit,30),1),100)) page), '[]'::jsonb),
    'unread_count', (select count(*) from feed where read_at is null)
  ) into result;
  return result;
end;
$$;
revoke all on function public.get_customer_notification_feed(integer)
  from public, anon, authenticated;
grant execute on function public.get_customer_notification_feed(integer)
  to authenticated;

create or replace function public.mark_customer_notification_read(p_kind text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare target public.portal_shared_notifications%rowtype;
begin
  if actor is null or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Account access is required.';
  end if;
  if p_kind = 'shared' then
    select * into target from public.portal_shared_notifications where id = p_id;
    if not found or target.published_at > now() or target.expires_at <= now()
      or not public.customer_shared_notification_eligible(actor,target.published_at)
      or not public.customer_notification_preference_enabled(
        coalesce((select preferences from public.portal_notification_preferences
          where user_id = actor),'{}'::jsonb),target.category) then
      raise sqlstate 'PT403' using message = 'Notification access is required.';
    end if;
    insert into public.portal_shared_notification_reads(user_id,notification_id)
      values (actor,p_id) on conflict do nothing;
  elsif p_kind = 'personal' then
    update public.portal_notification_personal n set read_at = clock_timestamp()
      where n.id = p_id and n.recipient_user_id = actor and n.read_at is null
        and n.created_at > now() - interval '60 days'
        and public.customer_notification_source_visible(actor,n.source_type,n.source_id);
  elsif p_kind = 'legacy' then
    update public.portal_notifications set read_at = clock_timestamp()
      where id = p_id and recipient_user_id = actor and read_at is null
        and created_at > now() - interval '60 days'
        and event_type in ('marketplace_order_status','service_booking_update',
          'pet_reminder','pet_care_update','furgo_update');
  else
    raise exception 'Notification kind is invalid.';
  end if;
end;
$$;
revoke all on function public.mark_customer_notification_read(text,uuid)
  from public, anon, authenticated;
grant execute on function public.mark_customer_notification_read(text,uuid)
  to authenticated;

create or replace function public.mark_all_customer_notifications_read()
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare cutoff timestamptz := clock_timestamp();
declare prefs jsonb;
declare shared_category text;
begin
  if actor is null or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message = 'Account access is required.';
  end if;
  select coalesce(preferences,'{}'::jsonb) into prefs
    from public.portal_notification_preferences where user_id = actor;
  prefs := coalesce(prefs,'{}'::jsonb);
  update public.portal_notifications n set read_at = cutoff
    where n.recipient_user_id = actor and n.read_at is null
      and n.created_at > cutoff - interval '60 days'
      and n.event_type in ('marketplace_order_status','service_booking_update',
        'pet_reminder','pet_care_update','furgo_update')
      and public.customer_notification_preference_enabled(prefs,
        case n.event_type
          when 'marketplace_order_status' then 'marketplace_orders'
          when 'service_booking_update' then 'service_bookings'
          when 'pet_reminder' then case when n.entity_id like 'health:%'
            then 'pet_health_reminders' else 'pet_reminders' end
          when 'pet_care_update' then 'pet_care_updates'
          else 'furgo_updates' end);
  update public.portal_notification_personal n set read_at = cutoff
    where n.recipient_user_id = actor and n.read_at is null
      and n.created_at > cutoff - interval '60 days'
      and public.customer_notification_source_visible(actor,n.source_type,n.source_id)
      and public.customer_notification_preference_enabled(prefs,n.category);
  foreach shared_category in array array['promotions_offers','furgo_updates'] loop
    if public.customer_notification_preference_enabled(prefs,shared_category)
       and exists (
         select 1 from public.portal_shared_notifications s
         where s.category = shared_category and s.published_at <= cutoff
           and s.expires_at > cutoff
           and public.customer_shared_notification_eligible(actor,s.published_at)
           and public.wp05_shared_channel_visible(actor,s.category,'website',s.published_at)
           and public.customer_shared_notification_read_at(actor,s.id,s.category,s.published_at) is null
       ) then
      insert into public.portal_shared_read_watermarks
        (user_id,category,read_before,read_at)
      values (actor,shared_category,cutoff,clock_timestamp());
    end if;
  end loop;
end;
$$;
revoke all on function public.mark_all_customer_notifications_read()
  from public, anon, authenticated;
grant execute on function public.mark_all_customer_notifications_read()
  to authenticated;

-- Dry-run is the default. Cron is deliberately not scheduled in this file.
-- After WP05.8 and separate activation approval, use the combined
-- wp05_notification_maintenance(false, 5000) at 03:00 Malaysia time
-- (19:00 UTC), so preview tokens are cleaned in the same daily run.
-- A maximum of p_batch rows is touched in each table per execution.
create table public.wp05_notification_cleanup_backlog (
  singleton boolean primary key default true check (singleton),
  pending boolean not null,
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.wp05_notification_cleanup_backlog enable row level security;
revoke all on public.wp05_notification_cleanup_backlog
  from public,anon,authenticated,service_role;
create or replace function public.wp05_notification_cleanup(
  p_dry_run boolean default true, p_batch integer default 500
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare batch_size integer := least(greatest(coalesce(p_batch,500),1),5000);
declare legacy_count integer;
declare personal_count integer;
declare shared_count integer;
declare shared_reads_count integer;
declare delivery_count integer;
declare invalid_count integer;
declare watermark_count integer;
declare deduplication_count integer;
declare changed integer;
declare deleted jsonb := '{}'::jsonb;
declare pending boolean := false;
begin
  -- SECURITY DEFINER changes current_user; session_user identifies the
  -- privileged SQL/Cron session instead of the function owner.
  if session_user <> 'postgres' then
    raise sqlstate 'PT403' using message = 'Cleanup operator access is required.';
  end if;
  if not pg_catalog.pg_try_advisory_xact_lock(9051001) then
    return jsonb_build_object('busy',true,'dry_run',p_dry_run,'pending',true);
  end if;
  select count(*) into legacy_count from public.portal_notifications n
    where n.event_type in ('marketplace_order_status','service_booking_update',
      'pet_reminder','pet_care_update','furgo_update')
      and (n.read_at is not null and n.read_at <= now() - interval '7 days'
        or n.created_at <= now() - interval '60 days');
  select count(*) into personal_count from public.portal_notification_personal n
    where n.read_at is not null and n.read_at <= now() - interval '7 days'
       or n.created_at <= now() - interval '60 days';
  select count(*) into shared_count from public.portal_shared_notifications
    where expires_at <= now();
  select count(*) into shared_reads_count from public.portal_shared_notification_reads r
    join public.portal_shared_notifications s on s.id = r.notification_id
    where s.expires_at <= now();
  select count(*) into delivery_count from public.portal_push_delivery_queue
    where status = 'sent' and sent_at <= now() - interval '1 day'
       or status = 'terminal' and terminal_at <= now() - interval '7 days';
  select count(*) into invalid_count from public.portal_push_subscriptions
    where invalidated_at is not null and invalidated_at <= now();
  select count(*) into watermark_count from public.portal_shared_read_watermarks
    where read_at <= now() - interval '30 days';
  select count(*) into deduplication_count from public.portal_notification_deduplication
    where expires_at <= now();

  if not p_dry_run then
    with victim as (select id from public.portal_notifications n
      where n.event_type in ('marketplace_order_status','service_booking_update',
        'pet_reminder','pet_care_update','furgo_update')
        and (n.read_at is not null and n.read_at <= now() - interval '7 days'
          or n.created_at <= now() - interval '60 days')
      order by created_at, id limit batch_size for update skip locked)
    delete from public.portal_notifications n using victim where n.id = victim.id;
    get diagnostics changed = row_count;
    deleted := deleted || jsonb_build_object('legacy',changed);
    with victim as (select id from public.portal_notification_personal n
      where n.read_at is not null and n.read_at <= now() - interval '7 days'
         or n.created_at <= now() - interval '60 days'
      order by created_at, id limit batch_size for update skip locked)
    delete from public.portal_notification_personal n using victim where n.id = victim.id;
    get diagnostics changed = row_count;
    deleted := deleted || jsonb_build_object('personal',changed);
    with victim as (select id from public.portal_shared_notifications
      where expires_at <= now()
      order by expires_at, id limit batch_size for update skip locked)
    delete from public.portal_shared_notifications s using victim where s.id = victim.id;
    get diagnostics changed = row_count;
    deleted := deleted || jsonb_build_object('shared',changed);
    with victim as (select id from public.portal_push_delivery_queue
      where status = 'sent' and sent_at <= now() - interval '1 day'
         or status = 'terminal' and terminal_at <= now() - interval '7 days'
      order by created_at, id limit batch_size for update skip locked)
    delete from public.portal_push_delivery_queue q using victim where q.id = victim.id;
    get diagnostics changed = row_count;
    deleted := deleted || jsonb_build_object('push_delivery',changed);
    with victim as (select id from public.portal_push_subscriptions
      where invalidated_at is not null and invalidated_at <= now()
      order by invalidated_at, id limit batch_size for update skip locked)
    delete from public.portal_push_subscriptions s using victim where s.id = victim.id;
    get diagnostics changed = row_count;
    deleted := deleted || jsonb_build_object('invalid_subscriptions',changed);
    with victim as (select id from public.portal_shared_read_watermarks
      where read_at <= now() - interval '30 days'
      order by read_at, id limit batch_size for update skip locked)
    delete from public.portal_shared_read_watermarks w using victim where w.id = victim.id;
    get diagnostics changed = row_count;
    deleted := deleted || jsonb_build_object('watermarks',changed);
    with victim as (select recipient_user_id, source_kind, event_key
      from public.portal_notification_deduplication
      where expires_at <= now()
      order by expires_at, recipient_user_id limit batch_size for update skip locked)
    delete from public.portal_notification_deduplication d using victim
      where d.recipient_user_id = victim.recipient_user_id
        and d.source_kind = victim.source_kind and d.event_key = victim.event_key;
    get diagnostics changed = row_count;
    deleted := deleted || jsonb_build_object('deduplication',changed);
    pending := legacy_count > (deleted->>'legacy')::integer
      or personal_count > (deleted->>'personal')::integer
      or shared_count > (deleted->>'shared')::integer
      or delivery_count > (deleted->>'push_delivery')::integer
      or invalid_count > (deleted->>'invalid_subscriptions')::integer
      or watermark_count > (deleted->>'watermarks')::integer
      or deduplication_count > (deleted->>'deduplication')::integer;
    insert into public.wp05_notification_cleanup_backlog(singleton,pending,updated_at)
      values (true,pending,clock_timestamp())
      on conflict (singleton) do update set pending = excluded.pending,
        updated_at = excluded.updated_at;
  else
    -- Report-only previews show whether eligible expired rows remain without
    -- changing the persisted recovery flag.
    pending := legacy_count + personal_count + shared_count + delivery_count
      + invalid_count + watermark_count + deduplication_count > 0;
  end if;
  return jsonb_build_object('dry_run',p_dry_run,'batch_size',batch_size,
    'eligible',jsonb_build_object('legacy',legacy_count,'personal',personal_count,
      'shared',shared_count,'shared_read_states',shared_reads_count,
      'push_delivery',delivery_count,
      'invalid_subscriptions',invalid_count,'watermarks',watermark_count,
      'deduplication',deduplication_count),
    'deleted',deleted,'pending',pending);
end;
$$;
revoke all on function public.wp05_notification_cleanup(boolean,integer)
  from public, anon, authenticated, service_role;

commit;
