begin;

update furgo_registration.settings set enabled = false;

create table furgo_registration.delivery_limits (
  channel text primary key check (channel in ('email','whatsapp')),
  enabled boolean not null default true,
  recipient_hour integer not null default 3 check (recipient_hour between 1 and 3),
  recipient_day integer not null default 5 check (recipient_day between 1 and 5),
  actor_hour integer not null default 3 check (actor_hour between 1 and 3),
  actor_day integer not null default 5 check (actor_day between 1 and 5),
  ip_hour integer,
  ip_day integer,
  global_hour integer not null default 30 check (global_hour between 1 and 30),
  global_day integer not null check (global_day between 1 and case channel when 'email' then 90 else 100 end),
  global_month integer not null check (global_month between 1 and case channel when 'email' then 2700 else 1000 end),
  constraint messaging_ip_limits_whatsapp_only check (
    (channel = 'email' and ip_hour is null and ip_day is null)
    or (channel = 'whatsapp' and ip_hour is not null and ip_day is not null
      and ip_hour between 1 and 5 and ip_day between 1 and 15)
  )
);
insert into furgo_registration.delivery_limits(channel,global_day,global_month,ip_hour,ip_day)
values ('email',90,2700,null,null),('whatsapp',100,1000,5,15);

alter table furgo_registration.customers add column send_ip_key text;
alter table furgo_registration.deliveries add column ip_key text, add column action text;
create index registration_deliveries_ip on furgo_registration.deliveries(channel,ip_key,sent_at)
  where ip_key is not null;

-- Store calendar totals separately so the 30-day privacy deletion cannot erase
-- usage from longer calendar months. UTC totals additionally protect Resend.
create table furgo_registration.delivery_days (
  channel text not null references furgo_registration.delivery_limits,
  zone text not null check (zone in ('Asia/Kuala_Lumpur','UTC')),
  day date not null,
  attempts integer not null,
  reserved_minor integer not null,
  primary key(channel,zone,day)
);
insert into furgo_registration.delivery_days
select d.channel,z.zone,(d.sent_at at time zone z.zone)::date,count(*)::integer,sum(d.cost_minor)::integer
from furgo_registration.deliveries d
cross join (values ('Asia/Kuala_Lumpur'),('UTC')) z(zone)
group by 1,2,3;

create table furgo_registration.delivery_blocks (
  channel text not null references furgo_registration.delivery_limits,
  hour timestamptz not null,
  reason text not null,
  occurrences bigint not null default 1,
  last_at timestamptz not null,
  primary key(channel,hour,reason)
);
create table furgo_registration.delivery_settings_audit (
  id bigint generated always as identity primary key,
  director uuid not null,
  changed_at timestamptz not null default clock_timestamp(),
  previous jsonb not null,
  current jsonb not null
);
create table furgo_registration.delivery_alerts (
  channel text not null references furgo_registration.delivery_limits,
  month date not null,
  used integer not null,
  quota integer not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key(channel,month)
);
create table furgo_registration.delivery_alert_attempts (
  channel text not null,
  month date not null,
  director uuid not null,
  attempted_at timestamptz not null default clock_timestamp(),
  primary key(channel,month,director),
  foreign key (channel,month) references furgo_registration.delivery_alerts on delete cascade
);

alter table furgo_registration.delivery_limits enable row level security;
alter table furgo_registration.delivery_days enable row level security;
alter table furgo_registration.delivery_blocks enable row level security;
alter table furgo_registration.delivery_settings_audit enable row level security;
alter table furgo_registration.delivery_alerts enable row level security;
alter table furgo_registration.delivery_alert_attempts enable row level security;
revoke all on furgo_registration.delivery_limits,furgo_registration.delivery_days,
  furgo_registration.delivery_blocks,furgo_registration.delivery_settings_audit,
  furgo_registration.delivery_alerts,furgo_registration.delivery_alert_attempts from public,anon,authenticated,service_role;

