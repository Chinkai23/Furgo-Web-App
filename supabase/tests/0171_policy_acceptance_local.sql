-- Synthetic fixtures for a disposable local database, after migrations 0169–0171.
\set ON_ERROR_STOP on
begin;

create function pg_temp.expect(assertion boolean, label text)
returns void language plpgsql as $$
begin
  if assertion is not true then raise exception 'Failed: %', label; end if;
end;
$$;

create function pg_temp.expect_sql(state text, statement text)
returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate = state then return; end if;
    raise;
  end;
  raise exception 'Expected SQLSTATE % from %', state, statement;
end;
$$;

select pg_temp.expect(not enabled and not policy_published and terms_version = '1.0'
  and privacy_policy_version = '1.0' and policy_version = '1.0'
  and terms_effective_date = date '2026-12-12' and privacy_effective_date = date '2026-12-12'
  and terms_url = 'https://furgo.app/#terms?version=1.0'
  and privacy_url = 'https://furgo.app/#privacy?version=1.0',
  'deployment starts paused with configured version pair')
from furgo_registration.settings;
select pg_temp.expect(not exists(select from furgo_registration.policy_acceptances), 'no fabricated receipts');
select pg_temp.expect(to_regprocedure('public.save_registration_details(text,text,boolean,text)') is null,
  'no old public write signature');
select pg_temp.expect(not has_function_privilege('authenticated',
  'furgo_registration.save_registration_details(text,text,boolean,text)', 'execute'), 'old writer inaccessible');
select pg_temp.expect(furgo_registration.access_allowed('00000000-0000-4000-8000-000000001690'), 'existing user keeps access');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001690',true);
select set_config('request.path','/profiles',true);
select public.furgo_registration_pre_request();
select pg_temp.expect(public.registration_state() @> '{"stage":"complete","emailVerified":true,"phoneVerified":false,"managed":false}',
  'legacy contact phone is not marked verified');
select pg_temp.expect(exists(select from public.profiles where id = auth.uid()), 'legacy customer still reads the protected profile');
reset role;


set local role anon;
select pg_temp.expect_sql('42501', 'select public.policy_acceptance_status()');
select pg_temp.expect_sql('42501', $$select public.save_registration_details('Test', '+60123456789', true, '1.0', '1.0',true)$$);
select pg_temp.expect_sql('42501', 'select * from furgo_registration.policy_acceptances');
reset role;

update furgo_registration.settings set enabled = true, policy_published = true, policy_version = '1.0',
  terms_effective_date = date '2020-01-01', privacy_effective_date = date '2020-01-01',
  terms_version = '1.0', privacy_policy_version = '1.0',
  terms_url = 'https://example.test/#terms?version=1.0', privacy_url = 'https://example.test/#privacy?version=1.0',
  captcha_site_key = 'local-only', whatsapp_monthly_budget_minor = 30, whatsapp_max_cost_minor = 2;
insert into auth.users(id,email,email_confirmed_at,encrypted_password) values
  ('00000000-0000-4000-8000-000000001711','email-171@example.test',now(),'synthetic'),
  ('00000000-0000-4000-8000-000000001712','google-171@example.test',now(),null),
  ('00000000-0000-4000-8000-000000001713','pending-171@example.test',now(),'synthetic');
insert into auth.identities(user_id,provider,identity_data) values
  ('00000000-0000-4000-8000-000000001711','email','{}'),
  ('00000000-0000-4000-8000-000000001712','google','{"email":"google-171@example.test","email_verified":true}'),
  ('00000000-0000-4000-8000-000000001713','email','{}');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001711',true);
select pg_temp.expect(not exists(select from public.profiles where id=auth.uid())
  and not exists(select from public.portal_access where user_id=auth.uid())
  and not public.seller_portal_has_access(), 'unfinished account has no customer or seller access');
do $$
declare path text;
begin
  foreach path in array array['/profiles','/pet_profiles','/marketplace_supplier_access','/portal_access',
    '/rpc/seller_portal_has_access','/rpc/policy_acceptance_status','/rpc/accept_current_policies']
  loop
    perform set_config('request.path',path,true);
    perform pg_temp.expect_sql('PT403', 'select public.furgo_registration_pre_request()');
  end loop;
end $$;
select set_config('request.path','/rpc/save_registration_details',true);
select public.furgo_registration_pre_request();

