-- Disposable local database only. All synthetic fixtures roll back.
\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(b boolean,l text) returns void language plpgsql as $$
begin if b is not true then raise exception 'Failed: %',l; end if; end $$;
create function pg_temp.err(code text,q text) returns void language plpgsql as $$
begin begin execute q; exception when others then if sqlstate=code then return; end if; raise; end;
raise exception 'Expected %',code; end $$;
create function pg_temp.actor(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',u::text,true);
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true); end $$;
create function pg_temp.modes() returns jsonb language sql as $$
select '[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},
{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]'::jsonb $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('71000000-0000-4000-8000-000000000001','ai-a@example.test',now()),
 ('71000000-0000-4000-8000-000000000002','ai-b@example.test',now()),
 ('71000000-0000-4000-8000-000000000003','ai-director@example.test',now()),
 ('71000000-0000-4000-8000-000000000004','ai-manager@example.test',now());
insert into furgo_registration.legacy_accounts(user_id) select id from auth.users where email like 'ai-%@example.test';
insert into public.portal_access(user_id,level) values
 ('71000000-0000-4000-8000-000000000003','director'),('71000000-0000-4000-8000-000000000004','manager');
insert into public.user_roles(user_id,role) values
 ('71000000-0000-4000-8000-000000000003','admin'),
 ('71000000-0000-4000-8000-000000000004','staff');
insert into public.pet_profiles(id,user_id,name) values
 ('72000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000001','Synthetic A'),
 ('72000000-0000-4000-8000-000000000002','71000000-0000-4000-8000-000000000001','Synthetic B'),
 ('72000000-0000-4000-8000-000000000003','71000000-0000-4000-8000-000000000002','Synthetic C');
insert into public.furgo_coin_wallets(user_id,balance) values ('71000000-0000-4000-8000-000000000001',5);
insert into public.pet_health_records(pet_id,care_type,completed_on)
 select '72000000-0000-4000-8000-000000000001','checkup',furgo_ai.local_day(now())-i from generate_series(1,35) i;
insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
 select 'customer:furgo-demo-pet-records:71000000-0000-4000-8000-000000000001','customer',
 'furgo-demo-pet-records','71000000-0000-4000-8000-000000000001',
 jsonb_build_object('72000000-0000-4000-8000-000000000001',jsonb_agg(jsonb_build_object(
 'date',(furgo_ai.local_day(now())-i)::text,'foodCount',1,'email','excluded@example.test')))
 from generate_series(0,9) i;
select pg_temp.ok((select bool_and(version is null) from furgo_ai.consent_required),'unpublished');
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000004');
select pg_temp.err('42501',$q$select public.furgo_ai_publish_consent('pet_assistant','v1','Synthetic',null)$q$);
select pg_temp.actor('71000000-0000-4000-8000-000000000003');
select public.furgo_ai_publish_consent('pet_assistant','v1','Synthetic disclosure',null);
select public.furgo_ai_publish_consent('nutritionist','v1','Synthetic disclosure',null);
select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());
select public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes());
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.err('42501',$q$select public.furgo_ai_set_consent('pet_assistant','v1',true,false)$q$);
select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
select pg_temp.ok((public.furgo_ai_consent_status('pet_assistant')->>'valid')::boolean
 and not (public.furgo_ai_consent_status('nutritionist')->>'valid')::boolean,'independent consent');
select pg_temp.err('42501',$q$select public.furgo_ai_claim('nutritionist',gen_random_uuid())$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_write_message(null,null,'assistant','forged',null)$q$);
reset role;
select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
set local role authenticated;
select public.furgo_ai_exchange('pet_assistant',1,gen_random_uuid());
select public.furgo_ai_claim('pet_assistant',gen_random_uuid());
select public.furgo_ai_set_consent('pet_assistant',null,false,false);
select pg_temp.err('42501',$q$select public.furgo_ai_exchange('pet_assistant',1,gen_random_uuid())$q$);
select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
select pg_temp.err('23505',$q$select public.furgo_ai_claim('pet_assistant',gen_random_uuid())$q$);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);
select pg_temp.actor('71000000-0000-4000-8000-000000000003');
select public.furgo_ai_publish_consent('pet_assistant','v2','Updated','v1');
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.ok(not (public.furgo_ai_consent_status('pet_assistant')->>'valid')::boolean
 and (public.furgo_ai_consent_status('nutritionist')->>'valid')::boolean,'version invalidation');
