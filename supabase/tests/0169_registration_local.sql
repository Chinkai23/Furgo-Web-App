\set ON_ERROR_STOP on
begin;
create function pg_temp.expect(assertion boolean, label text) returns void language plpgsql as $$
begin
  if assertion is not true then raise exception 'Failed: %',label; end if;
end $$;

select pg_temp.expect(count(*) = 11 and bool_and(furgo_registration.access_allowed(u.id))
  and bool_and(u.phone_confirmed_at is null and p.phone_e164 is not null),
  'all 11 legacy customers keep access and self-reported phones remain unverified')
from furgo_registration.legacy_accounts l join auth.users u on u.id = l.user_id
  join public.profiles p on p.id = l.user_id;

set local role anon;
select public.furgo_registration_pre_request();
reset role;
set local role service_role;
select public.furgo_registration_pre_request();
reset role;

select pg_temp.expect(exists(select from furgo_registration.legacy_accounts
  where user_id = '00000000-0000-4000-8000-000000001690'), 'existing confirmed user snapshotted');

update furgo_registration.settings set enabled = true, policy_version = 'qa-1',
  terms_url = 'https://example.test/terms', privacy_url = 'https://example.test/privacy',
  captcha_site_key = 'local-only', whatsapp_monthly_budget_minor = 10, whatsapp_max_cost_minor = 2;
insert into auth.users (id,email,email_confirmed_at,encrypted_password,raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000001691','email@example.test',now(),'synthetic.password',
    '{"phone_e164":"+60126667777","email_verified":true,"role":"admin"}'),
  ('00000000-0000-4000-8000-000000001692','google@example.test',now(),null,'{}'),
  ('00000000-0000-4000-8000-000000001693','unverified@example.test',now(),null,'{"email_verified":true}'),
  ('00000000-0000-4000-8000-000000001694','driver@example.test',now(),'synthetic.password','{}'),
  ('00000000-0000-4000-8000-000000001695','admin@example.test',now(),'synthetic.password','{}'),
  ('00000000-0000-4000-8000-000000001696','store@example.test',now(),'synthetic.password','{}'),
  ('00000000-0000-4000-8000-000000001697','manager@example.test',now(),'synthetic.password','{}'),
  ('00000000-0000-4000-8000-000000001698','executive@example.test',now(),'synthetic.password','{}');

insert into auth.identities (user_id,provider,identity_data) values
  ('00000000-0000-4000-8000-000000001691','email','{}'),
  ('00000000-0000-4000-8000-000000001692','google','{"email":"google@example.test","email_verified":true,"full_name":"Google Furgo"}'),
  ('00000000-0000-4000-8000-000000001693','google','{"email":"unverified@example.test","email_verified":false}'),
  ('00000000-0000-4000-8000-000000001693','email','{}');
insert into public.user_roles (user_id,role) values
  ('00000000-0000-4000-8000-000000001694','driver'),
  ('00000000-0000-4000-8000-000000001695','admin');
insert into public.marketplace_supplier_access (supplier_user_id,supplier_name)
values ('00000000-0000-4000-8000-000000001696','QA store');
insert into public.portal_access(user_id,level) values
  ('00000000-0000-4000-8000-000000001697','manager'),
  ('00000000-0000-4000-8000-000000001698','executive');

select pg_temp.expect(furgo_registration.access_allowed('00000000-0000-4000-8000-000000001690'), 'legacy access');
select pg_temp.expect(count(*) = 5, 'driver, director, store, manager, and executive access')
  from auth.users where id between '00000000-0000-4000-8000-000000001694' and '00000000-0000-4000-8000-000000001698'
    and furgo_registration.access_allowed(id);

select pg_temp.expect(not has_function_privilege('authenticated','public.begin_registration_phone_attempt(uuid)','execute')
  and not has_function_privilege('anon','public.reserve_auth_email(text,text[],boolean)','execute')
  and not has_function_privilege('authenticated','public.record_registration_password(uuid,text)','execute')
  and not has_function_privilege('authenticated','public.furgo_registration_access_token(jsonb)','execute'),
  'provider and OTP RPCs are private');
set local role supabase_auth_admin;
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000001691","authentication_method":"password"}')->'error'->>'http_code' = '403',
  'password planted before verified registration does not issue a token');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001693',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}]}',true);
