-- WP05.8. Apply after 90009. No Cron or webhook is activated here.
begin;

create table public.portal_discretionary_notification_control (
  singleton boolean primary key default true check (singleton),
  promotions_paused boolean not null default false,
  updates_paused boolean not null default false,
  changed_at timestamptz not null default clock_timestamp()
);
insert into public.portal_discretionary_notification_control(singleton) values (true);
alter table public.portal_discretionary_notification_control enable row level security;
revoke all on public.portal_discretionary_notification_control from public,anon,authenticated;

create or replace function public.wp05_discretionary_delivery_paused(p_category text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select case p_category when 'promotions_offers' then promotions_paused
    when 'furgo_updates' then updates_paused else false end
    from public.portal_discretionary_notification_control where singleton),false);
$$;
revoke all on function public.wp05_discretionary_delivery_paused(text) from public,anon,authenticated;

-- Sparse, server-stamped channel boundaries prevent a later opt-in from
-- replaying content published while that channel was disabled.
create table public.portal_shared_channel_resumes (
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('promotions_offers','furgo_updates')),
  channel text not null check (channel in ('website','browser')),
  resumed_at timestamptz not null,
  primary key (user_id,category,channel)
);
alter table public.portal_shared_channel_resumes enable row level security;
revoke all on public.portal_shared_channel_resumes from public,anon,authenticated;

create or replace function public.wp05_shared_channel_visible(
  p_actor uuid,p_category text,p_channel text,p_published_at timestamptz
) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.portal_shared_channel_resumes r
    where r.user_id = p_actor and r.category = p_category and r.channel = p_channel
      and r.resumed_at > p_published_at);
$$;
revoke all on function public.wp05_shared_channel_visible(uuid,text,text,timestamptz)
  from public,anon,authenticated;

create function public.wp05_stamp_shared_channel_resumes()
returns trigger language plpgsql security definer set search_path = '' as $$
declare category_name text;
declare channel_name text;
begin
  foreach category_name in array array['promotions_offers','furgo_updates'] loop
    foreach channel_name in array array['website','browser'] loop
      if not public.customer_notification_preference_enabled(old.preferences,category_name,channel_name)
         and public.customer_notification_preference_enabled(new.preferences,category_name,channel_name) then
        insert into public.portal_shared_channel_resumes(user_id,category,channel,resumed_at)
          values (new.user_id,category_name,channel_name,clock_timestamp())
          on conflict (user_id,category,channel) do update set resumed_at = excluded.resumed_at;
      end if;
    end loop;
  end loop;
  return new;
end;
$$;
revoke all on function public.wp05_stamp_shared_channel_resumes() from public,anon,authenticated;
create trigger wp05_shared_channel_resume_stamp
  after update of preferences on public.portal_notification_preferences
  for each row execute function public.wp05_stamp_shared_channel_resumes();

create table public.portal_promotion_previews (
  token uuid primary key default gen_random_uuid(),
  director_user_id uuid not null references auth.users(id) on delete cascade,
  content_digest text not null check (length(content_digest) = 64),
  expires_at timestamptz not null,
  published_id uuid,
  created_at timestamptz not null default clock_timestamp()
);
create index portal_promotion_previews_expiry_idx on public.portal_promotion_previews(expires_at);
create index portal_promotion_previews_actor_recent_idx
  on public.portal_promotion_previews(director_user_id,created_at desc);
alter table public.portal_promotion_previews enable row level security;
revoke all on public.portal_promotion_previews from public,anon,authenticated;

