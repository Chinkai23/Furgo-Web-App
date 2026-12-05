\set ON_ERROR_STOP on
begin;

create function pg_temp.expect(assertion boolean, label text) returns void language plpgsql as $$
begin
  if assertion is not true then raise exception 'Failed: %', label; end if;
end $$;

select pg_temp.expect(count(*) = 11, 'legacy cohort excludes two late rows') from furgo_registration.legacy_accounts;
select pg_temp.expect(not exists (
  select from furgo_registration.legacy_accounts
  where user_id in ('00000000-0000-4000-8000-000000002080','00000000-0000-4000-8000-000000002081')
), 'new accounts and newly confirmed old accounts are outside the cutoff');

-- The runner seeded the legacy Google association before applying 0172. Auth
-- is the only identity writer in production.
insert into auth.users(id,email,email_confirmed_at) values
  ('00000000-0000-4000-8000-000000002172','trusted@gmail.com',now()),
  ('00000000-0000-4000-8000-000000002173','staff@example.test',now());
insert into public.portal_access(user_id,level)
values ('00000000-0000-4000-8000-000000001690','manager');
insert into auth.identities(user_id,provider,identity_data) values
  ('00000000-0000-4000-8000-000000002172','google','{"email":"trusted@gmail.com","email_verified":true}'),
  ('00000000-0000-4000-8000-000000002173','google','{"email":"staff@example.test","email_verified":true,"custom_claims":{"hd":"example.test"}}');
do $$ begin
  insert into auth.identities(user_id,provider,identity_data) values
    ('00000000-0000-4000-8000-000000002001','google','{"email":"legacy-1@example.test","email_verified":true}');
  raise exception 'A non-authoritative Google identity linked to a confirmed account';
exception when sqlstate 'PT403' then null; end $$;
select pg_temp.expect(not exists(select from auth.identities where user_id='00000000-0000-4000-8000-000000002001'),
  'unsafe link leaves the original account unchanged');
insert into auth.mfa_amr_claims(session_id,authentication_method)
values ('00000000-0000-4000-8000-000000009999','oauth');

set local role supabase_auth_admin;
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000001690","authentication_method":"oauth","claims":{}}'
)->'error'->>'http_code' = '403', 'non-authoritative linked staff session cannot receive an OAuth token');
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000001690","authentication_method":"token_refresh",
    "claims":{"session_id":"00000000-0000-4000-8000-000000009999"}}'
)->'error'->>'http_code' = '403', 'refresh cannot strip the OAuth origin from the session');
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000001690","authentication_method":"otp","claims":{}}'
)?'claims', 'fresh native email-link session is allowed on the original account');
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000002172","authentication_method":"oauth","claims":{}}'
)->'claims'->>'furgo_google_mailbox_authorized' = 'true', 'trusted Gmail receives signed authority');
select pg_temp.expect(public.furgo_registration_access_token(
  '{"user_id":"00000000-0000-4000-8000-000000002173","authentication_method":"oauth","claims":{}}'
)->'claims'->>'furgo_google_mailbox_authorized' = 'true', 'verified Workspace hd receives signed authority');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001690',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}],"furgo_google_mailbox_authorized":true}',true);
select pg_temp.expect(public.registration_state()->>'stage' = 'mailbox_required'
  and not exists(select from public.profiles where id=auth.uid())
  and not exists(select from public.portal_access where user_id=auth.uid()), 'staff and legacy paths cannot bypass mailbox authorization');
select set_config('request.path','/rpc/seller_portal_has_access',true);
do $$ begin
  perform public.furgo_registration_pre_request();
  raise exception 'OAuth session reached a protected RPC';
exception when sqlstate 'PT403' then null; end $$;
select set_config('request.jwt.claims','{"amr":[{"method":"otp"}]}',true);
select pg_temp.expect(public.registration_state() @> '{"stage":"complete","staff":true,"phoneVerified":false}'
  and exists(select from public.profiles where id=auth.uid()),
  'mailbox sign-in restores original profile and role without marking phone verified');

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000002172',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}]}',true);
select pg_temp.expect(public.registration_state()->>'stage' = 'mailbox_required', 'stale OAuth token without hook claim is denied');
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}],"furgo_google_mailbox_authorized":true}',true);
select pg_temp.expect(public.registration_state() @> '{"stage":"details","google":true}'
  and not exists(select from public.profiles where id=auth.uid()), 'trusted Google still must register');
reset role;

insert into auth.identities(user_id,provider,identity_data)
values ('00000000-0000-4000-8000-000000002172','google','{"sub":"second","email":"trusted@gmail.com","email_verified":true}');
update auth.identities set identity_data='{"sub":"second","email":"another@example.test","email_verified":true}'
  where user_id='00000000-0000-4000-8000-000000002172' and identity_data->>'sub'='second';
select pg_temp.expect(not furgo_registration.google_mailbox_authoritative('00000000-0000-4000-8000-000000002172'),
  'an additional Google identity cannot inherit the first identity authority');

-- Simulate a valid challenge issued before an operator paused enrollment.
insert into furgo_registration.customers (user_id,email_at_acceptance,policy_version,terms_url,privacy_url,accepted_at,
  age_18_confirmed_at,pending_phone,permit_verification,envelope,native_sent_at)
values ('00000000-0000-4000-8000-000000002172','trusted@gmail.com','1.0','https://example.test/terms',
  'https://example.test/privacy',now(),now(),'+60123456789',true,repeat('x',48),now());
-- Prepare the native state only in the disposable fixture.
alter table auth.users disable trigger furgo_guard_phone_confirmation;
update auth.users set phone_change='60123456789',phone_change_sent_at=now() where id='00000000-0000-4000-8000-000000002172';
alter table auth.users enable trigger furgo_guard_phone_confirmation;
do $$ begin
  update auth.users set phone='60123456789',phone_confirmed_at=now() where id='00000000-0000-4000-8000-000000002172';
  raise exception 'A challenge completed after enrollment was paused';
exception when sqlstate 'PT503' then null; end $$;
select pg_temp.expect(phone_confirmed_at is null, 'paused completion cannot set verified phone')
from auth.users where id='00000000-0000-4000-8000-000000002172';

select pg_temp.expect(not enabled, 'migration keeps enrollment closed') from furgo_registration.settings;
rollback;
\echo PASS cutoff, Google identity linking and mailbox authority, token issuance and refresh, legacy roles and paused enrollment
