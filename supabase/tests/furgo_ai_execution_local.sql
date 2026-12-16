-- Synthetic fixtures only. Run in a disposable local migration-chain database.
\set ON_ERROR_STOP on
begin;
create function pg_temp.ok(b boolean,l text) returns void language plpgsql as $$
begin if b is not true then raise exception 'Failed: %',l; end if; end $$;
create function pg_temp.actor(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',u::text,true);
perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true); end $$;
create function pg_temp.modes() returns jsonb language sql as $$
select '[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},
{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]'::jsonb $$;
insert into auth.users(id,email,email_confirmed_at) values
 ('91000000-0000-4000-8000-000000000001','engine-customer@example.test',now()),
 ('91000000-0000-4000-8000-000000000002','engine-director@example.test',now());
insert into furgo_registration.legacy_accounts(user_id) select id from auth.users where email like 'engine-%@example.test';
insert into public.portal_access(user_id,level) values ('91000000-0000-4000-8000-000000000002','director');
insert into public.user_roles(user_id,role) values ('91000000-0000-4000-8000-000000000002','admin');
insert into public.pet_profiles(id,user_id,name) values
 ('92000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000001','Synthetic');
set local role authenticated;
select pg_temp.actor('91000000-0000-4000-8000-000000000002');
select public.furgo_ai_publish_consent('pet_assistant','v1','Synthetic',null);
select public.furgo_ai_publish_consent('nutritionist','v1','Synthetic',null);
select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());
select public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes());
select public.furgo_ai_override_fx(4.5,null);
select public.furgo_ai_activate_pricing('pet_assistant',2,1);
select public.furgo_ai_activate_pricing('nutritionist',2,1);
select pg_temp.actor('91000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);
reset role;
select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
-- Synthetic local funding, never a production credit path.
update furgo_ai.energy_wallets set balance=1000 where user_id='91000000-0000-4000-8000-000000000001';
select set_config('test.req',public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001',
 'pet_assistant','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id',true);
select pg_temp.ok((public.furgo_ai_reserve_execution('91000000-0000-4000-8000-000000000001',
 current_setting('test.req')::uuid,1000)->>'dispatch')::boolean,'dispatch');
select pg_temp.ok(not (public.furgo_ai_reserve_execution('91000000-0000-4000-8000-000000000001',
 current_setting('test.req')::uuid,1000)->>'dispatch')::boolean,'no duplicate');
select public.furgo_ai_capture_response(current_setting('test.req')::uuid,'Synthetic answer',
 '{"input":1000,"cached":500,"output":100}','completed');
select public.furgo_ai_settle_execution(current_setting('test.req')::uuid);
select public.furgo_ai_settle_execution(current_setting('test.req')::uuid);
select pg_temp.ok((select count(*)=1 and bool_and(charged+released=reserved and charged>0)
 from furgo_ai.execution_entries where request_id=current_setting('test.req')::uuid),'single reconciled entry');
select pg_temp.ok((select balance=1000-(select charged from furgo_ai.execution_entries where request_id=current_setting('test.req')::uuid)
 from furgo_ai.energy_wallets where user_id='91000000-0000-4000-8000-000000000001' and service_id='pet_assistant'),'balance');
select pg_temp.ok((select balance=1000 from furgo_ai.energy_wallets where user_id='91000000-0000-4000-8000-000000000001'
 and service_id='nutritionist'),'independent wallet');
-- Explicit pet associations only, including legacy medication and grooming.
insert into public.grooming_bookings(user_id,reference,outlet,appointment_date,appointment_time,status,details)
 values ('91000000-0000-4000-8000-000000000001','synthetic-groom','test',
 furgo_ai.local_day(now())+1,'10:00','Pending / Confirmed',
 '{"pets":[{"id":"92000000-0000-4000-8000-000000000001"}]}');
insert into public.app_data(record_id,scope,storage_key,owner_id,payload)
 values ('synthetic-medicine','customer','furgo-demo-pet-reminders','91000000-0000-4000-8000-000000000001',
 '{"92000000-0000-4000-8000-000000000001":{"medicine":{"name":"Synthetic","dosage":"test"},
 "medicines":[{"name":"Synthetic","dosage":"test"}]}}');
select pg_temp.ok(jsonb_array_length(public.furgo_ai_pet_context(
 '91000000-0000-4000-8000-000000000001','pet_assistant','92000000-0000-4000-8000-000000000001',
 array['bookings','medicine'],null,null,current_setting('test.req')::uuid)->'bookings')=1,'grooming');
select pg_temp.ok(jsonb_array_length(public.furgo_ai_pet_context(
 '91000000-0000-4000-8000-000000000001','pet_assistant','92000000-0000-4000-8000-000000000001',
 array['medicine'],null,null,current_setting('test.req')::uuid)->'care_schedule')=1,'medicine dedup');
select set_config('test.nut',public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001',
 'nutritionist','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'think',repeat('b',64))->>'id',true);
select pg_temp.ok((public.furgo_ai_reserve_execution('91000000-0000-4000-8000-000000000001',
 current_setting('test.nut')::uuid,1000)->>'dispatch')::boolean,'think dispatch');
select public.furgo_ai_capture_response(current_setting('test.nut')::uuid,'Synthetic partial',
 '{"input":5000,"cached":0,"output":900}','limit');
select public.furgo_ai_settle_execution(current_setting('test.nut')::uuid);
select pg_temp.ok((select charged=reserved and actual_myr>0 from furgo_ai.execution_entries
 where request_id=current_setting('test.nut')::uuid),'overage capped');
rollback;