create table public.portal_shared_push_cursors (
  notification_id uuid primary key references public.portal_shared_notifications(id) on delete cascade,
  last_subscription_id uuid,
  completed_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
create index portal_shared_push_cursors_pending_idx on public.portal_shared_push_cursors(created_at)
  where completed_at is null;
alter table public.portal_shared_push_cursors enable row level security;
revoke all on public.portal_shared_push_cursors from public,anon,authenticated;

create function public.wp05_set_discretionary_notifications_paused(
  p_promotions boolean,p_updates boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if session_user <> 'postgres' then raise sqlstate 'PT403' using message = 'Operator access is required.'; end if;
  update public.portal_discretionary_notification_control
    set promotions_paused = p_promotions,updates_paused = p_updates,changed_at = clock_timestamp()
    where singleton;
  update public.portal_shared_push_cursors c set completed_at = clock_timestamp()
    from public.portal_shared_notifications s
    where c.notification_id = s.id and c.completed_at is null
      and ((s.category = 'promotions_offers' and p_promotions)
        or (s.category = 'furgo_updates' and p_updates));
  update public.portal_push_delivery_queue q set status = 'terminal',
    terminal_at = clock_timestamp(),failure_code = 'discretionary_paused',
    claim_token = null,lease_until = null,next_attempt_at = null
    from public.portal_shared_notifications s
    where q.notification_kind = 'shared' and q.notification_id = s.id
      and q.status in ('pending','retry')
      and ((s.category = 'promotions_offers' and p_promotions)
        or (s.category = 'furgo_updates' and p_updates));
end;
$$;
revoke all on function public.wp05_set_discretionary_notifications_paused(boolean,boolean)
  from public,anon,authenticated,service_role;

create function public.wp05_validate_campaign_link(p_link text)
returns text language plpgsql immutable set search_path = '' as $$
declare result text := nullif(btrim(p_link),'');
begin
  if result is not null and (length(result) > 300 or result !~ '^#[A-Za-z0-9/?=&_-]+$') then
    raise exception 'Use a valid Furgo app destination.';
  end if;
  return result;
end;
$$;
revoke all on function public.wp05_validate_campaign_link(text) from public,anon,authenticated;

create function public.wp05_campaign_recipient_count(p_at timestamptz)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.user_roles r
  left join public.portal_notification_preferences p on p.user_id = r.user_id
  where r.role = 'customer'::public.app_role
    and public.customer_shared_notification_eligible(r.user_id,p_at)
    and (public.customer_notification_preference_enabled(p.preferences,'promotions_offers','website')
      or public.customer_notification_preference_enabled(p.preferences,'promotions_offers','browser'));
$$;
revoke all on function public.wp05_campaign_recipient_count(timestamptz) from public,anon,authenticated;

create function public.wp05_promotion_status()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare today date := (clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
declare month_start date := date_trunc('month',clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
declare used_today integer;
declare used_month integer;
declare paused boolean;
begin
  if actor is null or not furgo_registration.current_access_allowed()
     or public.current_portal_level(actor) <> 3 then
    raise sqlstate 'PT403' using message = 'Director access is required.';
  end if;
  select count(*) into used_today from public.portal_notification_campaign_history where malaysia_day = today;
  select count(*) into used_month from public.portal_notification_campaign_history where malaysia_month = month_start;
  select promotions_paused into paused from public.portal_discretionary_notification_control where singleton;
  return jsonb_build_object('today_used',used_today,'month_used',used_month,
    'today_remaining',greatest(0,1-used_today),'month_remaining',greatest(0,4-used_month),
    'day_resets_at',((today+1)::timestamp at time zone 'Asia/Kuala_Lumpur'),
    'month_resets_at',((month_start+interval '1 month')::timestamp at time zone 'Asia/Kuala_Lumpur'),
    'paused',paused);
end;
$$;
revoke all on function public.wp05_promotion_status() from public,anon;
grant execute on function public.wp05_promotion_status() to authenticated;

create function public.wp05_preview_promotion(p_title text,p_message text,p_link text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare clean_title text := btrim(p_title);
declare clean_message text := btrim(p_message);
declare clean_link text;
declare preview_token uuid;
declare now_at timestamptz := clock_timestamp();
begin
  if actor is null or not furgo_registration.current_access_allowed()
     or public.current_portal_level(actor) <> 3 then
    raise sqlstate 'PT403' using message = 'Director access is required.';
  end if;
  if coalesce(length(clean_title),0) not between 1 and 120
     or coalesce(length(clean_message),0) not between 1 and 1000 then
    raise exception 'Enter a title and message within the allowed lengths.';
  end if;
  clean_link := public.wp05_validate_campaign_link(p_link);
  if (select promotions_paused from public.portal_discretionary_notification_control where singleton) then
    raise exception 'Promotional notifications are paused.';
  end if;
  if (select count(*) from public.portal_promotion_previews
      where director_user_id = actor and created_at > now_at - interval '1 hour') >= 20 then
    raise exception 'Please wait before preparing another preview.';
  end if;
  insert into public.portal_promotion_previews(director_user_id,content_digest,expires_at)
    values (actor,encode(sha256(convert_to(
      jsonb_build_array(clean_title,clean_message,clean_link)::text,'UTF8')),'hex'),
      now_at + interval '10 minutes') returning token into preview_token;
  return jsonb_build_object('token',preview_token,'recipient_count',public.wp05_campaign_recipient_count(now_at),
    'status',public.wp05_promotion_status(),'expires_at',now_at + interval '10 minutes');
end;
$$;
revoke all on function public.wp05_preview_promotion(text,text,text) from public,anon;
grant execute on function public.wp05_preview_promotion(text,text,text) to authenticated;

create function public.wp05_publish_promotion(
  p_token uuid,p_title text,p_message text,p_link text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
declare preview public.portal_promotion_previews%rowtype;
declare clean_title text := btrim(p_title);
declare clean_message text := btrim(p_message);
declare clean_link text;
declare new_id uuid;
begin
  if actor is null or not furgo_registration.current_access_allowed()
     or public.current_portal_level(actor) <> 3 then
    raise sqlstate 'PT403' using message = 'Director access is required.';
  end if;
  if coalesce(length(clean_title),0) not between 1 and 120
     or coalesce(length(clean_message),0) not between 1 and 1000 then
    raise exception 'Promotion content is invalid.';
  end if;
  clean_link := public.wp05_validate_campaign_link(p_link);
  select * into preview from public.portal_promotion_previews
    where token = p_token and director_user_id = actor for update;
  if not found or preview.content_digest <>
    encode(sha256(convert_to(
      jsonb_build_array(clean_title,clean_message,clean_link)::text,'UTF8')),'hex') then
    raise exception 'Preview this exact notification before publishing.';
  end if;
  if preview.published_id is not null then return preview.published_id; end if;
  if preview.expires_at <= clock_timestamp() then raise exception 'Preview expired. Preview again.'; end if;
  if (select promotions_paused from public.portal_discretionary_notification_control where singleton) then
    raise exception 'Promotional notifications are paused.';
  end if;
  insert into public.portal_shared_notifications(category,title,message,link,expires_at)
    values ('promotions_offers',clean_title,clean_message,clean_link,clock_timestamp()+interval '14 days')
    returning id into new_id;
  update public.portal_notification_campaign_history set recipient_count =
    public.wp05_campaign_recipient_count(
      (select published_at from public.portal_shared_notifications where id = new_id))
    where notification_id = new_id;
  update public.portal_promotion_previews set published_id = new_id where token = p_token;
  return new_id;
end;
$$;
revoke all on function public.wp05_publish_promotion(uuid,text,text,text) from public,anon;
grant execute on function public.wp05_publish_promotion(uuid,text,text,text) to authenticated;

create function public.wp05_start_shared_push_cursor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.portal_shared_push_cursors(notification_id) values (new.id);
  return new;
end;
$$;
revoke all on function public.wp05_start_shared_push_cursor() from public,anon,authenticated;
create trigger portal_shared_push_cursor_start after insert on public.portal_shared_notifications
  for each row execute function public.wp05_start_shared_push_cursor();

-- Existing public RPC signature and minimum Admin level are preserved.
create or replace function public.publish_furgo_customer_update(p_title text,p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare published_id uuid;
begin
  if auth.uid() is null or not furgo_registration.current_access_allowed()
     or coalesce(public.current_portal_level(auth.uid()),0) < 1 then
    raise sqlstate 'PT403' using message = 'Admin access is required.';
  end if;
  if coalesce(length(btrim(p_title)),0) not between 1 and 120
     or coalesce(length(btrim(p_message)),0) not between 1 and 1000 then
    raise exception 'Enter a title and message for the Furgo update.';
  end if;
  if (select updates_paused from public.portal_discretionary_notification_control where singleton) then
    raise exception 'Furgo Updates are paused.';
  end if;
  insert into public.portal_shared_notifications(category,title,message,expires_at)
    values ('furgo_updates',btrim(p_title),btrim(p_message),clock_timestamp()+interval '30 days')
    returning id into published_id;
  return published_id;
end;
$$;
revoke all on function public.publish_furgo_customer_update(text,text) from public,anon;
grant execute on function public.publish_furgo_customer_update(text,text) to authenticated;

-- One cursor per campaign, no durable recipient fanout. Called by the existing
-- five-minute retry dispatcher after separate Cron activation approval.
create or replace function public.wp05_stage_shared_push_batch(p_limit integer default 100)
returns integer language plpgsql security definer set search_path = '' as $$
declare cursor_row public.portal_shared_push_cursors%rowtype;
declare shared_row public.portal_shared_notifications%rowtype;
declare device record;
declare last_id uuid;
declare scanned integer := 0;
begin
  if session_user <> 'postgres' then raise sqlstate 'PT403' using message = 'Scheduler access is required.'; end if;
  if p_limit is null or p_limit not between 1 and 250 then raise exception 'Batch limit is invalid.'; end if;
  select * into cursor_row from public.portal_shared_push_cursors
    where completed_at is null order by created_at limit 1 for update skip locked;
  if not found then return 0; end if;
  select * into shared_row from public.portal_shared_notifications
    where id = cursor_row.notification_id and expires_at > clock_timestamp();
  if not found then
    update public.portal_shared_push_cursors set completed_at = clock_timestamp()
      where notification_id = cursor_row.notification_id;
    return 0;
  end if;
  if (select case shared_row.category when 'promotions_offers' then promotions_paused
      else updates_paused end from public.portal_discretionary_notification_control where singleton) then return 0; end if;
  for device in select s.id,s.user_id from public.portal_push_subscriptions s
    where s.invalidated_at is null and s.created_at <= shared_row.published_at
      and (cursor_row.last_subscription_id is null or s.id > cursor_row.last_subscription_id)
    order by s.id limit p_limit loop
    scanned := scanned + 1;
    last_id := device.id;
    if public.customer_shared_notification_eligible(device.user_id,shared_row.published_at)
       and public.wp05_shared_channel_visible(device.user_id,shared_row.category,
         'browser',shared_row.published_at)
       and public.customer_shared_notification_read_at(device.user_id,shared_row.id,
         shared_row.category,shared_row.published_at) is null
       and public.customer_notification_preference_enabled(
         (select preferences from public.portal_notification_preferences where user_id = device.user_id),
         shared_row.category,'browser') then
      begin
        insert into public.portal_push_delivery_queue
          (recipient_user_id,subscription_id,notification_kind,notification_id,status,next_attempt_at)
        values (device.user_id,device.id,'shared',shared_row.id,'pending',clock_timestamp())
        on conflict (notification_kind,notification_id,subscription_id) do nothing;
      exception when raise_exception then
        -- A preference, subscription or registration can change mid-batch.
        null;
      end;
    end if;
  end loop;
  update public.portal_shared_push_cursors set last_subscription_id = last_id,
    completed_at = case when scanned < p_limit then clock_timestamp() else null end
    where notification_id = cursor_row.notification_id;
  return scanned;
end;
$$;
revoke all on function public.wp05_stage_shared_push_batch(integer) from public,anon,authenticated,service_role;

create function public.wp05_cleanup_promotion_previews(p_limit integer default 500)
returns integer language plpgsql security definer set search_path = '' as $$
declare removed integer;
begin
  if session_user <> 'postgres' then raise sqlstate 'PT403' using message = 'Operator access is required.'; end if;
  with victim as (select token from public.portal_promotion_previews
    where expires_at < clock_timestamp() - interval '1 day'
    order by expires_at limit least(greatest(coalesce(p_limit,500),1),1000))
  delete from public.portal_promotion_previews p using victim where p.token = victim.token;
  get diagnostics removed = row_count;
  return removed;
end;
$$;
revoke all on function public.wp05_cleanup_promotion_previews(integer) from public,anon,authenticated,service_role;

-- One daily operator call covers the original cleanup and short-lived
-- preview tokens. Dry-run remains the default for the combined report.
create function public.wp05_notification_maintenance(
  p_dry_run boolean default true,p_batch integer default 500
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
declare first_eligible jsonb;
declare deleted_total jsonb := '{}'::jsonb;
declare item record;
declare batches integer := 0;
declare started_at timestamptz := clock_timestamp();
declare eligible integer;
declare removed integer := 0;
declare preview_step integer;
begin
  if session_user <> 'postgres' then raise sqlstate 'PT403' using message = 'Operator access is required.'; end if;
  loop
    result := public.wp05_notification_cleanup(coalesce(p_dry_run,true),p_batch);
    exit when result ? 'busy';
    batches := batches + 1;
    if batches = 1 then first_eligible := result->'eligible'; end if;
    for item in select key,value from jsonb_each_text(result->'deleted') loop
      deleted_total := jsonb_set(deleted_total,array[item.key],
        to_jsonb(coalesce((deleted_total->>item.key)::integer,0) + item.value::integer));
    end loop;
    exit when coalesce(p_dry_run,true) or result->>'pending' <> 'true'
      or batches >= 4 or clock_timestamp() - started_at >= interval '20 seconds';
  end loop;
  select count(*) into eligible from public.portal_promotion_previews
    where expires_at < clock_timestamp() - interval '1 day';
  if not coalesce(p_dry_run,true) then
    for batches in 1..4 loop
      preview_step := public.wp05_cleanup_promotion_previews(least(greatest(coalesce(p_batch,500),1),1000));
      removed := removed + preview_step;
      exit when preview_step < least(greatest(coalesce(p_batch,500),1),1000)
        or clock_timestamp() - started_at >= interval '20 seconds';
    end loop;
  end if;
  return result || jsonb_build_object('eligible',coalesce(first_eligible,result->'eligible'),
    'deleted',deleted_total,'cleanup_pending',coalesce(result->'pending','true'::jsonb),
    'promotion_previews',jsonb_build_object('eligible',eligible,'deleted',removed,
      'pending',eligible > removed));
end;
$$;
revoke all on function public.wp05_notification_maintenance(boolean,integer)
  from public,anon,authenticated,service_role;
commit;
