-- WP05.7 closed-app medicine/custom scheduler. Apply after 90008.
-- No Cron, webhook or Edge Function is activated here.
begin;
create table public.pet_care_reminder_schedule (
  user_id uuid not null references auth.users(id) on delete cascade,
  pet_id uuid not null references public.pet_profiles(id) on delete cascade,
  kind text not null check (kind in ('medicine','custom')),
  source_id text not null check (length(source_id) between 1 and 80),
  schedule_fingerprint text not null,
  next_due_at timestamptz,
  end_on date,
  cadence_seconds integer check (cadence_seconds is null or cadence_seconds between 3600 and 2073600),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id,pet_id,kind,source_id)
);
create index pet_care_reminder_due_idx on public.pet_care_reminder_schedule
  (next_due_at,user_id,pet_id,kind,source_id)
  where next_due_at is not null;
-- A keyset cursor lets consecutive five-minute runs advance past temporarily
-- locked rows without OFFSET scans. An empty tail resets it for the next run.
create table public.wp05_timed_pet_care_cursor (
  singleton boolean primary key default true check (singleton),
  due_at timestamptz,
  user_id uuid,
  pet_id uuid,
  kind text,
  source_id text
);
alter table public.wp05_timed_pet_care_cursor enable row level security;
revoke all on public.wp05_timed_pet_care_cursor
  from public,anon,authenticated,service_role;
alter table public.pet_care_reminder_schedule enable row level security;
revoke all on public.pet_care_reminder_schedule from public,anon,authenticated;

create function public.wp05_try_reminder_timestamp(p_value text,p_local boolean default false)
returns timestamptz language plpgsql stable set search_path = '' as $$
begin
  if p_value is null or length(p_value) > 40 then return null; end if;
  if p_local then return p_value::timestamp at time zone 'Asia/Kuala_Lumpur'; end if;
  return p_value::timestamptz;
exception when others then return null;
end;
$$;
revoke all on function public.wp05_try_reminder_timestamp(text,boolean)
  from public,anon,authenticated;

create function public.wp05_try_reminder_date(p_value text)
returns date language plpgsql immutable set search_path = '' as $$
begin
  if p_value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return null; end if;
  return p_value::date;
exception when others then return null;
end;
$$;
revoke all on function public.wp05_try_reminder_date(text) from public,anon,authenticated;

