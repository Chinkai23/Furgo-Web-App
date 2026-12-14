-- WP05.7 page-open health, medicine, and custom producer cutover.
-- Apply after 90007 and verify before enabling scheduled jobs.
begin;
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
declare personal_id uuid;
declare source_kind text;
declare source_id text;
declare occurrence_key text;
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
    if coalesce(reminder_source->>'time','09:00') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or now() < ((today::text || ' ' || coalesce(reminder_source->>'time','09:00'))::timestamp
         at time zone 'Asia/Kuala_Lumpur') then
      raise exception 'Custom reminder is not due yet.';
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
  if exists (select 1 from public.portal_notifications
      where recipient_user_id = actor and event_type = 'pet_reminder'
        and entity_id = trim(p_entity_id)) then return; end if;
  if (select count(*) from public.portal_notifications
      where recipient_user_id = actor and event_type = 'pet_reminder'
        and (created_at at time zone 'Asia/Kuala_Lumpur')::date = today)
     + (select count(*) from public.portal_notification_personal
      where recipient_user_id = actor and category in ('pet_reminders','pet_health_reminders')
        and (created_at at time zone 'Asia/Kuala_Lumpur')::date = today) >= 100 then
    raise exception 'Daily reminder limit reached.';
  end if;
  source_kind := case when kind = 'health' then 'pet_health_record' else 'pet_reminder' end;
  source_id := case when kind = 'health' then record_id::text else pet_id::text end;
  occurrence_key := case when kind = 'health' then record_id::text || ':' || due_date::text || ':' || days_before::text
    when kind = 'custom' then kind || ':' || split_part(p_entity_id,':',3) || ':' ||
      split_part(p_entity_id,':',4) || ':' || coalesce(nullif(reminder_source->>'time',''),'09:00')
    else kind || ':' || split_part(p_entity_id,':',3) || ':' || split_part(p_entity_id,':',4) end;
  insert into public.portal_notification_personal
    (recipient_user_id,category,source_type,source_id,event_key,source_event_at)
  values (actor,case when kind = 'health' then 'pet_health_reminders' else 'pet_reminders' end,
    source_kind,source_id,occurrence_key,clock_timestamp())
  on conflict (recipient_user_id,category,source_type,source_id,event_key) do nothing
  returning id into personal_id;
  if personal_id is not null and public.customer_notification_preference_enabled(
      (select preferences from public.portal_notification_preferences where user_id = actor),
      'pet_care_reminders','browser') then
    insert into public.portal_push_delivery_queue
      (recipient_user_id,subscription_id,notification_kind,notification_id,status,next_attempt_at)
    select actor,s.id,'personal',personal_id,'pending',clock_timestamp()
    from public.portal_push_subscriptions s
    where s.user_id = actor and s.invalidated_at is null
    on conflict (notification_kind,notification_id,subscription_id) do nothing;
  end if;
end;
$$;

-- Feed and push claims both recheck the current source. The caller already
-- checks the pet's ownership separately; this checks the occurrence state.
create or replace function public.wp05_pet_care_occurrence_visible(
  p_actor uuid,p_type text,p_source_id text,p_event_key text
) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare settings jsonb;
declare item jsonb;
declare due_date date;
declare due_at timestamptz;
declare anchor_at timestamptz;
begin
  if p_type = 'pet_health_record' then
    if p_event_key !~ '^[0-9a-fA-F-]{36}:[0-9]{4}-[0-9]{2}-[0-9]{2}:(30|14|7|1|0)$'
       or split_part(p_event_key,':',1) <> p_source_id then return false; end if;
    return exists (select 1 from public.pet_health_records h
      join public.pet_profiles p on p.id = h.pet_id
      where h.id = p_source_id::uuid and p.user_id = p_actor
        and h.due_state = 'outstanding'
        and h.next_due_on::text = split_part(p_event_key,':',2)
        and split_part(p_event_key,':',3)::integer = any(h.reminder_days));
  elsif p_type = 'pet_profile' and p_event_key like 'weight:%' then
    return exists (select 1 from public.pet_weight_checkin_settings s
      where s.pet_id = p_source_id::uuid and s.user_id = p_actor and s.enabled
        and s.next_due_on::text = split_part(p_event_key,':',2));
  elsif p_type = 'pet_profile' and p_event_key ~ '^(birthday|adoption):' then
    return exists (select 1 from public.pet_profiles p
      where p.id = p_source_id::uuid and p.user_id = p_actor
        and p.birth_date_type = split_part(p_event_key,':',1)
        and p.birth_date is not null
        and to_char(p.birth_date,'MM-DD') = substr(split_part(p_event_key,':',2),6,5));
  elsif p_type <> 'pet_reminder' then return true;
  end if;
  select payload -> p_source_id into settings from public.app_data
    where scope = 'customer' and owner_id = p_actor
      and storage_key = 'furgo-demo-pet-reminders'
      and record_id = 'customer:furgo-demo-pet-reminders:' || p_actor::text;
  if p_event_key like 'custom:%' then
    return exists (select 1 from jsonb_array_elements(case
      when jsonb_typeof(settings->'customReminders') = 'array'
        then settings->'customReminders' else '[]'::jsonb end) x
      where x.value->>'id' = split_part(p_event_key,':',2)
        and x.value->>'date' = split_part(p_event_key,':',3)
        and coalesce(nullif(x.value->>'time',''),'09:00') =
          split_part(p_event_key,':',4) || ':' || split_part(p_event_key,':',5)
        and nullif(btrim(x.value->>'title'),'') is not null);
  elsif p_event_key like 'medicine:%' then
    if split_part(p_event_key,':',3) !~ '^[0-9]{12,14}$' then return false; end if;
    due_at := to_timestamp(split_part(p_event_key,':',3)::numeric / 1000);
    for item in select x.value from jsonb_array_elements(case
      when jsonb_typeof(settings->'medicines') = 'array' then settings->'medicines'
      when settings->'medicine'->>'name' is not null then jsonb_build_array(settings->'medicine')
      else '[]'::jsonb end) x loop
      if coalesce(item->>'id','legacy-medicine') = split_part(p_event_key,':',2)
         and nullif(btrim(item->>'name'),'') is not null
         and (item->>'startDate' is null or item->>'startDate' <=
           (due_at at time zone 'Asia/Kuala_Lumpur')::date::text)
         and (item->>'endDate' is null or item->>'endDate' >=
           (due_at at time zone 'Asia/Kuala_Lumpur')::date::text) then
        begin
          anchor_at := (item->>'scheduleAnchorAt')::timestamptz;
        exception when others then anchor_at := null;
        end;
        if anchor_at is null or due_at >= anchor_at then return true; end if;
      end if;
    end loop;
    return false;
  end if;
  return true;
exception when others then
  return false;
end;
$$;
revoke all on function public.wp05_pet_care_occurrence_visible(uuid,text,text,text)
  from public, anon, authenticated;
commit;
