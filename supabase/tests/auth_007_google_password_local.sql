\set ON_ERROR_STOP on
begin;

create function pg_temp.expect(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'Failed: %', label; end if;
end $$;

create function pg_temp.expect_sql(expected text, statement text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate = expected then return; end if;
    raise;
  end;
  raise exception 'Expected SQLSTATE %: %', expected, statement;
end $$;

select pg_temp.expect(not enabled, 'migration keeps enrollment closed') from furgo_registration.settings;
select pg_temp.expect(not has_function_privilege('authenticated',
  'furgo_registration.password_setup_current(uuid,text)', 'execute'), 'password helper is private');
select pg_temp.expect(not has_function_privilege('authenticated',
  'public.record_registration_password(uuid,text)', 'execute'), 'client cannot forge setup record');
select pg_temp.expect(furgo_registration.access_allowed('00000000-0000-4000-8000-000000001690'),
  'existing confirmed legacy account keeps access without password setup');

-- Open only this rollback-only fixture to exercise new registration.
update furgo_registration.settings set enabled = true, policy_published = true,
  terms_effective_date = date '2020-01-01', privacy_effective_date = date '2020-01-01',
  captcha_site_key = 'local-only', whatsapp_monthly_budget_minor = 30, whatsapp_max_cost_minor = 2;
insert into auth.users(id,email,email_confirmed_at) values
  ('00000000-0000-4000-8000-000000007001','trusted@gmail.com',now()),
  ('00000000-0000-4000-8000-000000007002','resume@gmail.com',now()),
  ('00000000-0000-4000-8000-000000007003','email@example.test',now());
insert into auth.identities(user_id,provider,identity_data) values
  ('00000000-0000-4000-8000-000000007001','google','{"email":"trusted@gmail.com","email_verified":true}'),
  ('00000000-0000-4000-8000-000000007002','google','{"email":"resume@gmail.com","email_verified":true}'),
  ('00000000-0000-4000-8000-000000007003','email','{}');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007001',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}],"furgo_google_mailbox_authorized":true}',true);
select pg_temp.expect(public.registration_state() @> '{"stage":"details","google":true,"canSetPassword":true,"passwordIsSet":false}',
  'authoritative Google session can set password at details');
select pg_temp.expect_sql('PT400', $$select public.save_registration_details(
  'Google Customer','+60123456789',true,'1.0','1.0',true)$$);
select pg_temp.expect(public.registration_state()->>'stage' = 'details',
  'direct details RPC cannot advance without password');
select set_config('request.path','/profiles',true);
select pg_temp.expect_sql('PT403', 'select public.furgo_registration_pre_request()');
select pg_temp.expect(not furgo_registration.current_access_allowed(),
  'incomplete Google account has no protected access');
reset role;

set local role supabase_auth_admin;
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000007001","authentication_method":"password","claims":{}}'
)->'error'->>'http_code' = '403', 'native password sign-in is denied before authorized setup and details');
reset role;

-- Model Auth accepting the password, followed by the existing Edge Function's
-- service-role recorder. Direct Auth password updates alone cannot create it.
update auth.users set encrypted_password = 'synthetic-password-hash' where id = '00000000-0000-4000-8000-000000007001';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007001',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}],"furgo_google_mailbox_authorized":true}',true);
select pg_temp.expect(public.registration_state()->>'passwordIsSet' = 'false',
  'native Auth password update alone does not authorize registration');
select pg_temp.expect_sql('PT400', $$select public.save_registration_details(
  'Google Customer','+60123456789',true,'1.0','1.0',true)$$);
reset role;
set local role service_role;
select pg_temp.expect(public.record_registration_password(
  '00000000-0000-4000-8000-000000007001','trusted@gmail.com'), 'Edge recorder accepts confirmed Auth password');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007001',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}],"furgo_google_mailbox_authorized":true}',true);
select pg_temp.expect(public.registration_state() @> '{"stage":"details","passwordIsSet":true}',
  'Google registration recognizes completed password setup');
select pg_temp.expect(public.save_registration_details(
  'Google Customer','+60123456789',true,'1.0','1.0',true)->>'stage' = 'phone',
  'verified Google password permits details and policy acceptance');
select pg_temp.expect_sql('PT403', 'select public.furgo_registration_pre_request()');
reset role;

set local role supabase_auth_admin;
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000007001","authentication_method":"password","claims":{}}'
)?'claims', 'same Auth user can issue a password token after authorized setup');
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000007001","authentication_method":"oauth","claims":{}}'
)->'claims'->>'furgo_google_mailbox_authorized' = 'true', 'same Auth user retains trusted Google sign-in');
reset role;

-- Seed an in-progress row created before this migration. Its passwordless
-- phone step must resume at details and native completion must still fail.
alter table furgo_registration.customers disable trigger require_password_for_details;
insert into furgo_registration.customers(user_id,email_at_acceptance,policy_version,terms_url,privacy_url,
  accepted_at,age_18_confirmed_at,pending_phone)
values ('00000000-0000-4000-8000-000000007002','resume@gmail.com','1.0',
  'https://example.test/terms','https://example.test/privacy',now(),now(),'+60121112222');
alter table furgo_registration.customers enable trigger require_password_for_details;
insert into furgo_registration.policy_acceptances
  (user_id,terms_version,privacy_policy_version,terms_accepted_at,privacy_acknowledged_at)