select public.furgo_ai_set_consent('pet_assistant','v2',true,true);
reset role;
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_begin_context_request('71000000-0000-4000-8000-000000000001',
 'pet_assistant','72000000-0000-4000-8000-000000000003',gen_random_uuid(),'instant',repeat('a',64))$q$);
select set_config('test.a',public.furgo_ai_begin_context_request('71000000-0000-4000-8000-000000000001',
 'pet_assistant','72000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))::text,true);
select set_config('test.b',public.furgo_ai_begin_context_request('71000000-0000-4000-8000-000000000001',
 'pet_assistant','72000000-0000-4000-8000-000000000002',gen_random_uuid(),'instant',repeat('b',64))::text,true);
select set_config('test.n',public.furgo_ai_begin_context_request('71000000-0000-4000-8000-000000000001',
 'nutritionist',null,gen_random_uuid(),'instant',repeat('c',64))::text,true);
select pg_temp.ok(current_setting('test.a')::jsonb->>'conversation_id' <>
 current_setting('test.b')::jsonb->>'conversation_id','pet separation');
select pg_temp.ok((public.furgo_ai_pet_context('71000000-0000-4000-8000-000000000001','nutritionist',null,
 array['profile'],null,null,(current_setting('test.n')::jsonb->>'id')::uuid)->>'clarification_required')::boolean,'clarification');
select set_config('test.context',public.furgo_ai_pet_context('71000000-0000-4000-8000-000000000001',
 'pet_assistant','72000000-0000-4000-8000-000000000001',array['profile','health','daily','reminders','bookings','knowledge'],
 null,null,(current_setting('test.a')::jsonb->>'id')::uuid,array['profile'])::text,true);
select pg_temp.ok(jsonb_array_length(current_setting('test.context')::jsonb->'health')=30
 and jsonb_array_length(current_setting('test.context')::jsonb->'daily')=7
 and not (current_setting('test.context')::jsonb->'daily'->0 ? 'email'),'context limits and minimization');
select pg_temp.err('42501',$q$select public.furgo_ai_pet_context('71000000-0000-4000-8000-000000000001',
 'pet_assistant','72000000-0000-4000-8000-000000000003',array['profile'],null,null,
 (current_setting('test.a')::jsonb->>'id')::uuid)$q$);
select pg_temp.err('22023',$q$select public.furgo_ai_write_message('71000000-0000-4000-8000-000000000001',
 (current_setting('test.a')::jsonb->>'id')::uuid,'system','forged','72000000-0000-4000-8000-000000000001')$q$);
select public.furgo_ai_write_message('71000000-0000-4000-8000-000000000001',
 (current_setting('test.a')::jsonb->>'id')::uuid,'user','Synthetic question','72000000-0000-4000-8000-000000000001');
reset role;
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000002');
select pg_temp.err('42501',$q$select public.furgo_ai_history((current_setting('test.a')::jsonb->>'conversation_id')::uuid)$q$);
select pg_temp.actor('71000000-0000-4000-8000-000000000003');
select pg_temp.err('42501',$q$select public.furgo_ai_history((current_setting('test.a')::jsonb->>'conversation_id')::uuid)$q$);
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant',null,false,false);
select pg_temp.ok(jsonb_array_length(public.furgo_ai_history((current_setting('test.a')::jsonb->>'conversation_id')::uuid))=1,'history after withdrawal');
select public.furgo_ai_clear_chat((current_setting('test.a')::jsonb->>'conversation_id')::uuid);
select public.furgo_ai_set_consent('pet_assistant','v2',true,true);
reset role;
set local role service_role;
select pg_temp.err('42501',$q$select public.furgo_ai_write_message('71000000-0000-4000-8000-000000000001',
 (current_setting('test.a')::jsonb->>'id')::uuid,'assistant','late','72000000-0000-4000-8000-000000000001')$q$);
reset role;
select pg_temp.ok((select balance=4 from public.furgo_coin_wallets where user_id='71000000-0000-4000-8000-000000000001')
 and (select balance=200 from furgo_ai.energy_wallets where user_id='71000000-0000-4000-8000-000000000001'
 and service_id='pet_assistant'),'financial preservation');

savepoint malformed;
insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
 values ('customer:furgo-pet-assistant-preview-history:71000000-0000-4000-8000-000000000001','customer','furgo-pet-assistant-preview-history','71000000-0000-4000-8000-000000000001',
 '{"72000000-0000-4000-8000-000000000003":[{"role":"user","text":"foreign"}]}');
select furgo_ai.activate_legacy_chat('RETIRE LEGACY AI CHAT FOR WP09');
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.err('42501','select public.furgo_ai_import_legacy()');
reset role;
rollback to savepoint malformed;
release savepoint malformed;
-- Duplicate and noncanonical sources must survive rejection intact.
savepoint duplicate_source;
insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values
 ('customer:furgo-pet-assistant-preview-history:71000000-0000-4000-8000-000000000001','customer',
 'furgo-pet-assistant-preview-history','71000000-0000-4000-8000-000000000001',
 '{"72000000-0000-4000-8000-000000000002":[{"role":"user","text":"first"}]}'),
 ('duplicate-source','customer','furgo-pet-assistant-preview-history','71000000-0000-4000-8000-000000000001',
 '{"72000000-0000-4000-8000-000000000002":[{"role":"user","text":"second"}]}');
select furgo_ai.activate_legacy_chat('RETIRE LEGACY AI CHAT FOR WP09');
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.err('22023','select public.furgo_ai_import_legacy()');
reset role;
select pg_temp.ok((select count(*)=2 from public.app_data where storage_key='furgo-pet-assistant-preview-history')
 and not exists(select from furgo_ai.legacy_imports)
 and not exists(select from furgo_ai.messages where role='legacy_user'),'duplicates preserved');
rollback to duplicate_source;
release duplicate_source;

savepoint noncanonical_source;
insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
 values ('noncanonical','customer','furgo-pet-assistant-preview-history','71000000-0000-4000-8000-000000000001','{}');
select furgo_ai.activate_legacy_chat('RETIRE LEGACY AI CHAT FOR WP09');
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.err('22023','select public.furgo_ai_import_legacy()');
reset role;
select pg_temp.ok((select count(*)=1 from public.app_data where record_id='noncanonical')
 and not exists(select from furgo_ai.legacy_imports),'noncanonical preserved');
rollback to noncanonical_source;
release noncanonical_source;

-- Legacy source stays private, imports once, and cannot resurrect cleared chat.
insert into public.app_data(record_id,scope,storage_key,owner_id,payload) values
 ('customer:furgo-pet-assistant-preview-history:71000000-0000-4000-8000-000000000001','customer',
 'furgo-pet-assistant-preview-history','71000000-0000-4000-8000-000000000001',
 '{"72000000-0000-4000-8000-000000000001":[{"role":"user","text":"cleared"}],
 "72000000-0000-4000-8000-000000000002":[{"role":"assistant","text":"legacy","createdAt":"2026-01-01T00:00:00Z"}]}'),
 ('customer:unrelated:71000000-0000-4000-8000-000000000001','customer','unrelated',
 '71000000-0000-4000-8000-000000000001','{"keep":true}');
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*)=0 from public.app_data where storage_key='furgo-pet-assistant-preview-history'),
 'Director cannot read legacy chat');
