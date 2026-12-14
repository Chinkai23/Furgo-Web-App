-- WP05.7 daily producer, intentionally unscheduled. Run 08:05 and 09:05 MYT
-- (00:05 and 01:05 UTC) after WP05.9 verification. Both runs use the same
-- stable occurrence keys. Cron activation requires separate approval.
begin;
create index pet_health_records_wp05_due_window_idx
  on public.pet_health_records(next_due_on,pet_id)
  where due_state = 'outstanding' and next_due_on is not null;
create index pet_profiles_wp05_milestone_day_idx
  on public.pet_profiles((extract(month from birth_date)),(extract(day from birth_date)))
  where birth_date_type in ('birthday','adoption') and birth_date is not null;
-- One row records unfinished daily work. The existing five-minute reminder
-- job resumes it only while pending; no additional Cron job is needed.
create table public.wp05_daily_pet_care_backlog (
  singleton boolean primary key default true check (singleton),
  run_date date not null,
  pending boolean not null,
  updated_at timestamptz not null default clock_timestamp()
);
alter table public.wp05_daily_pet_care_backlog enable row level security;
revoke all on public.wp05_daily_pet_care_backlog from public,anon,authenticated,service_role;
create function public.wp05_run_daily_pet_care_notifications(p_batch integer default 1000)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare today date := (clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
declare inserted integer := 0;
declare queued integer := 0;
declare selected_count integer;
declare batch_inserted integer;
declare batch_queued integer;
declare rounds integer := 0;
declare started_at timestamptz := clock_timestamp();
declare pending boolean := false;
begin
  if session_user <> 'postgres' then
    raise sqlstate 'PT403' using message = 'Scheduler access is required.';
  end if;
  if p_batch is null or p_batch not between 1 and 5000 then raise exception 'Batch limit is invalid.'; end if;
  if not pg_catalog.pg_try_advisory_xact_lock(9057007) then
    return jsonb_build_object('busy',true,'date',today,'created',0,'queued',0);
  end if;
  loop
    rounds := rounds + 1;
  with candidates as (
    select p.user_id, 'pet_health_reminders'::text category,
      'pet_health_record'::text source_type, h.id::text source_id,
      h.id::text || ':' || h.next_due_on::text || ':' || d.days::text event_key,
      (((h.next_due_on - d.days)::timestamp + interval '8 hours 5 minutes')
        at time zone 'Asia/Kuala_Lumpur') occurrence_at
    from public.pet_health_records h join public.pet_profiles p on p.id = h.pet_id
      cross join lateral unnest(h.reminder_days) d(days)
    where h.due_state = 'outstanding' and h.next_due_on between today and today + 30
      and h.next_due_on - d.days = today
      and not exists (select 1 from public.portal_notifications old
        where old.recipient_user_id = p.user_id and old.event_type = 'pet_reminder'
          and old.entity_id = 'health:' || p.id::text || ':' || h.id::text ||
            ':' || h.next_due_on::text || ':' || d.days::text)
    union all
    select w.user_id, 'pet_care_updates', 'pet_profile', w.pet_id::text,
      'weight:' || w.next_due_on::text,
      ((w.next_due_on::timestamp + interval '8 hours 5 minutes')
        at time zone 'Asia/Kuala_Lumpur')
    from public.pet_weight_checkin_settings w
    where w.enabled and w.next_due_on between today - 7 and today
    union all
    select p.user_id, 'pet_care_updates', 'pet_profile', p.id::text,
      p.birth_date_type || ':' || today::text,
      ((today::timestamp + interval '8 hours 5 minutes') at time zone 'Asia/Kuala_Lumpur')
    from public.pet_profiles p
    where p.birth_date_type in ('birthday','adoption')
      and p.birth_date is not null and p.birth_date <= today
      and extract(month from p.birth_date) = extract(month from today)
      and extract(day from p.birth_date) = extract(day from today)
  ), bounded as (
    select c.* from candidates c
      left join public.portal_notification_preferences prefs on prefs.user_id = c.user_id
    where furgo_registration.access_allowed(c.user_id)
      and coalesce(prefs.preferences->'__master'->>'enabled','true') = 'true'
      and (case when prefs.preferences->'__master'->>'resumed_at' is null then true
        when prefs.preferences->'__master'->>'resumed_at' ~
          '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z$'
          then (prefs.preferences->'__master'->>'resumed_at')::timestamptz < c.occurrence_at
        else false end)
      and not exists (select 1 from public.portal_notification_personal prior
        where prior.recipient_user_id = c.user_id and prior.category = c.category
          and prior.source_type = c.source_type and prior.source_id = c.source_id
          and prior.event_key = c.event_key)
      and not exists (select 1 from public.portal_notification_deduplication dedup
        where dedup.recipient_user_id = c.user_id and dedup.source_kind = 'personal'
          and dedup.event_key = md5(c.category || ':' || c.source_type || ':' ||
            c.source_id || ':' || c.event_key) and dedup.expires_at > clock_timestamp())
    order by c.user_id,c.source_id,c.event_key limit p_batch
  ), added as (
    insert into public.portal_notification_personal
      (recipient_user_id,category,source_type,source_id,event_key,source_event_at)
    select user_id,category,source_type,source_id,event_key,clock_timestamp()
      from bounded
    on conflict (recipient_user_id,category,source_type,source_id,event_key) do nothing
    returning id,recipient_user_id,category,event_key
  ), queue_rows as (
    insert into public.portal_push_delivery_queue
      (recipient_user_id,subscription_id,notification_kind,notification_id,status,next_attempt_at)
    select a.recipient_user_id,s.id,'personal',a.id,'pending',clock_timestamp()
    from added a join public.portal_push_subscriptions s
      on s.user_id = a.recipient_user_id and s.invalidated_at is null
      left join public.portal_notification_preferences prefs
        on prefs.user_id = a.recipient_user_id
    where public.customer_notification_preference_enabled(
      coalesce(prefs.preferences,'{}'::jsonb),'pet_care_reminders','browser')
    on conflict (notification_kind,notification_id,subscription_id) do nothing
    returning id
  )
  select (select count(*) from bounded),(select count(*) from added),
    (select count(*) from queue_rows)
    into selected_count,batch_inserted,batch_queued;
    inserted := inserted + batch_inserted;
    queued := queued + batch_queued;
    pending := selected_count = p_batch;
    exit when not pending or rounds >= 4
      or clock_timestamp() - started_at >= interval '20 seconds';
  end loop;
  insert into public.wp05_daily_pet_care_backlog(singleton,run_date,pending,updated_at)
    values (true,today,pending,clock_timestamp())
    on conflict (singleton) do update set run_date = excluded.run_date,
      pending = excluded.pending,updated_at = excluded.updated_at;
  return jsonb_build_object('created',inserted,'queued',queued,'date',today,
    'batches',rounds,'pending',pending);
end;
$$;
revoke all on function public.wp05_run_daily_pet_care_notifications(integer)
  from public, anon, authenticated, service_role;
-- No Cron is scheduled by this migration.

create function public.wp05_avoid_legacy_health_duplicate()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.event_type = 'pet_reminder' and new.entity_id like 'health:%'
     and exists (select 1 from public.portal_notification_personal n
       where n.recipient_user_id = new.recipient_user_id
         and n.source_type = 'pet_health_record'
         and n.source_id = split_part(new.entity_id,':',3)
         and n.event_key = split_part(new.entity_id,':',3) || ':' ||
           split_part(new.entity_id,':',4) || ':' || split_part(new.entity_id,':',5)) then
    return null;
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_avoid_legacy_health_duplicate() from public, anon, authenticated;
create trigger zy_wp05_legacy_health_duplicate before insert on public.portal_notifications
  for each row execute function public.wp05_avoid_legacy_health_duplicate();

create function public.wp05_retire_stale_health_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.next_due_on is distinct from old.next_due_on
     or new.due_state is distinct from old.due_state
     or new.reminder_days is distinct from old.reminder_days then
    delete from public.portal_notification_personal
      where source_type = 'pet_health_record' and source_id = new.id::text
        and read_at is null;
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_retire_stale_health_notification() from public, anon, authenticated;
create trigger wp05_health_notification_revalidate
  after update of next_due_on,due_state,reminder_days on public.pet_health_records
  for each row execute function public.wp05_retire_stale_health_notification();

create function public.wp05_retire_stale_milestone_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.birth_date is distinct from old.birth_date
     or new.birth_date_type is distinct from old.birth_date_type then
    delete from public.portal_notification_personal
      where recipient_user_id = new.user_id and source_type = 'pet_profile'
        and source_id = new.id::text and read_at is null
        and (event_key like 'birthday:%' or event_key like 'adoption:%');
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_retire_stale_milestone_notification()
  from public, anon, authenticated;
create trigger wp05_milestone_notification_revalidate
  after update of birth_date,birth_date_type on public.pet_profiles
  for each row execute function public.wp05_retire_stale_milestone_notification();

-- Keep wishes in Furgo.app independently of the care category choice.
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
        when 'pet_care_updates' then case
          when n.event_key like 'weight:%' then 'Time for ' || (select p.name from public.pet_profiles p where p.id = n.source_id::uuid) || '''s Weight Check!'
          when n.event_key like 'birthday:%' then 'Happy Birthday, ' || (select p.name from public.pet_profiles p where p.id = n.source_id::uuid) || '! 🎂'
          when n.event_key like 'adoption:%' then 'Happy Adoption Day, ' || (select p.name from public.pet_profiles p where p.id = n.source_id::uuid) || '! 🧡'
          else 'Pet care update' end
        else 'New reply to your enquiry' end,
      case n.category
        when 'marketplace_orders' then 'Your order has an update.'
        when 'service_bookings' then 'Your booking has an update.'
        when 'pet_reminders' then 'A pet reminder is due.'
        when 'pet_health_reminders' then 'A health reminder is due.'
        when 'pet_care_updates' then case
          when n.event_key like 'weight:%' then 'It''s time to check and update your pet''s weight.'
          when n.event_key like 'birthday:%' then 'Wishing your pet a joyful birthday from Furgo!'
          when n.event_key like 'adoption:%' then 'Celebrating another wonderful year together with Furgo!'
          else 'Your pet care information was updated.' end
        else 'Furgo has replied to your enquiry.' end,
      case when n.event_key like 'weight:%' then '#pet-weight?id=' || n.source_id
        when n.event_key like 'birthday:%' or n.event_key like 'adoption:%' then '#pet-profile?id=' || n.source_id
        else n.source_id end, n.created_at, n.read_at
    from public.portal_notification_personal n
    where n.recipient_user_id = actor
      and n.created_at > now() - interval '60 days'
      and public.customer_notification_source_visible(actor,n.source_type,n.source_id)
      and public.wp05_pet_care_occurrence_visible(actor,n.source_type,n.source_id,n.event_key)
      and (n.read_at is null and n.created_at > now() - interval '60 days'
        or n.read_at is not null and n.read_at > now() - interval '7 days')
      and public.customer_notification_preference_enabled(prefs,
        case when n.event_key like 'birthday:%' or n.event_key like 'adoption:%'
          then 'pet_care_wishes' else n.category end)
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

commit;