create function public.wp05_sync_pet_care_schedule(p_owner uuid,p_payload jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare pet_entry record;
declare item jsonb;
declare pet_uuid uuid;
declare item_id text;
declare anchor_at timestamptz;
declare last_at timestamptz;
declare due_at timestamptz;
declare interval_count integer;
declare cadence integer;
declare item_unit text;
declare fingerprint text;
declare seen text[] := array[]::text[];
declare local_due_date date;
declare start_on date;
declare finish_on date;
begin
  for pet_entry in select key,value from jsonb_each(case when jsonb_typeof(p_payload) = 'object'
    then p_payload else '{}'::jsonb end) loop
    if pet_entry.key !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then continue; end if;
    pet_uuid := pet_entry.key::uuid;
    if not exists (select 1 from public.pet_profiles p
      where p.id = pet_uuid and p.user_id = p_owner) then continue; end if;
    for item in select x.value from jsonb_array_elements(case
      when jsonb_typeof(pet_entry.value->'medicines') = 'array'
        then pet_entry.value->'medicines'
      when pet_entry.value->'medicine'->>'name' is not null
        then jsonb_build_array(pet_entry.value->'medicine')
      else '[]'::jsonb end) x loop
      item_id := coalesce(nullif(item->>'id',''),'legacy-medicine');
      if item_id !~ '^[A-Za-z0-9_-]{1,80}$' or nullif(btrim(item->>'name'),'') is null then continue; end if;
      seen := array_append(seen,pet_uuid::text || ':medicine:' || item_id);
      anchor_at := public.wp05_try_reminder_timestamp(coalesce(item->>'scheduleAnchorAt',item->>'savedAt'));
      last_at := public.wp05_try_reminder_timestamp(item->>'lastReminderAt');
      item_unit := case when item->>'frequencyUnit' in ('hours','days')
        then item->>'frequencyUnit' when lower(item->>'frequency') like '%hour%'
        then 'hours' else 'days' end;
      interval_count := case when item->>'frequencyInterval' ~ '^[0-9]{1,2}$'
        then greatest(1,least(24,(item->>'frequencyInterval')::integer))
        when item->>'frequency' ~* 'every[[:space:]]+[0-9]{1,2}'
        then greatest(1,least(24,substring(item->>'frequency' from '[0-9]{1,2}')::integer))
        else 1 end;
      cadence := interval_count * case when item_unit = 'hours' then 3600 else 86400 end;
      due_at := coalesce(last_at,anchor_at) + make_interval(secs => cadence);
      if due_at < clock_timestamp() - interval '30 minutes' then
        due_at := due_at + make_interval(secs => cadence *
          (floor(extract(epoch from clock_timestamp() - due_at) / cadence)::integer + 1));
      end if;
      start_on := public.wp05_try_reminder_date(item->>'startDate');
      finish_on := public.wp05_try_reminder_date(item->>'endDate');
      if anchor_at is null or start_on is null or finish_on is null then due_at := null; end if;
      if due_at is not null then
        local_due_date := (due_at at time zone 'Asia/Kuala_Lumpur')::date;
        if local_due_date < start_on or local_due_date > finish_on then due_at := null; end if;
      end if;
      fingerprint := md5(coalesce(item->>'scheduleAnchorAt',item->>'savedAt','') || ':' ||
        cadence::text || ':' || coalesce(item->>'startDate','') || ':' || coalesce(item->>'endDate',''));
      insert into public.pet_care_reminder_schedule
        (user_id,pet_id,kind,source_id,schedule_fingerprint,next_due_at,end_on,cadence_seconds)
      values (p_owner,pet_uuid,'medicine',item_id,fingerprint,due_at,finish_on,cadence)
      on conflict (user_id,pet_id,kind,source_id) do update set
        next_due_at = case when public.pet_care_reminder_schedule.schedule_fingerprint <> excluded.schedule_fingerprint
          then excluded.next_due_at
          when public.pet_care_reminder_schedule.next_due_at is null then null
          when excluded.next_due_at is null then null
          else greatest(public.pet_care_reminder_schedule.next_due_at,excluded.next_due_at) end,
        schedule_fingerprint = excluded.schedule_fingerprint,
        end_on = excluded.end_on,
        cadence_seconds = excluded.cadence_seconds,updated_at = clock_timestamp();
    end loop;
    for item in select x.value from jsonb_array_elements(case
      when jsonb_typeof(pet_entry.value->'customReminders') = 'array'
        then pet_entry.value->'customReminders' else '[]'::jsonb end) x loop
      item_id := item->>'id';
      if item_id is null or item_id !~ '^[A-Za-z0-9_-]{1,80}$'
         or nullif(btrim(item->>'title'),'') is null then continue; end if;
      seen := array_append(seen,pet_uuid::text || ':custom:' || item_id);
      due_at := case when item->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        and coalesce(nullif(item->>'time',''),'09:00') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        then public.wp05_try_reminder_timestamp(item->>'date' || ' ' ||
          coalesce(nullif(item->>'time',''),'09:00'),true) else null end;
      if item->>'lastNotifiedDate' = item->>'date'
         or due_at < clock_timestamp() - interval '30 minutes' then due_at := null; end if;
      fingerprint := md5(coalesce(item->>'date','') || ':' || coalesce(nullif(item->>'time',''),'09:00'));
      insert into public.pet_care_reminder_schedule
        (user_id,pet_id,kind,source_id,schedule_fingerprint,next_due_at,cadence_seconds)
      values (p_owner,pet_uuid,'custom',item_id,fingerprint,due_at,null)
      on conflict (user_id,pet_id,kind,source_id) do update set
        next_due_at = case when public.pet_care_reminder_schedule.schedule_fingerprint <> excluded.schedule_fingerprint
          then excluded.next_due_at when excluded.next_due_at is null then null
          else public.pet_care_reminder_schedule.next_due_at end,
        schedule_fingerprint = excluded.schedule_fingerprint,end_on = null,updated_at = clock_timestamp();
    end loop;
  end loop;
  delete from public.pet_care_reminder_schedule s where s.user_id = p_owner
    and not (s.pet_id::text || ':' || s.kind || ':' || s.source_id = any(seen));
end;
$$;
revoke all on function public.wp05_sync_pet_care_schedule(uuid,jsonb) from public,anon,authenticated;

create function public.wp05_refresh_pet_care_schedule()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.scope = 'customer' and old.storage_key = 'furgo-demo-pet-reminders' then
      delete from public.pet_care_reminder_schedule where user_id = old.owner_id;
    end if;
    return old;
  end if;
  if new.scope = 'customer' and new.storage_key = 'furgo-demo-pet-reminders'
     and new.record_id = 'customer:furgo-demo-pet-reminders:' || new.owner_id::text then
    perform public.wp05_sync_pet_care_schedule(new.owner_id,new.payload);
  end if;
  return new;
end;
$$;
revoke all on function public.wp05_refresh_pet_care_schedule() from public,anon,authenticated;
create trigger wp05_pet_care_schedule_sync after insert or update of payload or delete
  on public.app_data for each row execute function public.wp05_refresh_pet_care_schedule();

-- The older page-open producer still calls its existing RPC. Reject an
-- occurrence already advanced by the closed-app producer, including periods
-- spent with notifications disabled. This preserves the original reminder.
create function public.wp05_guard_timed_pet_care_occurrence()
returns trigger language plpgsql security definer set search_path = '' as $$
declare schedule_row public.pet_care_reminder_schedule%rowtype;
declare prefs jsonb;
declare occurred_at timestamptz;
declare pet_uuid uuid;
begin
  if new.source_type <> 'pet_reminder' or new.event_key !~ '^(medicine|custom):' then return new; end if;
  if new.source_id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
     then return null; end if;
  pet_uuid := new.source_id::uuid;
  select * into schedule_row from public.pet_care_reminder_schedule
    where user_id = new.recipient_user_id and pet_id = pet_uuid
      and kind = split_part(new.event_key,':',1)
      and source_id = split_part(new.event_key,':',2);
  if not found then return new; end if; -- Before the bounded backfill completes.
  if schedule_row.next_due_at is null then return null; end if;
  if schedule_row.kind = 'medicine' then
    if split_part(new.event_key,':',3) !~ '^[0-9]{12,14}$' then return null; end if;
    occurred_at := to_timestamp(split_part(new.event_key,':',3)::numeric / 1000);
    if split_part(new.event_key,':',3)::bigint <>
       floor(extract(epoch from schedule_row.next_due_at) * 1000)::bigint then return null; end if;
  else
    if split_part(new.event_key,':',3) <> (schedule_row.next_due_at at time zone 'Asia/Kuala_Lumpur')::date::text
       or split_part(new.event_key,':',4) || ':' || split_part(new.event_key,':',5) <>
         to_char(schedule_row.next_due_at at time zone 'Asia/Kuala_Lumpur','HH24:MI')
       then return null; end if;
    occurred_at := schedule_row.next_due_at;
  end if;
  select preferences into prefs from public.portal_notification_preferences
    where user_id = new.recipient_user_id;
  if prefs->'__master'->>'enabled' = 'false'
     or occurred_at < public.wp05_try_reminder_timestamp(prefs->'__master'->>'resumed_at')
     then return null; end if;
  return new;
end;
$$;
revoke all on function public.wp05_guard_timed_pet_care_occurrence() from public,anon,authenticated;
create trigger yy_wp05_guard_timed_pet_care_occurrence
  before insert on public.portal_notification_personal for each row
  execute function public.wp05_guard_timed_pet_care_occurrence();

-- One-time bounded backfill after the migration. Run successive 100-row pages
-- using the returned last_owner; do not schedule the producer until complete.
create function public.wp05_backfill_pet_care_schedule(p_after_owner uuid default null,p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare row_data record;
declare last_owner uuid := p_after_owner;
declare processed integer := 0;
begin
  if session_user <> 'postgres' then raise sqlstate 'PT403' using message = 'Operator access is required.'; end if;
  if p_limit is null or p_limit not between 1 and 100 then raise exception 'Backfill limit is invalid.'; end if;
  for row_data in select owner_id,payload from public.app_data
    where scope = 'customer' and storage_key = 'furgo-demo-pet-reminders'
      and (p_after_owner is null or owner_id > p_after_owner)
    order by owner_id limit p_limit loop
    perform public.wp05_sync_pet_care_schedule(row_data.owner_id,row_data.payload);
    last_owner := row_data.owner_id;
    processed := processed + 1;
  end loop;
  return jsonb_build_object('processed',processed,'last_owner',last_owner);
end;
$$;
revoke all on function public.wp05_backfill_pet_care_schedule(uuid,integer)
  from public,anon,authenticated,service_role;

create function public.wp05_process_due_pet_care(p_limit integer default 100)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare due public.pet_care_reminder_schedule%rowtype;
declare candidate record;
declare prefs jsonb;
declare occurrence text;
declare notification_id uuid;
declare now_at timestamptz := clock_timestamp();
declare created integer := 0;
declare advanced integer := 0;
declare queued integer := 0;
declare step_count integer;
declare next_at timestamptz;
declare scanned integer := 0;
declare due_backlog boolean;
declare daily_result jsonb;
declare cleanup_result jsonb;
declare cursor_due timestamptz;
declare cursor_user uuid;
declare cursor_pet uuid;
declare cursor_kind text;
declare cursor_source text;
begin
  if session_user <> 'postgres' then raise sqlstate 'PT403' using message = 'Scheduler access is required.'; end if;
  if p_limit is null or p_limit not between 1 and 500 then raise exception 'Due limit is invalid.'; end if;
  if not pg_catalog.pg_try_advisory_xact_lock(9059009) then
    return jsonb_build_object('busy',true,'created',0,'queued',0,'advanced',0);
  end if;
  select due_at,user_id,pet_id,kind,source_id
    into cursor_due,cursor_user,cursor_pet,cursor_kind,cursor_source
    from public.wp05_timed_pet_care_cursor where singleton;
  -- Scan up to three bounded 100-row windows per invocation. Advancing the
  -- scan through locked or stale candidates prevents an early row from
  -- repeatedly occupying the only window during this run. The next five-minute
  -- invocation continues any remaining due work.
  for candidate in select next_due_at,user_id,pet_id,kind,source_id
    from public.pet_care_reminder_schedule
    where next_due_at <= now_at and next_due_at is not null
      and (cursor_due is null or
        (next_due_at,user_id,pet_id,kind,source_id) >
          (cursor_due,cursor_user,cursor_pet,cursor_kind,cursor_source))
    order by next_due_at,user_id,pet_id,kind,source_id limit p_limit * 3 loop
    scanned := scanned + 1;
    cursor_due := candidate.next_due_at;
    cursor_user := candidate.user_id;
    cursor_pet := candidate.pet_id;
    cursor_kind := candidate.kind;
    cursor_source := candidate.source_id;
    exit when clock_timestamp() - now_at >= interval '20 seconds';
    -- Match the app_data update trigger's lock order: source document first,
    -- then schedule. A concurrent edit is skipped until the next run.
    perform 1 from public.app_data a where a.scope = 'customer'
      and a.owner_id = candidate.user_id
      and a.storage_key = 'furgo-demo-pet-reminders'
      and a.record_id = 'customer:furgo-demo-pet-reminders:' || candidate.user_id::text
      for share skip locked;
    if not found then continue; end if;
    select * into due from public.pet_care_reminder_schedule s
      where s.user_id = candidate.user_id and s.pet_id = candidate.pet_id
        and s.kind = candidate.kind and s.source_id = candidate.source_id
        and s.next_due_at <= now_at and s.next_due_at is not null
      for update skip locked;
    if not found then continue; end if;
    notification_id := null;
    occurrence := case when due.kind = 'custom'
      then 'custom:' || due.source_id || ':' ||
        (due.next_due_at at time zone 'Asia/Kuala_Lumpur')::date::text || ':' ||
        to_char(due.next_due_at at time zone 'Asia/Kuala_Lumpur','HH24:MI')
      else 'medicine:' || due.source_id || ':' || floor(extract(epoch from due.next_due_at) * 1000)::bigint::text end;
    select preferences into prefs from public.portal_notification_preferences where user_id = due.user_id;
    if due.next_due_at >= now_at - interval '30 minutes'
       and (due.end_on is null or (due.next_due_at at time zone 'Asia/Kuala_Lumpur')::date <= due.end_on)
       and (prefs->'__master'->>'resumed_at' is null
         or due.next_due_at >= public.wp05_try_reminder_timestamp(prefs->'__master'->>'resumed_at'))
       and furgo_registration.access_allowed(due.user_id)
       and exists(select 1 from public.pet_profiles p where p.id = due.pet_id and p.user_id = due.user_id)
       and public.wp05_pet_care_occurrence_visible(due.user_id,'pet_reminder',due.pet_id::text,occurrence)
       and not exists (select 1 from public.portal_notifications old_notice
         where old_notice.recipient_user_id = due.user_id
           and old_notice.event_type = 'pet_reminder'
           and old_notice.entity_id = due.kind || ':' || due.pet_id::text || ':' ||
             due.source_id || ':' || split_part(occurrence,':',3))
       and (public.customer_notification_preference_enabled(prefs,'pet_care_reminders','website')
         or public.customer_notification_preference_enabled(prefs,'pet_care_reminders','browser')) then
      insert into public.portal_notification_personal
        (recipient_user_id,category,source_type,source_id,event_key,source_event_at)
      values (due.user_id,'pet_reminders','pet_reminder',due.pet_id::text,occurrence,clock_timestamp())
      on conflict (recipient_user_id,category,source_type,source_id,event_key) do nothing
      returning id into notification_id;
      if notification_id is not null then
        created := created + 1;
        if public.customer_notification_preference_enabled(prefs,'pet_care_reminders','browser') then
          insert into public.portal_push_delivery_queue
            (recipient_user_id,subscription_id,notification_kind,notification_id,status,next_attempt_at)
          select due.user_id,s.id,'personal',notification_id,'pending',clock_timestamp()
            from public.portal_push_subscriptions s
          where s.user_id = due.user_id and s.invalidated_at is null
          on conflict (notification_kind,notification_id,subscription_id) do nothing;
          get diagnostics step_count = row_count;
          queued := queued + step_count;
        end if;
      end if;
    end if;
    if due.kind = 'custom' then
      update public.pet_care_reminder_schedule set next_due_at = null,updated_at = clock_timestamp()
        where user_id = due.user_id and pet_id = due.pet_id and kind = due.kind and source_id = due.source_id;
    else
      next_at := due.next_due_at + make_interval(secs => due.cadence_seconds *
        (floor(extract(epoch from now_at - due.next_due_at) / due.cadence_seconds)::integer + 1));
      update public.pet_care_reminder_schedule set
        next_due_at = case when (next_at at time zone 'Asia/Kuala_Lumpur')::date <= due.end_on
          then next_at else null end,
        updated_at = clock_timestamp()
        where user_id = due.user_id and pet_id = due.pet_id and kind = due.kind and source_id = due.source_id;
    end if;
    advanced := advanced + 1;
  end loop;
  if scanned = 0 then cursor_due := null; end if;
  insert into public.wp05_timed_pet_care_cursor
    (singleton,due_at,user_id,pet_id,kind,source_id)
    values (true,cursor_due,cursor_user,cursor_pet,cursor_kind,cursor_source)
    on conflict (singleton) do update set due_at = excluded.due_at,
      user_id = excluded.user_id,pet_id = excluded.pet_id,
      kind = excluded.kind,source_id = excluded.source_id;
  select exists(select 1 from public.pet_care_reminder_schedule
    where next_due_at <= now_at and next_due_at is not null) into due_backlog;
  -- The 08:05/09:05 daily runs set this one-row flag when their bounded
  -- execution budget is reached. Resume via this already-approved five-minute
  -- schedule, without a second polling job.
  if exists(select 1 from public.wp05_daily_pet_care_backlog
      where singleton and run_date = (clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date
        and pending) then
    daily_result := public.wp05_run_daily_pet_care_notifications(1000);
  end if;
  -- Resume only a cleanup backlog recorded by the 03:00 maintenance run.
  -- This uses the existing five-minute job and adds no Edge invocation.
  if exists(select 1 from public.wp05_notification_cleanup_backlog
      where singleton and pending) then
    cleanup_result := public.wp05_notification_cleanup(false,500);
  end if;
  return jsonb_build_object('created',created,'queued',queued,'advanced',advanced,
    'scanned',scanned,'due_backlog',due_backlog,'daily_recovery',daily_result,
    'cleanup_recovery',cleanup_result);
end;
$$;
revoke all on function public.wp05_process_due_pet_care(integer)
  from public,anon,authenticated,service_role;
-- Future approved activation: */5 * * * * calling the DB function above.
commit;