select pg_temp.ok(public.has_role(auth.uid(),'admin'),'Director admin role fixture');
select pg_temp.ok((select count(*)=1 from public.app_data where storage_key='unrelated'),
 'Director retains unrelated admin read access');
reset role;
select furgo_ai.activate_legacy_chat('RETIRE LEGACY AI CHAT FOR WP09');
savepoint import_failure;
create function pg_temp.fail_import() returns trigger language plpgsql as $$
begin raise exception 'Synthetic import failure' using errcode='P0001'; end $$;
create trigger synthetic_import_failure before insert on furgo_ai.messages
 for each row execute function pg_temp.fail_import();
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.err('P0001','select public.furgo_ai_import_legacy()');
reset role;
select pg_temp.ok((select count(*)=1 from public.app_data where storage_key='furgo-pet-assistant-preview-history')
 and not exists(select from furgo_ai.legacy_imports),'failed import preserves source');
rollback to import_failure;
release import_failure;

savepoint retirement_failure;
create function pg_temp.skip_retirement() returns trigger language plpgsql as $$
begin return null; end $$;
create trigger synthetic_retirement_failure before delete on public.app_data
 for each row when (old.storage_key='furgo-pet-assistant-preview-history')
 execute function pg_temp.skip_retirement();
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.err('40001','select public.furgo_ai_import_legacy()');
reset role;
select pg_temp.ok((select count(*)=1 from public.app_data where storage_key='furgo-pet-assistant-preview-history')
 and not exists(select from furgo_ai.legacy_imports)
 and not exists(select from furgo_ai.messages where role in ('legacy_user','legacy_assistant')),
 'failed retirement rolls back import');