select set_config('request.jwt.claims','{"amr":[{"method":"otp"}]}',true);
select pg_temp.expect_sql('PT400', $$select public.save_registration_details('Email Customer','+60123334441',false,'1.0','1.0',true)$$);
select pg_temp.expect_sql('PT400', $$select public.save_registration_details('Email Customer','+60123334441',true,'1.0','1.0',false)$$);
select pg_temp.expect_sql('PT409', $$select public.save_registration_details('Email Customer','+60123334441',true,'0.9','1.0',true)$$);
select pg_temp.expect_sql('PT409', $$select public.save_registration_details('Email Customer','+60123334441',true,'1.0','0.9',true)$$);
select pg_temp.expect_sql('PT400', $$select public.save_registration_details('Email Customer','+60123334441',true,'1.0','1.0',true)$$);
select pg_temp.expect_sql('PT403', $$select public.accept_current_policies(true,'1.0','1.0')$$);
reset role;
select pg_temp.expect(not exists(select from furgo_registration.policy_acceptances)
  and not exists(select from furgo_registration.customers), 'validation failures roll back registration and receipt');
select pg_temp.expect(public.record_registration_password('00000000-0000-4000-8000-000000001711',
  'email-171@example.test'), 'verified email password recorded through existing proof');

set local role authenticated;
select pg_temp.expect_sql('PT400', $$select public.save_registration_details('','+60123334441',true,'1.0','1.0',true)$$);
select pg_temp.expect(public.save_registration_details('Email Customer','+60123334441',true,'1.0','1.0',true)->>'stage' = 'phone', 'email signup');
select pg_sleep(0.02);
select pg_temp.expect(public.save_registration_details('Email Customer','+60123334441',true,'1.0','1.0',true)->>'stage' = 'phone', 'retry safe');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001712',true);
select set_config('request.jwt.claims','{"amr":[{"method":"oauth"}]}',true);
select pg_temp.expect(public.registration_state()->>'google' = 'true', 'verified Google session');
select pg_temp.expect(not (public.policy_acceptance_status()->>'acceptedCurrentTerms')::boolean, 'status comes from the current user');
select pg_temp.expect_sql('PT400', $$select public.save_registration_details('Google Customer','+60123334442',null,'1.0','1.0',true)$$);
select pg_temp.expect_sql('PT400', $$select public.save_registration_details('Google Customer','+60123334442',true,'1.0','1.0',null)$$);
select pg_temp.expect_sql('42501', 'select * from furgo_registration.policy_acceptances');
select pg_temp.expect_sql('42501', $$insert into furgo_registration.policy_acceptances values
  ('00000000-0000-4000-8000-000000001711','1.0','1.0',now(),now())$$);
select pg_temp.expect_sql('42501', 'update furgo_registration.policy_acceptances set terms_accepted_at = now()');
select pg_temp.expect_sql('42501', 'delete from furgo_registration.policy_acceptances');
select pg_temp.expect(public.save_registration_details('Google Customer','+60123334442',true,'1.0','1.0',true)->>'stage' = 'phone', 'Google signup');
reset role;

select pg_temp.expect(count(*) = 2 and bool_and(terms_version = '1.0' and privacy_policy_version = '1.0'
  and terms_accepted_at = privacy_acknowledged_at and terms_accepted_at between transaction_timestamp() and clock_timestamp()),
  'one server-timestamped receipt per user and pair') from furgo_registration.policy_acceptances;
select pg_temp.expect((select terms_accepted_at from furgo_registration.policy_acceptances
    where user_id = '00000000-0000-4000-8000-000000001711') <
  (select terms_accepted_at from furgo_registration.policy_acceptances
    where user_id = '00000000-0000-4000-8000-000000001712') - interval '0.02 seconds',
  'retry retains the first timestamp');

-- Simulate enrollment started under 0169 without inventing a new legal receipt.
insert into furgo_registration.customers(user_id,email_at_acceptance,policy_version,terms_url,privacy_url,accepted_at,pending_phone)
values ('00000000-0000-4000-8000-000000001713','pending-171@example.test','old',
  'https://example.test/terms','https://example.test/privacy',clock_timestamp(),'+60123334443');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001713',true);
