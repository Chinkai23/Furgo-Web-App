\set ON_ERROR_STOP on
begin;
create function pg_temp.expect(result boolean, label text) returns void language plpgsql as $$
begin if result is not true then raise exception 'Failed: %',label; end if; end $$;

select pg_temp.expect(not has_function_privilege('service_role','public.reserve_auth_email(text,text[],boolean)','execute')
  and not has_function_privilege('authenticated','public.reserve_auth_email(text,text[],boolean,uuid,text)','execute')
  and not has_function_privilege('authenticated','public.arm_registration_phone(uuid,inet)','execute'),
  'service-only send paths and obsolete email signature disabled');

select pg_temp.expect(count(*)=2 and bool_and(recipient_hour=3 and recipient_day=5 and actor_hour=3 and actor_day=5
  and (case channel when 'email' then ip_hour is null and ip_day is null else ip_hour=5 and ip_day=15 end)
  and global_hour=30
  and global_day=case channel when 'email' then 90 else 100 end
  and global_month=case channel when 'email' then 2700 else 1000 end),
  'both channels start at approved ceilings with IP limits only for WhatsApp') from furgo_registration.delivery_limits;

select pg_temp.expect(not furgo_registration.admit_delivery('email','unsupported-email-ip',array['fixture@example.test'],false,
  '10000000-0000-4000-8000-000000000008',repeat('a',64),'recovery'), 'email admission cannot apply a custom network key');

insert into public.portal_access(user_id,level) values
  ('00000000-0000-4000-8000-000000001690','director'),
  ('00000000-0000-4000-8000-000000002001','manager');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000002001',true);
do $$ begin
  perform public.auth_messaging_overview();
  raise exception 'Non-director read auth settings';
exception when sqlstate 'PT403' then null; end $$;
do $$ begin
  perform public.set_auth_messaging_limits(null,null,null,true);
  raise exception 'Non-director paused registration';
exception when sqlstate 'PT403' then null; end $$;
reset role;

-- Settings are applied without touching consumption. A secure change counts
-- both recipients, a replay never reserves, and notification mail shares all caps.
set local role service_role;
select pg_temp.expect(public.reserve_auth_email('two',array['one@example.test','two@example.test'],true,
 '00000000-0000-4000-8000-000000001690','email_change'),'both change recipients reserved');
select pg_temp.expect(not public.reserve_auth_email('two',array['one@example.test','two@example.test'],true,
 '00000000-0000-4000-8000-000000001690','email_change'),'retry cannot reserve again');
select pg_temp.expect(not public.reserve_auth_email('cooldown',array['three@example.test'],true,
 '00000000-0000-4000-8000-000000001690','recovery'),'account confirmation cooldown');
select pg_temp.expect(public.reserve_auth_email('third',array['three@example.test'],false,
 '00000000-0000-4000-8000-000000001690','password_changed'),'security notifications share quota');
select pg_temp.expect(not public.reserve_auth_email('fourth',array['four@example.test'],false,
 '00000000-0000-4000-8000-000000001690','identity_linked'),'account hourly quota');
select public.record_auth_email_delivery('two','two@example.test','mock-email-two','accepted');
select public.record_auth_email_delivery(null,null,'mock-email-two','delivered');
reset role;

select pg_temp.expect(count(*)=3 and count(*) filter (where delivery_status='delivered')=1,'recipient count and status verified')
  from furgo_registration.deliveries where channel='email';
update furgo_registration.delivery_limits set global_month=4 where channel='email';
select pg_temp.expect(furgo_registration.admit_delivery('email','threshold',array['alert@example.test'],false,
  '00000000-0000-4000-8000-000000002001',null,'recovery'),'threshold admission');
select pg_temp.expect(count(*)=1,'one portal alert in the month') from furgo_registration.delivery_alerts;
select pg_temp.expect(public.claim_auth_usage_alerts()='[]'::jsonb,'alert cannot exceed exhausted email quota');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001690',true);
select pg_temp.expect((public.auth_messaging_overview()->>'enrollmentEnabled')::boolean is false
  and jsonb_array_length(public.auth_messaging_alerts())=1,'director sees paused enrollment and independent portal alert');
reset role;

-- Keep the authoritative aggregate after privacy expiration and check both
-- Malaysia and UTC (provider) windows independently.
update furgo_registration.deliveries set sent_at=now()-interval '31 days' where channel='email';
select public.purge_auth_messaging_details();
select pg_temp.expect(not exists(select from furgo_registration.deliveries where channel='email'),'privacy purge removed detailed sends');
select pg_temp.expect(not furgo_registration.admit_delivery('email','new',array['another@example.test'],false,
  '00000000-0000-4000-8000-000000002001',null,'recovery'),'retention does not reset consumed monthly quota');
update furgo_registration.delivery_limits set enabled=false where channel='email';
select pg_temp.expect(public.claim_auth_usage_alerts()='[]'::jsonb,'email emergency stop prevents email alert admission');

-- Enable only the disposable fixture to isolate the WhatsApp scopes.
update furgo_registration.settings set enabled=true, policy_published=true, terms_effective_date='2020-01-01',privacy_effective_date='2020-01-01',
  terms_updated_date='2020-01-01', privacy_updated_date='2020-01-01', terms_url='https://example.test/t',privacy_url='https://example.test/p',captcha_site_key='qa',
  whatsapp_max_cost_minor=6,whatsapp_monthly_budget_minor=12000 where singleton;
