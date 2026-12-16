-- Run only in a disposable isolated database. All fixtures roll back.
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
 ('93000000-0000-4000-8000-000000000001','life-a@example.test',now()),
 ('93000000-0000-4000-8000-000000000002','life-director@example.test',now()),
 ('93000000-0000-4000-8000-000000000003','life-b@example.test',now());
insert into furgo_registration.legacy_accounts(user_id) select id from auth.users where email like 'life-%@example.test';
insert into public.portal_access(user_id,level) values ('93000000-0000-4000-8000-000000000002','director');
insert into public.user_roles(user_id,role) values ('93000000-0000-4000-8000-000000000002','admin');
insert into public.pet_profiles(id,user_id,name) values
 ('94000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000001','Synthetic');
set local role authenticated;
select pg_temp.actor('93000000-0000-4000-8000-000000000002');
select public.furgo_ai_publish_consent('pet_assistant','v1','Synthetic',null);
select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());
select public.furgo_ai_override_fx(4.5,null);
select public.furgo_ai_activate_pricing('pet_assistant',2,1);
select pg_temp.actor('93000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
reset role;
select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
update furgo_ai.energy_wallets set balance=1000 where user_id='93000000-0000-4000-8000-000000000001';
select set_config('life.receipt',public.furgo_ai_begin_context_request('93000000-0000-4000-8000-000000000001',
 'pet_assistant','94000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))::text,true);
select set_config('life.req',current_setting('life.receipt')::jsonb->>'id',true);
select set_config('life.conv',current_setting('life.receipt')::jsonb->>'conversation_id',true);
select pg_temp.ok((public.furgo_ai_reserve_execution('93000000-0000-4000-8000-000000000001',
 current_setting('life.req')::uuid,1000)->>'dispatch')::boolean,'dispatch');
select pg_temp.ok(public.furgo_ai_checkpoint(current_setting('life.req')::uuid,1,'Hello'),'checkpoint');
select pg_temp.ok(public.furgo_ai_checkpoint(current_setting('life.req')::uuid,1,'Hello'),'duplicate');
select pg_temp.err('23505',$q$select public.furgo_ai_checkpoint(current_setting('life.req')::uuid,1,'Changed')$q$);
select pg_temp.ok(public.furgo_ai_checkpoint(current_setting('life.req')::uuid,2,'Hello there'),'append');
set local role authenticated;
select pg_temp.actor('93000000-0000-4000-8000-000000000003');
select pg_temp.err('42501',$q$select public.furgo_ai_request_status(current_setting('life.req')::uuid,'pet_assistant',current_setting('life.conv')::uuid,'94000000-0000-4000-8000-000000000001')$q$);
select pg_temp.actor('93000000-0000-4000-8000-000000000001');
select pg_temp.err('42501',$q$select public.furgo_ai_request_status(current_setting('life.req')::uuid,'nutritionist',current_setting('life.conv')::uuid,'94000000-0000-4000-8000-000000000001')$q$);
select pg_temp.err('42501',$q$select public.furgo_ai_request_status(current_setting('life.req')::uuid,'pet_assistant',current_setting('life.conv')::uuid,null)$q$);
select pg_temp.ok(public.furgo_ai_request_status(current_setting('life.req')::uuid,'pet_assistant',current_setting('life.conv')::uuid,'94000000-0000-4000-8000-000000000001')->>'partial'='Hello there','reconnect');
select pg_temp.ok(public.furgo_ai_stop_request(current_setting('life.req')::uuid,'pet_assistant',current_setting('life.conv')::uuid,'94000000-0000-4000-8000-000000000001'),'stop');
select pg_temp.ok(public.furgo_ai_stop_request(current_setting('life.req')::uuid,'pet_assistant',current_setting('life.conv')::uuid,'94000000-0000-4000-8000-000000000001'),'repeat stop');
reset role;
select pg_temp.ok(not public.furgo_ai_checkpoint(current_setting('life.req')::uuid,3,'Hello there!'),'stopped worker');
select public.furgo_ai_mark_unknown(current_setting('life.req')::uuid);
update furgo_ai.executions set updated_at=now()-interval '6 minutes' where request_id=current_setting('life.req')::uuid;
select pg_temp.ok(public.furgo_ai_release_stale(current_setting('life.req')::uuid),'release');
select pg_temp.ok(not public.furgo_ai_release_stale(current_setting('life.req')::uuid),'release once');
select pg_temp.ok(not public.furgo_ai_checkpoint(current_setting('life.req')::uuid,3,'Hello there!'),'stale worker');
select pg_temp.ok((select charged=0 and released=reserved from furgo_ai.execution_entries
 where request_id=current_setting('life.req')::uuid),'unknown usage released');
set local role authenticated;
select public.furgo_ai_clear_chat(current_setting('life.conv')::uuid);
select pg_temp.err('42501',$q$select public.furgo_ai_request_status(current_setting('life.req')::uuid,'pet_assistant',current_setting('life.conv')::uuid,'94000000-0000-4000-8000-000000000001')$q$);
reset role;
select pg_temp.ok(not exists(select from furgo_ai.stream_checkpoints where request_id=current_setting('life.req')::uuid),'clear removes checkpoint');
-- Pause and explicit continuation use a new request and no held wallet funds.
update furgo_ai.energy_wallets set balance=0 where user_id='93000000-0000-4000-8000-000000000001';
select set_config('life.parent',public.furgo_ai_begin_context_request('93000000-0000-4000-8000-000000000001',
 'pet_assistant','94000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('b',64))->>'id',true);
select pg_temp.ok((public.furgo_ai_reserve_execution('93000000-0000-4000-8000-000000000001',
 current_setting('life.parent')::uuid,1000)->>'state')='paused','paused');
select pg_temp.ok((select reserved=0 from furgo_ai.executions where request_id=current_setting('life.parent')::uuid),'no held energy');
select set_config('life.pc',(select conversation_id::text from furgo_ai.requests where id=current_setting('life.parent')::uuid),true);
set local role authenticated;
select pg_temp.ok(public.furgo_ai_request_status(current_setting('life.parent')::uuid,'pet_assistant',
 current_setting('life.pc')::uuid,'94000000-0000-4000-8000-000000000001')->>'state'='paused','paused reconnect');
reset role;
update furgo_ai.energy_wallets set balance=1000 where user_id='93000000-0000-4000-8000-000000000001';
select set_config('life.client',gen_random_uuid()::text,true);
select set_config('life.child',public.furgo_ai_begin_paused('93000000-0000-4000-8000-000000000001',
 'pet_assistant','94000000-0000-4000-8000-000000000001',current_setting('life.client')::uuid,
 'instant',repeat('b',64),current_setting('life.parent')::uuid)->>'id',true);
select pg_temp.ok(public.furgo_ai_begin_paused('93000000-0000-4000-8000-000000000001',
 'pet_assistant','94000000-0000-4000-8000-000000000001',current_setting('life.client')::uuid,
 'instant',repeat('b',64),current_setting('life.parent')::uuid)->>'id'=current_setting('life.child'),'continuation replay');
select pg_temp.err('23505',$q$select public.furgo_ai_begin_paused('93000000-0000-4000-8000-000000000001',
 'pet_assistant','94000000-0000-4000-8000-000000000001',gen_random_uuid(),
 'instant',repeat('b',64),current_setting('life.parent')::uuid)$q$);
select pg_temp.ok((public.furgo_ai_reserve_execution('93000000-0000-4000-8000-000000000001',
 current_setting('life.child')::uuid,1000)->>'dispatch')::boolean,'continued');
select public.furgo_ai_capture_response(current_setting('life.child')::uuid,'Partial answer','{"input":1000,"cached":100,"output":128}','limit');
select public.furgo_ai_settle_execution(current_setting('life.child')::uuid);
select set_config('life.pc2',public.furgo_ai_begin_context_request('93000000-0000-4000-8000-000000000001',
 'pet_assistant','94000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('c',64),
 current_setting('life.child')::uuid)->>'id',true);
select pg_temp.ok((public.furgo_ai_reserve_execution('93000000-0000-4000-8000-000000000001',
 current_setting('life.pc2')::uuid,1000)->>'dispatch')::boolean,'partial continuation');
set local role authenticated;
select pg_temp.actor('93000000-0000-4000-8000-000000000001');
select pg_temp.ok(public.furgo_ai_stop_request(current_setting('life.pc2')::uuid,'pet_assistant',
 current_setting('life.pc')::uuid,'94000000-0000-4000-8000-000000000001'),'stop before terminal');
reset role;
select public.furgo_ai_capture_response(current_setting('life.pc2')::uuid,'Completed before stop observed',
 '{"input":1000,"cached":0,"output":100}','completed');
select public.furgo_ai_settle_execution(current_setting('life.pc2')::uuid);
set local role authenticated;
select pg_temp.ok(not public.furgo_ai_stop_request(current_setting('life.pc2')::uuid,'pet_assistant',
 current_setting('life.pc')::uuid,'94000000-0000-4000-8000-000000000001'),'stop after settlement');
reset role;
select pg_temp.ok((select count(*)=1 from furgo_ai.execution_entries where request_id=current_setting('life.pc2')::uuid),'settled once');
select set_config('life.late',public.furgo_ai_begin_context_request('93000000-0000-4000-8000-000000000001',
 'pet_assistant','94000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('d',64))->>'id',true);
select public.furgo_ai_reserve_execution('93000000-0000-4000-8000-000000000001',current_setting('life.late')::uuid,1000);
set local role authenticated;
select pg_temp.actor('93000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant',null,false,false);
reset role;
select pg_temp.ok(not public.furgo_ai_checkpoint(current_setting('life.late')::uuid,1,'Late'),'withdrawal blocks checkpoint');
rollback;