select pg_temp.expect(public.registration_state()->>'stage' = 'unverified', 'unverified Google identity denied');

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001692',true);
select pg_temp.expect(public.registration_state()->>'google' = 'true'
  and public.registration_state()->>'name' = 'Google Furgo', 'verified Google identity and suggested name');
select pg_temp.expect(public.save_registration_details('Google Furgo','+60123334444',true,'qa-1')->>'stage' = 'phone',
  'verified Google advances without password');
reset role;
update auth.users set encrypted_password='synthetic.planted' where id='00000000-0000-4000-8000-000000001692';
set local role supabase_auth_admin;
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000001692","authentication_method":"password"}')->'error'->>'http_code' = '403',
  'Google path does not enable a password with no verified setup');
reset role;
set local role authenticated;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001691',true);
select set_config('request.jwt.claims','{"amr":[{"method":"otp"}]}',true);
select set_config('request.path','/rpc/registration_state',true);
select public.furgo_registration_pre_request();
select set_config('request.path','/rpc/seller_portal_has_access',true);
do $$ begin
  perform public.furgo_registration_pre_request();
  raise exception 'Incomplete user passed the Data API gate';
exception when sqlstate 'PT403' then null; end $$;
select pg_temp.expect(not exists(select from public.profiles where id = auth.uid()), 'RLS restricts incomplete account data');
select pg_temp.expect(public.registration_state()->>'email' = 'email@example.test'
  and public.registration_state()->>'google' = 'false', 'email steps trust Auth columns');
do $$ begin
  perform public.save_registration_details('Email Furgo','+60123334445',false,'qa-1');
  raise exception 'Terms bypassed';
exception when sqlstate 'PT400' then null; end $$;
do $$ begin
  perform public.save_registration_details('Email Furgo','+60123334445',true,'qa-1');
  raise exception 'A planted password unlocked enrollment';
exception when sqlstate 'PT400' then null; end $$;
reset role;
select pg_temp.expect(public.record_registration_password('00000000-0000-4000-8000-000000001691','email@example.test'),
  'native password update proof recorded through server RPC');
set local role authenticated;
select pg_temp.expect(public.save_registration_details('Email Furgo','+60123334445',true,'qa-1')->>'stage' = 'phone',
  'valid details recover at step 3');
reset role;

-- A direct native confirmation without proof fails even for the right destination.
do $$ begin
  update auth.users set phone = '60123334445', phone_confirmed_at = clock_timestamp()
    where id = '00000000-0000-4000-8000-000000001691';
  raise exception using errcode = 'P0002', message = 'Native bypass';
exception when raise_exception then
  if sqlerrm <> 'A registration phone challenge is required.' then raise; end if;
end $$;
select pg_temp.expect(public.arm_registration_phone('00000000-0000-4000-8000-000000001691')->>'result' = 'ready',
  'send permit issued');
select pg_temp.expect(not public.reserve_registration_whatsapp('00000000-0000-4000-8000-000000001691',
  '+60123334444','wrong-destination',gen_random_uuid(),repeat('x',48)), 'hook is bound to caller and destination');
select pg_temp.expect(public.reserve_registration_whatsapp('00000000-0000-4000-8000-000000001691',
  '+60123334445','first-dispatch','00000000-0000-4000-8000-000000001699',repeat('x',48)), 'first dispatch reserved');
select pg_temp.expect(public.arm_registration_phone('00000000-0000-4000-8000-000000001691')->>'result' = 'cooldown',
  'resend cooldown applied before webhook');
update auth.users set phone_change = '60123334445', phone_change_sent_at = clock_timestamp()
  where id = '00000000-0000-4000-8000-000000001691';
select pg_temp.expect(public.begin_registration_phone_attempt('00000000-0000-4000-8000-000000001691')->>'remaining' = expected::text,
  'failed attempt persists') from generate_series(4,0,-1) expected;
select pg_temp.expect(public.begin_registration_phone_attempt('00000000-0000-4000-8000-000000001691')->>'result' = 'locked',
  'sixth attempt rejected');
update furgo_registration.customers set native_sent_at = now() - interval '5 minutes'
  where user_id = '00000000-0000-4000-8000-000000001691';
select pg_temp.expect(public.begin_registration_phone_attempt('00000000-0000-4000-8000-000000001691')->>'result' = 'expired',
  'five minute expiry');

-- Advance the fixture beyond cooldown to represent a fresh resend.
update furgo_registration.deliveries set sent_at = sent_at - interval '61 seconds' where event_id = 'first-dispatch';
update furgo_registration.customers set dispatch_at = dispatch_at - interval '61 seconds'
  where user_id = '00000000-0000-4000-8000-000000001691';