select pg_temp.expect(not furgo_registration.admit_delivery('whatsapp','no-network',array['+60123456780'],true,
  '10000000-0000-4000-8000-000000000000',null,'phone_verification'),'missing verified network fails closed');
select pg_temp.expect(bool_and(furgo_registration.admit_delivery('whatsapp','phone-'||n,
  array['+6012345678'||n],true,('10000000-0000-4000-8000-00000000000'||n)::uuid,repeat('a',64),'phone_verification')),
  'five different accounts and recipients admitted on the same IP') from generate_series(0,4) n;
select pg_temp.expect(not furgo_registration.admit_delivery('whatsapp','ip-bound',array['+60123456785'],true,
  '10000000-0000-4000-8000-000000000005',repeat('a',64),'phone_verification'),'sixth send on the same IP denied');
select pg_temp.expect(not furgo_registration.admit_delivery('whatsapp','invalid-phone',array['+441234567890'],true,
  '10000000-0000-4000-8000-000000000005',repeat('b',64),'phone_verification'),'only Malaysian mobiles allowed');
select pg_temp.expect(count(*)=5,'blocked attempts did not consume quota') from furgo_registration.deliveries where channel='whatsapp';

update furgo_registration.delivery_limits set global_month=6,ip_day=1 where channel='whatsapp';
select pg_temp.expect(furgo_registration.admit_delivery('whatsapp','day-ip-1',array['+60123456786'],true,
  '10000000-0000-4000-8000-000000000006',repeat('b',64),'phone_verification'),'independent IP can use remaining monthly unit');
select pg_temp.expect(not furgo_registration.admit_delivery('whatsapp','month-end',array['+60123456787'],true,
  '10000000-0000-4000-8000-000000000007',repeat('c',64),'phone_verification'),'monthly cap blocks a new scope');
update furgo_registration.delivery_limits set global_month=1000 where channel='whatsapp';
select pg_temp.expect(not furgo_registration.admit_delivery('whatsapp','day-ip-2',array['+60123456787'],true,
  '10000000-0000-4000-8000-000000000007',repeat('b',64),'phone_verification'),'daily IP binds independently of hourly cap');

-- Simulate a provider window with different consumption from the Malaysia day.
update furgo_registration.delivery_limits set enabled=true,global_month=2700 where channel='email';
update furgo_registration.delivery_days set attempts=90 where channel='email' and zone='UTC';
select pg_temp.expect(not furgo_registration.admit_delivery('email','provider-day',array['later@example.test'],false,
  '10000000-0000-4000-8000-000000000007',null,'identity_linked'),'UTC provider daily ceiling is independent');
update furgo_registration.delivery_days set attempts=4 where channel='email' and zone='UTC';

select pg_temp.expect(jsonb_array_length(public.claim_auth_usage_alerts())=2,
  'eligible Director email reserves once for each channel');
select pg_temp.expect(public.claim_auth_usage_alerts()='[]'::jsonb
  and (select count(*) from furgo_registration.deliveries where action='usage_alert')=2,
  'dedup survives re-running the job and charges both email sends');
update furgo_registration.delivery_limits set recipient_day=1,actor_day=1 where channel='email';
select pg_temp.expect(furgo_registration.admit_delivery('email','daily-recipient',array['daily@example.test'],false,
  '10000000-0000-4000-8000-000000000007',null,'identity_linked'),'one send is below the adjusted ceilings');
select pg_temp.expect(not furgo_registration.admit_delivery('email','same-recipient',array['daily@example.test'],false,
  '10000000-0000-4000-8000-000000000008',null,'identity_linked'),'recipient day binds across accounts');
select pg_temp.expect(not furgo_registration.admit_delivery('email','same-actor',array['different@example.test'],false,
  '10000000-0000-4000-8000-000000000007',null,'identity_linked'),'account day binds across recipients');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001690',true);
do $$ declare current_limits jsonb;
begin
  select x - array['dayUsed','monthUsed','providerDayUsed','providerMonthUsed','hourUsed',
    'monthReservedMinor','statuses','history','monthlyHistory']
    into current_limits from jsonb_array_elements(public.auth_messaging_overview()->'channels') x where x->>'channel'='email';
  begin
    perform public.set_auth_messaging_limits('email',current_limits,'{"global_hour":31}',false);
    raise exception 'Director write exceeded the approved ceiling';
  exception when sqlstate 'PT400' then null;
  end;
  begin
    perform public.set_auth_messaging_limits('email',current_limits,'{"ip_hour":3}',false);
    raise exception 'Director write assigned a custom email IP limit';
  exception when sqlstate 'PT400' then null;
  end;
  perform public.set_auth_messaging_limits('email',current_limits,'{"global_hour":29}',false);
  begin
    perform public.set_auth_messaging_limits('email',current_limits,'{"global_hour":28}',false);
    raise exception 'Stale settings update succeeded';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.set_auth_messaging_limits(null,null,null,true);
end $$;
reset role;
select pg_temp.expect((select not enabled from furgo_registration.settings where singleton)
  and (select count(*)=2 from furgo_registration.delivery_settings_audit)
  and (select sum(attempts)=7 from furgo_registration.delivery_days where channel='email' and zone='Asia/Kuala_Lumpur'),
  'Director ceiling and stale-write rejection, pause audit, and unchanged consumption');
rollback;
\echo PASS Auth messaging quotas, retention, masked Director access, alerts and WhatsApp trusted IP