create function furgo_registration.note_delivery_block(medium text, reason text)
returns void language sql security definer set search_path = '' as $$
  insert into furgo_registration.delivery_blocks(channel,hour,reason,last_at)
    values (medium,date_trunc('hour',statement_timestamp(),'UTC'),reason,statement_timestamp())
    on conflict(channel,hour,reason) do update set
      occurrences = furgo_registration.delivery_blocks.occurrences + 1, last_at = excluded.last_at;
$$;

create function furgo_registration.admit_delivery(
  medium text, hook_id text, recipients text[], verification boolean, actor uuid, trusted_ip_key text, action_name text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  limits furgo_registration.delivery_limits%rowtype;
  requested integer := cardinality(recipients);
  instant timestamptz;
  malaysia_day date;
  month_start date;
  window_start timestamptz;
  day_start timestamptz;
  prior_month integer;
  budget record;
  reason text;
  address text;
  address_key text;
  cost integer := 0;
begin
  if medium not in ('email','whatsapp') or actor is null or hook_id is null or length(hook_id) not between 1 and 160
    or requested is null or requested not between 1 and 2 or (medium = 'whatsapp' and requested <> 1)
    or (select count(distinct a) from unnest(recipients) a) <> requested
    or action_name is null or action_name !~ '^[a-z_]{1,40}$' or verification is null
    or (medium = 'email' and trusted_ip_key is not null)
    or (medium = 'whatsapp' and coalesce(trusted_ip_key,'') !~ '^[0-9a-f]{64}$') then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('furgo-auth-delivery:' || medium,0));
  instant := clock_timestamp();
  malaysia_day := (instant at time zone 'Asia/Kuala_Lumpur')::date;
  month_start := date_trunc('month',malaysia_day::timestamp)::date;
  day_start := malaysia_day::timestamp at time zone 'Asia/Kuala_Lumpur';
  window_start := instant - interval '1 hour';
  select * into strict limits from furgo_registration.delivery_limits where channel = medium;
  if exists(select from furgo_registration.deliveries where channel=medium and event_id=hook_id) then return false; end if;

  select coalesce(sum(attempts),0)::integer into prior_month from furgo_registration.delivery_days
    where channel=medium and zone='Asia/Kuala_Lumpur' and day >= month_start;
  if not limits.enabled then reason := 'disabled';
  elsif prior_month + requested > limits.global_month then reason := 'global_month';
  elsif exists(select from furgo_registration.delivery_days where channel=medium and zone='Asia/Kuala_Lumpur'
         and day=malaysia_day and attempts + requested > limits.global_day) then reason := 'global_day';
  elsif medium='email' and (
    coalesce((select attempts from furgo_registration.delivery_days where channel=medium and zone='UTC'
      and day=(instant at time zone 'UTC')::date),0) + requested > limits.global_day
    or (select coalesce(sum(attempts),0) from furgo_registration.delivery_days where channel=medium and zone='UTC'
      and day >= date_trunc('month',instant at time zone 'UTC')::date) + requested > limits.global_month
  ) then reason := 'provider_window';
  elsif (select count(*) from furgo_registration.deliveries where channel=medium and sent_at>window_start) + requested > limits.global_hour then reason := 'global_hour';
  elsif (select count(*) from furgo_registration.deliveries where channel=medium and user_id=actor and sent_at>window_start) + requested > limits.actor_hour
     or (select count(*) from furgo_registration.deliveries where channel=medium and user_id=actor and sent_at>=day_start) + requested > limits.actor_day then reason := 'account_limit';
  elsif medium='whatsapp' and (
       (select count(*) from furgo_registration.deliveries where channel=medium and ip_key=trusted_ip_key and sent_at>window_start) + requested > limits.ip_hour
    or (select count(*) from furgo_registration.deliveries where channel=medium and ip_key=trusted_ip_key and sent_at>=day_start) + requested > limits.ip_day
  ) then reason := 'network_limit';
  end if;

  if medium='whatsapp' and reason is null then
    select whatsapp_max_cost_minor as per_message,whatsapp_monthly_budget_minor as monthly
      into budget from furgo_registration.settings where enabled;
    if not found or budget.per_message <= 0 or
      (select coalesce(sum(reserved_minor),0) from furgo_registration.delivery_days
       where channel=medium and zone='Asia/Kuala_Lumpur' and day>=month_start) + budget.per_message > budget.monthly then
      reason := 'budget_or_enrollment';
    else
      cost := budget.per_message;
    end if;
  end if;

  if reason is null and verification and exists (
    select from furgo_registration.deliveries where channel=medium and user_id=actor
      and is_verification and sent_at > instant-interval '60 seconds'
  ) then reason := 'cooldown'; end if;

  if reason is null then
    foreach address in array recipients loop
      if (medium='email' and (length(address)>254 or address <> lower(btrim(address))
          or address !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$'))
        or (medium='whatsapp' and address !~ '^\+601(1[0-9]{8}|[02-9][0-9]{7})$') then return false; end if;
      address_key := encode(sha256(convert_to(address,'UTF8')),'hex');
      if (select count(*) from furgo_registration.deliveries where channel=medium and recipient=address_key and sent_at>window_start) >= limits.recipient_hour
        or (select count(*) from furgo_registration.deliveries where channel=medium and recipient=address_key and sent_at>=day_start) >= limits.recipient_day then
        reason := 'recipient_limit';
      elsif verification and exists(select from furgo_registration.deliveries where channel=medium and recipient=address_key
          and is_verification and sent_at > instant-interval '60 seconds') then reason := 'cooldown';
      end if;
      exit when reason is not null;
    end loop;
  end if;

  if reason is not null then
    perform furgo_registration.note_delivery_block(medium,reason);
    return false;
  end if;

  insert into furgo_registration.deliveries(channel,event_id,recipient,sent_at,user_id,is_verification,cost_minor,ip_key,action)
    select medium,hook_id,encode(sha256(convert_to(a,'UTF8')),'hex'),instant,actor,verification,cost,trusted_ip_key,action_name
    from unnest(recipients) a;
  insert into furgo_registration.delivery_days(channel,zone,day,attempts,reserved_minor)
    select medium,z.zone,(instant at time zone z.zone)::date,requested,requested*cost
    from (values('Asia/Kuala_Lumpur'),('UTC')) z(zone)
    on conflict(channel,zone,day) do update set
      attempts=furgo_registration.delivery_days.attempts+excluded.attempts,
      reserved_minor=furgo_registration.delivery_days.reserved_minor+excluded.reserved_minor;
  if (prior_month + requested)*5 >= limits.global_month*4 then
    insert into furgo_registration.delivery_alerts(channel,month,used,quota) values(medium,month_start,prior_month+requested,limits.global_month)
      on conflict(channel,month) do nothing;
  end if;
  return true;
end;
$$;

-- Require the signed Auth account id for all native email actions.
create function public.reserve_auth_email(hook_id text, recipients text[], verification boolean, actor uuid, action_name text)
returns boolean language sql security definer set search_path = '' as $$
  select furgo_registration.admit_delivery('email',hook_id,recipients,verification,actor,null,action_name);
$$;
revoke execute on function public.reserve_auth_email(text,text[],boolean) from service_role;

-- Bind the gateway IP to the existing short-lived, service-only send permit.
create function public.arm_registration_phone(actor uuid, trusted_ip inet)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if trusted_ip is null then return '{"result":"unavailable"}'; end if;
  result := public.arm_registration_phone(actor);
  if result->>'result'='cooldown' then
    select result || jsonb_build_object('retryAt',greatest(send_permit_until,dispatch_at+interval '60 seconds'))
      into result from furgo_registration.customers where user_id=actor;
  elsif result->>'result'='ready' then
    update furgo_registration.customers set send_ip_key=encode(sha256(convert_to(regexp_replace(host(trusted_ip),'^::ffff:',''),'UTF8')),'hex')
      where user_id=actor;
  end if;
  return result;
end;
$$;
revoke execute on function public.arm_registration_phone(uuid) from service_role;

create or replace function public.reserve_registration_whatsapp(actor uuid, phone text, hook_id text, dispatch uuid, sealed_otp text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r furgo_registration.customers%rowtype;
begin
  select * into r from furgo_registration.customers where user_id=actor for update;
  if not found or r.completed_at is not null or r.send_permit_until <= clock_timestamp()
    or r.send_permit_until is null or r.send_ip_key is null or phone is distinct from r.pending_phone
    or sealed_otp is null or length(sealed_otp) not between 40 and 512 then return false; end if;

  if not furgo_registration.admit_delivery('whatsapp',hook_id,array[phone],true,actor,r.send_ip_key,'phone_verification') then
    update furgo_registration.customers set send_permit_until=null,send_ip_key=null where user_id=actor;
    return false;
  end if;
  update furgo_registration.customers set send_permit_until=null,send_ip_key=null,dispatch_id=dispatch,
    delivery_hook_id=hook_id,dispatch_at=clock_timestamp(),envelope=sealed_otp,native_sent_at=null,
    attempts=0,permit_verification=false where user_id=actor;
  return true;
end;
$$;

create function public.record_auth_email_delivery(hook_id text, address text, message_id text, status text)
returns void language sql security definer set search_path = '' as $$
  update furgo_registration.deliveries d set provider_id=coalesce(d.provider_id,message_id),
    delivery_status=case
      when status='failed' then 'failed'
      when d.delivery_status='failed' then 'failed'
      when status='delivered' or d.delivery_status='delivered' then 'delivered'
      else status end
  where d.channel='email' and status in ('accepted','delivered','failed','unknown')
    and ((message_id is not null and d.provider_id=message_id)
      or (hook_id is not null and d.event_id=hook_id and
          (address is null or d.recipient=encode(sha256(convert_to(lower(btrim(address)),'UTF8')),'hex'))
          and (d.provider_id is null or d.provider_id=message_id)));
$$;

create function public.record_auth_messaging_block(medium text, reason text)
returns void language sql security definer set search_path = '' as $$
  select furgo_registration.note_delivery_block(medium,reason)
    where medium in ('email','whatsapp') and reason in ('captcha','provider_configuration','untrusted_network','otp_locked','otp_expired','otp_incorrect');
$$;

create function public.purge_auth_messaging_details()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from furgo_registration.deliveries where sent_at < clock_timestamp()-interval '30 days';
  delete from furgo_registration.delivery_blocks where hour < clock_timestamp()-interval '30 days';
  update furgo_registration.customers set envelope=null,permit_verification=false
    where completed_at is null and envelope is not null and dispatch_at < clock_timestamp()-interval '5 minutes 15 seconds';
  update furgo_registration.customers set send_ip_key=null
    where send_ip_key is not null and (send_permit_until is null or send_permit_until < clock_timestamp());
end;
$$;

revoke execute on function furgo_registration.note_delivery_block(text,text),
  furgo_registration.admit_delivery(text,text,text[],boolean,uuid,text,text),
  public.reserve_auth_email(text,text[],boolean,uuid,text),
  public.arm_registration_phone(uuid,inet), public.record_auth_email_delivery(text,text,text,text),
  public.record_auth_messaging_block(text,text),public.purge_auth_messaging_details() from public,anon,authenticated;
grant execute on function public.reserve_auth_email(text,text[],boolean,uuid,text),
  public.arm_registration_phone(uuid,inet), public.record_auth_email_delivery(text,text,text,text),
  public.record_auth_messaging_block(text,text),public.purge_auth_messaging_details() to service_role;

notify pgrst,'reload schema';
commit;