values ('00000000-0000-4000-8000-000000007002','1.0','1.0',now(),now());
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007002',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}],"furgo_google_mailbox_authorized":true}',true);
select pg_temp.expect(public.registration_state() @> '{"stage":"details","canSetPassword":true,"passwordIsSet":false}',
  'interrupted Google phone step resumes at password details');
select pg_temp.expect_sql('PT400', $$select public.save_registration_details(
  'Resumed Customer','+60121112222',true,'1.0','1.0',true)$$);
reset role;
select pg_temp.expect_sql('PT409', $$update furgo_registration.customers set
  verified_phone = pending_phone, completed_at = now() where user_id = '00000000-0000-4000-8000-000000007002'$$);
update furgo_registration.customers set permit_verification = true, envelope = 'synthetic-challenge',
  native_sent_at = clock_timestamp(), dispatch_at = clock_timestamp()
where user_id = '00000000-0000-4000-8000-000000007002';
alter table auth.users disable trigger furgo_guard_phone_confirmation;
update auth.users set phone_change = '60121112222',
  phone_change_sent_at = (select native_sent_at from furgo_registration.customers
    where user_id = '00000000-0000-4000-8000-000000007002')
where id = '00000000-0000-4000-8000-000000007002';
alter table auth.users enable trigger furgo_guard_phone_confirmation;
select pg_temp.expect_sql('PT409', $$update auth.users set phone = '60121112222',
  phone_confirmed_at = now() where id = '00000000-0000-4000-8000-000000007002'$$);
select pg_temp.expect(phone_confirmed_at is null, 'native phone remains unverified')
from auth.users where id = '00000000-0000-4000-8000-000000007002';

-- Existing Email registration still uses its confirmed link and password.
update auth.users set encrypted_password = 'synthetic-password-hash' where id = '00000000-0000-4000-8000-000000007003';
set local role service_role;
select pg_temp.expect(public.record_registration_password(
  '00000000-0000-4000-8000-000000007003','email@example.test'), 'email password setup unchanged');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007003',true);
select set_config('request.jwt.claims','{"amr":[{"method":"otp"}]}',true);
select pg_temp.expect(public.save_registration_details(
  'Email Customer','+60123334444',true,'1.0','1.0',true)->>'stage' = 'phone',
  'Email registration still reaches WhatsApp OTP step');
reset role;

-- Native unlink is a real API path. The database trigger denies it even when
-- an email identity exists and the Auth service performs the DELETE.
insert into auth.identities(user_id,provider,identity_data)
values ('00000000-0000-4000-8000-000000007001','email','{}');
select pg_temp.expect_sql('PT403', $$delete from auth.identities where
  user_id='00000000-0000-4000-8000-000000007001' and provider='google'$$);
select pg_temp.expect(exists(select from auth.identities where
  user_id='00000000-0000-4000-8000-000000007001' and provider='google'), 'Google identity remains linked');

insert into auth.users(id,email)
values ('00000000-0000-4000-8000-000000007005','unconfirmed@example.test');
insert into auth.identities(user_id,provider,identity_data)
values ('00000000-0000-4000-8000-000000007005','google',
  '{"email":"unconfirmed@example.test","email_verified":false}');
delete from auth.identities where user_id='00000000-0000-4000-8000-000000007005';
select pg_temp.expect(not exists(select from auth.identities where
  user_id='00000000-0000-4000-8000-000000007005'), 'unconfirmed automatic-link cleanup remains possible');

-- Model a completed, passwordless Google test account that predates AUTH-007.
insert into auth.users(id,email,email_confirmed_at,phone,phone_confirmed_at)
values ('00000000-0000-4000-8000-000000007006','existing@gmail.com',now(),'60127776666',now());
insert into auth.identities(user_id,provider,identity_data)
values ('00000000-0000-4000-8000-000000007006','google',
  '{"email":"existing@gmail.com","email_verified":true}');
insert into furgo_registration.policy_acceptances
  (user_id,terms_version,privacy_policy_version,terms_accepted_at,privacy_acknowledged_at)
values ('00000000-0000-4000-8000-000000007006','1.0','1.0',now(),now());
alter table furgo_registration.customers disable trigger require_password_for_details;
alter table furgo_registration.customers disable trigger require_password_for_completion;
insert into furgo_registration.customers(user_id,email_at_acceptance,policy_version,terms_url,privacy_url,
  accepted_at,age_18_confirmed_at,pending_phone,verified_phone,completed_at)
values ('00000000-0000-4000-8000-000000007006','existing@gmail.com','1.0',
  'https://example.test/terms','https://example.test/privacy',now(),now(),
  '+60127776666','+60127776666',now());
alter table furgo_registration.customers enable trigger require_password_for_details;
alter table furgo_registration.customers enable trigger require_password_for_completion;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007006',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}],"furgo_google_mailbox_authorized":true}',true);
select pg_temp.expect(public.registration_state()->>'stage' = 'complete'
  and furgo_registration.current_access_allowed(),
  'existing completed passwordless Google account retains access');
reset role;

insert into auth.users(id,email,email_confirmed_at)
values ('00000000-0000-4000-8000-000000007004','delete@gmail.com',now());
insert into auth.identities(user_id,provider,identity_data)
values ('00000000-0000-4000-8000-000000007004','google',
  '{"email":"delete@gmail.com","email_verified":true}');
delete from auth.users where id = '00000000-0000-4000-8000-000000007004';
select pg_temp.expect(not exists(select from auth.identities where
  user_id='00000000-0000-4000-8000-000000007004'), 'whole-account deletion can still cascade');

rollback;
\echo PASS AUTH-007 Google and Email password gates, resume, token methods, OTP, unlink and legacy access