select public.arm_registration_phone('00000000-0000-4000-8000-000000001691');
select pg_temp.expect(public.reserve_registration_whatsapp('00000000-0000-4000-8000-000000001691',
  '+60123334445','second-dispatch','00000000-0000-4000-8000-000000001700',repeat('y',48)), 'second dispatch reserved');
update auth.users set phone_change = '60123334445', phone_change_sent_at = clock_timestamp()
  where id = '00000000-0000-4000-8000-000000001691';
select pg_temp.expect(public.begin_registration_phone_attempt('00000000-0000-4000-8000-000000001691')->>'remaining' = '4',
  'new challenge resets attempts');
select pg_temp.expect(not public.permit_registration_phone_confirmation('00000000-0000-4000-8000-000000001691',
  '00000000-0000-4000-8000-000000001699'), 'superseded dispatch cannot authorize completion');
select pg_temp.expect(public.permit_registration_phone_confirmation('00000000-0000-4000-8000-000000001691',
  '00000000-0000-4000-8000-000000001700'), 'server-only proof grants native attempt');
update auth.users set phone = '60123334445', phone_confirmed_at = clock_timestamp(), phone_change = ''
  where id = '00000000-0000-4000-8000-000000001691';
select pg_temp.expect(furgo_registration.access_allowed('00000000-0000-4000-8000-000000001691'), 'completed customer has access');
select pg_temp.expect(exists(select from furgo_registration.customers
  where user_id = '00000000-0000-4000-8000-000000001691' and completed_at is not null and envelope is null),
  'successful attempt discards encrypted relay');

set local role authenticated;
select pg_temp.expect(exists(select from public.profiles where id = auth.uid() and phone_e164 = '+60123334445'),
  'verified number synced to existing profile');
select public.furgo_registration_pre_request();
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001692',true);
do $$ begin
  perform public.save_registration_details('Google Furgo','+60123334445',true,'qa-1');
  raise exception 'Duplicate verified phone accepted';
exception when sqlstate 'PT409' then null; end $$;
reset role;

select pg_temp.expect(public.reserve_auth_email('email-1',array['a@example.test'],true), 'first verification message');
select pg_temp.expect(not public.reserve_auth_email('email-2',array['a@example.test'],true), 'verification recipient cooldown');
select pg_temp.expect(not public.reserve_auth_email('email-1',array['b@example.test'],false), 'event replay rejected');
select pg_temp.expect(public.reserve_auth_email('email-change',array['b@example.test','c@example.test'],true), 'two recipients reserved atomically');
select pg_temp.expect(count(*) = 2,'both email change deliveries counted')
  from furgo_registration.deliveries where channel = 'email' and event_id = 'email-change';

insert into furgo_registration.deliveries (channel,event_id,recipient,sent_at,is_verification)
select 'email','recipient-fixture-' || n,encode(sha256(convert_to('daily-recipient@example.test','UTF8')),'hex'),
  now() - interval '2 hours',false from generate_series(1,5) n;
select pg_temp.expect(not public.reserve_auth_email('over-recipient-day',array['daily-recipient@example.test'],false),
  'all email types share the recipient daily cap');
insert into furgo_registration.deliveries (channel,event_id,recipient,sent_at,is_verification)
select 'email','day-fixture-' || n, n::text,now() - interval '2 hours',false from generate_series(1,82) n;
select pg_temp.expect(not public.reserve_auth_email('over-day',array['daily-global@example.test'],false), 'email day cap');
delete from furgo_registration.deliveries where channel = 'email';
do $$ begin
  -- A monthly cap cannot be reached independently of a daily cap at the
  -- beginning of a calendar month.
  if clock_timestamp() - date_trunc('month',clock_timestamp(),'UTC') > interval '24 hours' then
    insert into furgo_registration.deliveries (channel,event_id,recipient,sent_at,is_verification)
    select 'email','month-fixture-' || n,n::text,date_trunc('month',clock_timestamp(),'UTC'),false
      from generate_series(1,2700) n;
    perform pg_temp.expect(not public.reserve_auth_email('over-month',array['monthly-global@example.test'],false), 'email month cap');
  end if;
end $$;

rollback;
\echo PASS registration security, legacy and staff access, OTP guard, expiry, duplicates and delivery controls