select set_config('request.jwt.claims','{"amr":[{"method":"otp"}]}',true);
select pg_temp.expect(public.registration_state()->>'stage' = 'details', 'pending legacy enrollment must explicitly accept');
reset role;
select pg_temp.expect(public.arm_registration_phone('00000000-0000-4000-8000-000000001713')->>'result' = 'ready', 'synthetic existing OTP permit');
select pg_temp.expect(public.reserve_registration_whatsapp('00000000-0000-4000-8000-000000001713',
  '+60123334443','existing-dispatch','00000000-0000-4000-8000-000000001717',repeat('x',48)), 'synthetic existing OTP dispatch');
update auth.users set phone_change = '60123334443', phone_change_sent_at = clock_timestamp()
where id = '00000000-0000-4000-8000-000000001713';
select pg_temp.expect(public.permit_registration_phone_confirmation('00000000-0000-4000-8000-000000001713',
  '00000000-0000-4000-8000-000000001717'), 'synthetic OTP proof');
select pg_temp.expect_sql('PT409', $$update auth.users set phone='60123334443', phone_confirmed_at=clock_timestamp()
  where id='00000000-0000-4000-8000-000000001713'$$);
select pg_temp.expect(phone_confirmed_at is null and not furgo_registration.access_allowed(id),
  'failed completion rolls back Auth verification and portal access') from auth.users
where id = '00000000-0000-4000-8000-000000001713';

set local role authenticated;
select pg_temp.expect(public.save_registration_details('Pending Customer','+60123334443',true,'1.0','1.0',true)->>'stage' = 'phone',
  'pending enrollment can resume with explicit consent');
reset role;
update furgo_registration.customers set age_18_confirmed_at = null
where user_id='00000000-0000-4000-8000-000000001713';
select pg_temp.expect_sql('PT409', $$update auth.users set phone='60123334443', phone_confirmed_at=clock_timestamp()
  where id='00000000-0000-4000-8000-000000001713'$$);
set local role authenticated;
select pg_temp.expect(public.registration_state()->>'stage' = 'details', 'policy receipt alone does not permit phone verification');
select pg_temp.expect(public.save_registration_details('Pending Customer','+60123334443',true,'1.0','1.0',true)->>'stage' = 'phone',
  'explicit age confirmation restores phone verification');
reset role;
update furgo_registration.settings set enabled = false where singleton;
select pg_temp.expect_sql('PT503', $$update auth.users set phone='60123334443', phone_confirmed_at=clock_timestamp()
  where id='00000000-0000-4000-8000-000000001713'$$);
update furgo_registration.settings set enabled = true where singleton;
update auth.users set phone='60123334443', phone_confirmed_at=clock_timestamp()
where id='00000000-0000-4000-8000-000000001713';
select pg_temp.expect(furgo_registration.access_allowed('00000000-0000-4000-8000-000000001713'), 'OTP and receipt complete account');
set local role authenticated;
select pg_temp.expect(public.save_registration_details('Pending Customer','+60123334443',true,'1.0','1.0',true)->>'stage' = 'complete',
  'lost completion response retried without editing record');
reset role;

update furgo_registration.settings set terms_version = '2.0', required_terms_version = '2.0';
set local role authenticated;
select pg_temp.expect(public.registration_state()->>'stage' = 'complete', 'existing completed user keeps access after version change');
select pg_temp.expect((public.policy_acceptance_status()->>'needsTermsAcceptance')::boolean, 'new required terms detection');
select pg_temp.expect_sql('PT400', $$select public.accept_current_policies(false,'2.0','1.0')$$);
select pg_temp.expect_sql('PT409', $$select public.accept_current_policies(true,'1.0','1.0')$$);
select public.accept_current_policies(true,'2.0','1.0');
select pg_temp.expect(not (public.policy_acceptance_status()->>'needsTermsAcceptance')::boolean, 'new terms accepted');
reset role;
update furgo_registration.settings set privacy_policy_version = '1.1';
set local role authenticated;
select pg_temp.expect(not (public.policy_acceptance_status()->>'needsTermsAcceptance')::boolean, 'privacy update does not re-require terms');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000001690',true);
select pg_temp.expect(public.registration_state()->>'stage' = 'complete'
  and not (public.policy_acceptance_status()->>'acceptedCurrentTerms')::boolean,
  'legacy user still signs in without fabricated acceptance');
reset role;
select pg_temp.expect(array_agg(terms_version order by terms_version) = array['1.0','2.0'],
  'both accepted terms versions remain available in history') from furgo_registration.policy_acceptances
where user_id = '00000000-0000-4000-8000-000000001713';

rollback;
\echo PASS policy acceptance, version history, authenticated ownership, completion gate and legacy access
