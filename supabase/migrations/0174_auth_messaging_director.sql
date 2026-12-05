begin;

create function furgo_registration.messaging_director(actor uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.portal_access
    where user_id=actor and level='director'
  ) and furgo_registration.access_allowed(actor);
$$;

create function public.auth_messaging_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  my_day date := (statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date;
  utc_day date := (statement_timestamp() at time zone 'UTC')::date;
  month_start date := date_trunc('month',my_day::timestamp)::date;
  utc_month date := date_trunc('month',utc_day::timestamp)::date;
begin
  if not furgo_registration.messaging_director(auth.uid()) or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message='Director access is required.';
  end if;
  return jsonb_build_object(
    'enrollmentEnabled',(select enabled from furgo_registration.settings where singleton),
    'dayReset',(my_day+1)::timestamp at time zone 'Asia/Kuala_Lumpur',
    'monthReset',(month_start+interval '1 month') at time zone 'Asia/Kuala_Lumpur',
    'providerDayReset',(utc_day+1)::timestamp at time zone 'UTC',
    'providerMonthReset',(utc_month+interval '1 month') at time zone 'UTC',
    'channels',(select jsonb_agg(to_jsonb(l) || jsonb_build_object(
      'dayUsed',coalesce((select attempts from furgo_registration.delivery_days where zone='Asia/Kuala_Lumpur' and day=my_day and channel=l.channel),0),
      'monthUsed',(select coalesce(sum(attempts),0) from furgo_registration.delivery_days where zone='Asia/Kuala_Lumpur' and day>=month_start and channel=l.channel),
      'providerDayUsed',coalesce((select attempts from furgo_registration.delivery_days where zone='UTC' and day=utc_day and channel=l.channel),0),
      'providerMonthUsed',(select coalesce(sum(attempts),0) from furgo_registration.delivery_days where zone='UTC' and day>=utc_month and channel=l.channel),
      'hourUsed',(select count(*) from furgo_registration.deliveries where channel=l.channel and sent_at>statement_timestamp()-interval '1 hour'),
      'monthReservedMinor',(select coalesce(sum(reserved_minor),0) from furgo_registration.delivery_days where zone='Asia/Kuala_Lumpur' and day>=month_start and channel=l.channel),
      'statuses',(select coalesce(jsonb_object_agg(status,total),'{}'::jsonb) from (
        select coalesce(delivery_status,'unknown') status,count(*) total
        from furgo_registration.deliveries where channel=l.channel and sent_at>=statement_timestamp()-interval '30 days'
        group by 1
      ) grouped),
      'history',(select coalesce(jsonb_agg(jsonb_build_object('date',day,'attempts',attempts) order by day desc),'[]'::jsonb)
        from furgo_registration.delivery_days where zone='Asia/Kuala_Lumpur' and day>=my_day-29 and channel=l.channel),
      'monthlyHistory',(select coalesce(jsonb_agg(to_jsonb(m) order by m.month desc),'[]'::jsonb) from (
        select date_trunc('month',day::timestamp)::date as "month",sum(attempts) as attempts
        from furgo_registration.delivery_days where zone='Asia/Kuala_Lumpur' and day>=month_start-interval '11 months' and channel=l.channel group by 1
      ) m)
    ) order by channel) from furgo_registration.delivery_limits l),
    'blocks',(select coalesce(jsonb_agg(to_jsonb(b) order by b.last_at desc),'[]'::jsonb) from (
      select channel,hour,reason,occurrences,last_at from furgo_registration.delivery_blocks
      where hour>=statement_timestamp()-interval '30 days' order by last_at desc limit 100
    ) b),
    'recentDeliveries',(select coalesce(jsonb_agg(to_jsonb(d) order by d.sent_at desc),'[]'::jsonb) from (
      select channel,sent_at,action,coalesce(delivery_status,'unknown') status,left(recipient,8) recipient_reference
      from furgo_registration.deliveries where sent_at>=statement_timestamp()-interval '30 days'
      order by sent_at desc limit 100
    ) d),
    'audit',(select coalesce(jsonb_agg(to_jsonb(a) order by a.changed_at desc),'[]'::jsonb) from (
      select changed_at,left(encode(sha256(convert_to(director::text,'UTF8')),'hex'),8) as director,
        previous,current from furgo_registration.delivery_settings_audit order by id desc limit 30
    ) a),
    'alerts',(select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc),'[]'::jsonb)
      from furgo_registration.delivery_alerts a where a.month>=month_start)
  );
end;
$$;

create function public.auth_messaging_alerts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not furgo_registration.messaging_director(auth.uid()) or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message='Director access is required.';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(a) order by created_at desc),'[]'::jsonb)
    from furgo_registration.delivery_alerts a
    where month=date_trunc('month',statement_timestamp() at time zone 'Asia/Kuala_Lumpur')::date);
