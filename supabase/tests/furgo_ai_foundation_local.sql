-- Run only against a fresh disposable local database after the full migration chain.
\set ON_ERROR_STOP on
begin;
create function pg_temp.expect(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'Failed: %', label; end if;
end $$;
create function pg_temp.expect_error(expected text, statement text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate = expected then return; end if;
    raise;
  end;
  raise exception 'Expected SQLSTATE %', expected;
end $$;
create function pg_temp.claim(id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',id,'role','authenticated')::text,true);
end $$;
create function pg_temp.modes() returns jsonb language sql as $$
  select '[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},
           {"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]'::jsonb;
$$;

-- Synthetic accounts only. Everything is rolled back.
insert into auth.users(id,email,email_confirmed_at) values
 ('10000000-0000-4000-8000-000000000001','customer-a@example.test',now()),
 ('10000000-0000-4000-8000-000000000002','customer-b@example.test',now()),
 ('10000000-0000-4000-8000-000000000003','director@example.test',now()),
 ('10000000-0000-4000-8000-000000000004','manager@example.test',now()),
 ('10000000-0000-4000-8000-000000000005','executive@example.test',now());
insert into furgo_registration.legacy_accounts(user_id)
 select id from auth.users where email like '%@example.test';
insert into public.portal_access(user_id,level) values
 ('10000000-0000-4000-8000-000000000003','director'),
 ('10000000-0000-4000-8000-000000000004','manager'),
 ('10000000-0000-4000-8000-000000000005','executive');
insert into public.furgo_coin_wallets(user_id,balance) values ('10000000-0000-4000-8000-000000000001',7);
insert into public.pet_assistant_energy_accounts(user_id,energy_balance)
 values ('10000000-0000-4000-8000-000000000001',42.125);
insert into public.pet_profiles(id,user_id,name) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Synthetic');
insert into public.pet_health_records(pet_id,care_type,completed_on) values ('20000000-0000-4000-8000-000000000001','checkup',current_date);
insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values
 ('customer:furgo-pet-assistant-preview-history:10000000-0000-4000-8000-000000000001',
 'customer','furgo-pet-assistant-preview-history','10000000-0000-4000-8000-000000000001','{"synthetic":true}');
create temp table preserved as
 select (select balance from public.furgo_coin_wallets where user_id='10000000-0000-4000-8000-000000000001') coins,
        (select energy_balance from public.pet_assistant_energy_accounts where user_id='10000000-0000-4000-8000-000000000001') energy,
        (select count(*) from public.pet_health_records where pet_id='20000000-0000-4000-8000-000000000001') health,
        (select payload from public.app_data where record_id like 'customer:furgo-pet-assistant-preview-history:10000000%001') chat;

select pg_temp.expect((select count(*)=2 and bool_and(c.rollout='disabled')
 from furgo_ai.services s join furgo_ai.config_versions c on (c.service_id,c.version)=(s.service_id,s.active_version)),
 'both services disabled');
select pg_temp.expect((select count(*)=4 from furgo_ai.mode_versions),'independent mode defaults');
select pg_temp.expect(not has_schema_privilege('authenticated','furgo_ai','usage')
 and not has_table_privilege('authenticated','furgo_ai.requests','select')
 and not has_table_privilege('anon','furgo_ai.config_audit','insert'),'private tables denied');
select pg_temp.expect(not has_function_privilege('anon','public.furgo_ai_access(text)','execute')
 and not has_function_privilege('authenticated','public.furgo_ai_begin_request(uuid,text,uuid,text,text,uuid)','execute')
 and not has_function_privilege('authenticated','public.furgo_ai_transition_request(uuid,text,uuid,text,uuid,text)','execute')
 and has_function_privilege('service_role','public.furgo_ai_begin_request(uuid,text,uuid,text,text,uuid)','execute'),
 'privileged lifecycle RPC grants');
select pg_temp.expect((select bool_and(relrowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='furgo_ai' and c.relkind='r'),'RLS on every private table');

set local role anon;
select pg_temp.expect_error('42501','select public.furgo_ai_management()');
select pg_temp.expect_error('42501',$q$select public.furgo_ai_access('pet_assistant')$q$);
reset role;
set local role authenticated;
select pg_temp.claim('10000000-0000-4000-8000-000000000001');
select pg_temp.expect(not public.furgo_ai_access('pet_assistant') and not public.furgo_ai_access('nutritionist'),
 'disabled by default');
select pg_temp.expect_error('42501','select public.furgo_ai_management()');
select pg_temp.expect_error('42501',$q$select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes())$q$);
select pg_temp.claim('10000000-0000-4000-8000-000000000004');
select pg_temp.expect_error('42501','select public.furgo_ai_management()');
select pg_temp.expect_error('42501',$q$select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes())$q$);
select pg_temp.claim('10000000-0000-4000-8000-000000000005');
select pg_temp.expect_error('42501','select public.furgo_ai_management()');
select pg_temp.expect_error('42501',$q$select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes())$q$);
select pg_temp.claim('10000000-0000-4000-8000-000000000003');
select pg_temp.expect(jsonb_array_length(public.furgo_ai_management()->'services')=2,'Director management');
select pg_temp.expect(public.furgo_ai_configure('pet_assistant',1,'internal',pg_temp.modes())=2,'Director configuration');
select pg_temp.expect_error('40001',$q$select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes())$q$);
select pg_temp.expect_error('22023',$q$select public.furgo_ai_configure('pet_assistant',2,'all',jsonb_set(pg_temp.modes(),'{0,reasoning}','"invalid"'))$q$);
select pg_temp.claim('10000000-0000-4000-8000-000000000004');
select pg_temp.expect(public.furgo_ai_access('pet_assistant') and not public.furgo_ai_access('nutritionist'),
 'internal portal access is service-specific');
select pg_temp.claim('10000000-0000-4000-8000-000000000001');
select pg_temp.expect(not public.furgo_ai_access('pet_assistant'),'internal excludes customer');
select pg_temp.claim('10000000-0000-4000-8000-000000000003');
select pg_temp.expect(public.furgo_ai_configure('pet_assistant',2,'all',pg_temp.modes())=3,'enable pet only');
select pg_temp.expect(public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes())=2,'enable nutrition separately');
select pg_temp.claim('10000000-0000-4000-8000-000000000001');
select pg_temp.expect(public.furgo_ai_access('pet_assistant') and public.furgo_ai_access('nutritionist')
 and not public.furgo_ai_access('unknown'),'eligible customer access');