rollback to retirement_failure;
release retirement_failure;

set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select pg_temp.ok(public.furgo_ai_import_legacy()=1,'import excludes cleared pet');
select pg_temp.ok(public.furgo_ai_import_legacy()=0,'idempotent import');
reset role;
select pg_temp.ok(not exists(select from public.app_data where storage_key='furgo-pet-assistant-preview-history')
 and exists(select from public.app_data where storage_key='unrelated'),'retirement scope');
select pg_temp.ok((select count(*)=1 from furgo_ai.messages where role='legacy_assistant'
 and created_at='2026-01-01T00:00:00Z'),'legacy provenance and timestamp');
select pg_temp.err('42501',$q$insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
 values('replay','customer','furgo-pet-assistant-preview-history','71000000-0000-4000-8000-000000000001','{}')$q$);
do $$
declare r jsonb; i integer;
begin
 for i in 1..25 loop
   r:=public.furgo_ai_begin_context_request('71000000-0000-4000-8000-000000000001','pet_assistant',
     '72000000-0000-4000-8000-000000000002',gen_random_uuid(),'instant',repeat('d',64));
   perform public.furgo_ai_write_message('71000000-0000-4000-8000-000000000001',(r->>'id')::uuid,
     'user','Synthetic '||i,'72000000-0000-4000-8000-000000000002');
 end loop;
 perform set_config('test.page',r->>'conversation_id',true);
end $$;
set local role authenticated;
select pg_temp.actor('71000000-0000-4000-8000-000000000001');
select set_config('test.page1',public.furgo_ai_history(current_setting('test.page')::uuid)::text,true);
select pg_temp.ok(jsonb_array_length(current_setting('test.page1')::jsonb)=20,'first page');
select pg_temp.ok(jsonb_array_length(public.furgo_ai_history(current_setting('test.page')::uuid,
 (current_setting('test.page1')::jsonb->0->>'sequence')::bigint))=6,'older page');
reset role;
delete from public.pet_profiles where id='72000000-0000-4000-8000-000000000002';
select pg_temp.ok(not exists(select from furgo_ai.messages where pet_id='72000000-0000-4000-8000-000000000002'),
 'pet deletion removes active context');
insert into furgo_ai.consent_events(user_id,service_id,version,status)
 values ('71000000-0000-4000-8000-000000000002','pet_assistant','v2','granted');
delete from auth.users where id='71000000-0000-4000-8000-000000000002';
select pg_temp.ok(not exists(select from furgo_ai.consent_events where user_id='71000000-0000-4000-8000-000000000002')
 and not exists(select from furgo_ai.energy_wallets where user_id='71000000-0000-4000-8000-000000000002'),
 'account cascade without legacy financial rows');
select pg_temp.ok((select count(*)=2 from furgo_ai.financial_ledger),'ledger retained');
rollback;