end;
$$;

create function public.set_auth_messaging_limits(medium text, expected jsonb, next_limits jsonb, pause_enrollment boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare old_settings furgo_registration.delivery_limits%rowtype;
declare new_settings furgo_registration.delivery_limits%rowtype;
begin
  if not furgo_registration.messaging_director(auth.uid()) or not furgo_registration.current_access_allowed() then
    raise sqlstate 'PT403' using message='Director access is required.';
  end if;
  if pause_enrollment is true then
    update furgo_registration.settings set enabled=false where singleton and enabled;
    if found then
      insert into furgo_registration.delivery_settings_audit(director,previous,current)
      values(auth.uid(),'{"enrollmentEnabled":true}','{"enrollmentEnabled":false}');
    end if;
    return;
  end if;
  if medium is null or medium not in ('email','whatsapp') or jsonb_typeof(next_limits) is distinct from 'object' then
    raise sqlstate 'PT400' using message='Invalid messaging settings.';
  end if;
  if medium = 'email' and next_limits ?| array['ip_hour','ip_day'] then
    raise sqlstate 'PT400' using message='IP limits apply to WhatsApp only.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('furgo-auth-delivery:' || medium,0));
  select * into strict old_settings from furgo_registration.delivery_limits where channel=medium for update;
  if to_jsonb(old_settings) is distinct from expected then
    raise sqlstate 'PT409' using message='Settings changed. Reload and try again.';
  end if;
  select * into new_settings from jsonb_populate_record(old_settings,next_limits - 'channel');
  update furgo_registration.delivery_limits set
    enabled=new_settings.enabled,recipient_hour=new_settings.recipient_hour,recipient_day=new_settings.recipient_day,
    actor_hour=new_settings.actor_hour,actor_day=new_settings.actor_day,ip_hour=new_settings.ip_hour,ip_day=new_settings.ip_day,
    global_hour=new_settings.global_hour,global_day=new_settings.global_day,global_month=new_settings.global_month
  where channel=medium;
  if new_settings is distinct from old_settings then
    insert into furgo_registration.delivery_settings_audit(director,previous,current)
    values(auth.uid(),to_jsonb(old_settings),to_jsonb(new_settings));
  end if;
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
  raise sqlstate 'PT400' using message='Enter limits within the permitted range.';
end;
$$;

-- Cron retries blocked recipients later. Admission and the one-attempt record
-- commit together before a provider call. Uncertain outcomes are never resent.
create function public.claim_auth_usage_alerts() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare item record;
declare result jsonb := '[]'::jsonb;
declare event_key text;
begin
  perform pg_advisory_xact_lock(hashtextextended('furgo-auth-delivery:email',0));
  if not exists(select from furgo_registration.delivery_limits where channel='email' and enabled) then return result; end if;
  for item in
    select a.channel,a.month,a.used,a.quota,u.id,lower(btrim(u.email)) address
    from furgo_registration.delivery_alerts a
    join public.portal_access p on p.level='director'
    join auth.users u on u.id=p.user_id
    where a.month=date_trunc('month',clock_timestamp() at time zone 'Asia/Kuala_Lumpur')::date
      and u.email_confirmed_at is not null and nullif(btrim(u.email),'') is not null
      and furgo_registration.messaging_director(u.id)
      and not exists(select from furgo_registration.delivery_alert_attempts t where t.channel=a.channel and t.month=a.month and t.director=u.id)
    order by a.created_at,u.id limit 10
  loop
    event_key := 'usage:' || item.channel || ':' || item.month || ':' || item.id;
    if furgo_registration.admit_delivery('email',event_key,array[item.address],false,item.id,null,'usage_alert') then
      insert into furgo_registration.delivery_alert_attempts(channel,month,director) values(item.channel,item.month,item.id);
      result := result || jsonb_build_array(to_jsonb(item) || jsonb_build_object('event_key',event_key));
    end if;
  end loop;
  return result;
end;
$$;

revoke execute on function furgo_registration.messaging_director(uuid),
  public.auth_messaging_overview(),public.auth_messaging_alerts(),public.set_auth_messaging_limits(text,jsonb,jsonb,boolean),
  public.claim_auth_usage_alerts() from public,anon,authenticated,service_role;
grant execute on function public.auth_messaging_overview(),public.auth_messaging_alerts(),
  public.set_auth_messaging_limits(text,jsonb,jsonb,boolean) to authenticated;
grant execute on function public.claim_auth_usage_alerts() to service_role;

notify pgrst,'reload schema';
commit;