select pg_temp.expect_error('42501','select * from furgo_ai.requests');
reset role;

set local role service_role;
select set_config('test.request_id',(public.furgo_ai_begin_request(
 '10000000-0000-4000-8000-000000000001','pet_assistant',
 '30000000-0000-4000-8000-000000000001','instant',repeat('a',64))->>'id'),true);
select pg_temp.expect((public.furgo_ai_begin_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 '30000000-0000-4000-8000-000000000001','instant',repeat('a',64))->>'created')::boolean=false,'idempotent replay');
select pg_temp.expect_error('23505',$q$select public.furgo_ai_begin_request('10000000-0000-4000-8000-000000000001',
 'pet_assistant','30000000-0000-4000-8000-000000000001','instant',repeat('b',64))$q$);
select pg_temp.expect_error('42501',$q$select public.furgo_ai_transition_request(
 '10000000-0000-4000-8000-000000000002','pet_assistant',current_setting('test.request_id')::uuid,'processing')$q$);
select pg_temp.expect_error('42501',$q$select public.furgo_ai_transition_request(
 '10000000-0000-4000-8000-000000000001','nutritionist',current_setting('test.request_id')::uuid,'processing')$q$);
select pg_temp.expect_error('42501',$q$select public.furgo_ai_begin_request('10000000-0000-4000-8000-000000000002',
 'nutritionist','30000000-0000-4000-8000-000000000002','think',repeat('c',64),current_setting('test.request_id')::uuid)$q$);
select public.furgo_ai_transition_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 current_setting('test.request_id')::uuid,'processing');
select public.furgo_ai_transition_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 current_setting('test.request_id')::uuid,'recovery_pending');
select public.furgo_ai_transition_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 current_setting('test.request_id')::uuid,'completed');
select pg_temp.expect((public.furgo_ai_transition_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 current_setting('test.request_id')::uuid,'completed')->>'replayed')::boolean,'terminal replay');
select pg_temp.expect_error('22023',$q$select public.furgo_ai_transition_request('10000000-0000-4000-8000-000000000001',
 'pet_assistant',current_setting('test.request_id')::uuid,'processing')$q$);
select pg_temp.expect((public.furgo_ai_begin_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 '30000000-0000-4000-8000-000000000003','think',repeat('d',64),current_setting('test.request_id')::uuid)->>'created')::boolean,
 'same-owner continuation');
select pg_temp.expect(
 public.furgo_ai_begin_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 '30000000-0000-4000-8000-000000000003','think',repeat('d',64),current_setting('test.request_id')::uuid)->>'conversation_id'
 = public.furgo_ai_begin_request('10000000-0000-4000-8000-000000000001','pet_assistant',
 '30000000-0000-4000-8000-000000000001','instant',repeat('a',64))->>'conversation_id',
 'continuation retains conversation identity');

reset role;
select pg_temp.expect((select count(*)=3 from furgo_ai.config_audit),'configuration audit entries');
select pg_temp.expect_error('42501','update furgo_ai.config_audit set action=action');
select pg_temp.expect((select coins=7 and energy=42.125
 and health=(select count(*) from public.pet_health_records where pet_id='20000000-0000-4000-8000-000000000001')
 and chat=(select payload from public.app_data where record_id like 'customer:furgo-pet-assistant-preview-history:10000000%001')
 from preserved),'legacy financial and pet/chat data preserved');
rollback;
