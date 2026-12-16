-- Rollback-only synthetic authorization and rate tests.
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
 ('95000000-0000-4000-8000-000000000001','accept-a@example.test',now()),
 ('95000000-0000-4000-8000-000000000002','accept-director@example.test',now()),
 ('95000000-0000-4000-8000-000000000003','accept-b@example.test',now());
insert into furgo_registration.legacy_accounts(user_id) select id from auth.users where email like 'accept-%@example.test';
insert into public.portal_access(user_id,level) values ('95000000-0000-4000-8000-000000000002','director');
insert into public.user_roles(user_id,role) values ('95000000-0000-4000-8000-000000000002','admin');
insert into public.pet_profiles(id,user_id,name) values
 ('96000000-0000-4000-8000-000000000001','95000000-0000-4000-8000-000000000001','Synthetic');
set local role authenticated;
select pg_temp.actor('95000000-0000-4000-8000-000000000002');
select public.furgo_ai_publish_consent('pet_assistant','v1','Synthetic',null);
select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());
select pg_temp.err('22023',$q$select public.furgo_ai_activate_pricing('pet_assistant',2,1)$q$);
select public.furgo_ai_override_fx(4.5,null);
select public.furgo_ai_activate_pricing('pet_assistant',2,1);
select pg_temp.actor('95000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
reset role;
select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
update furgo_ai.energy_wallets set balance=1000 where user_id='95000000-0000-4000-8000-000000000001';


savepoint auth_check;
select set_config('auth.req',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id',true);
select set_config('auth.conv',(select conversation_id::text from furgo_ai.requests where id=current_setting('auth.req')::uuid),true);
set local role anon;
select pg_temp.err('42501','select public.furgo_ai_checkpoint(null,1,''x'')');
reset role;
set local role authenticated;
select pg_temp.actor('95000000-0000-4000-8000-000000000002');
select pg_temp.err('42501',$q$select public.furgo_ai_request_status(current_setting('auth.req')::uuid,'pet_assistant',
 current_setting('auth.conv')::uuid,
 '96000000-0000-4000-8000-000000000001')$q$);
select pg_temp.err('42501','select * from furgo_ai.stream_checkpoints');
select pg_temp.err('42501','update furgo_ai.energy_wallets set balance=999');
select public.furgo_ai_configure('pet_assistant',3,'disabled',pg_temp.modes());
reset role;
select pg_temp.err('42501',$q$select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('auth.req')::uuid,1000)$q$);
rollback to auth_check;
release auth_check;
savepoint model_disabled;
select set_config('model.req',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id',true);
set local role authenticated;
select pg_temp.actor('95000000-0000-4000-8000-000000000002');
select public.furgo_ai_configure('pet_assistant',3,'all',jsonb_set(pg_temp.modes(),'{0,enabled}','false'));
reset role;
select pg_temp.err('42501',$q$select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('model.req')::uuid,1000)$q$);
rollback to model_disabled;
release model_disabled;
savepoint hour_limit;
-- Seed synthetic historical dispatch timestamps to test the exact hourly boundary.
do $$
declare id uuid; i integer;
begin
 for i in 1..100 loop
  id:=(public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001','pet_assistant',
    '96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
  insert into furgo_ai.executions(request_id,user_id,service_id,state,snapshot,reserved,max_output,input_bound,dispatched_at)
   values(id,'95000000-0000-4000-8000-000000000001','pet_assistant','settled','{}',0,128,1000,now()-interval '2 minutes');
 end loop;
end $$;
select set_config('hour.req',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'think',repeat('b',64))->>'id',true);
select pg_temp.err('54000',$q$select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('hour.req')::uuid,1000)$q$);
update furgo_ai.executions set dispatched_at=now()-interval '2 hours'
 where request_id=(select request_id from furgo_ai.executions limit 1);
select pg_temp.ok((public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',
 current_setting('hour.req')::uuid,1000)->>'dispatch')::boolean,'hour boundary');
rollback to hour_limit;
release hour_limit;
savepoint pause_retry;
update furgo_ai.energy_wallets set balance=0 where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant';
select set_config('limit.pause',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id',true);
select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('limit.pause')::uuid,1000);
update furgo_ai.energy_wallets set balance=1000 where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant';
select pg_temp.ok((public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',
 current_setting('limit.pause')::uuid,1000)->>'dispatch')::boolean=false,'no implicit resume');
rollback to pause_retry;
release pause_retry;
savepoint adaptive;
-- A balance between the minimum and maximum must reduce output safely.
update furgo_ai.energy_wallets set balance=11 where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant';
select set_config('limit.adapt',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id',true);
select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('limit.adapt')::uuid,1000);
select pg_temp.ok((select max_output between 128 and 399 and reserved<=11 from furgo_ai.executions
 where request_id=current_setting('limit.adapt')::uuid),'adaptive');
rollback to adaptive;
release adaptive;
savepoint fx_snapshot;
select set_config('limit.fx',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id',true);
select furgo_ai.set_fx(5,'automatic',now()-interval '3 days',null,null);
select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('limit.fx')::uuid,1000);
select pg_temp.ok((select (snapshot->>'usd_myr')::numeric=4.5 from furgo_ai.executions
 where request_id=current_setting('limit.fx')::uuid),'original FX snapshot');
select public.furgo_ai_capture_response(current_setting('limit.fx')::uuid,'',null,'failed');
select public.furgo_ai_settle_execution(current_setting('limit.fx')::uuid);
select set_config('limit.stale',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'think',repeat('a',64))->>'id',true);
select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('limit.stale')::uuid,1000);
select pg_temp.ok((select (snapshot->>'usd_myr')::numeric=5 from furgo_ai.executions
 where request_id=current_setting('limit.stale')::uuid),'valid stale FX');
rollback to fx_snapshot;
release fx_snapshot;
select pg_temp.ok(not has_function_privilege('anon','public.furgo_ai_request_status(uuid,text,uuid,uuid)','execute')
 and not has_function_privilege('authenticated','public.furgo_ai_checkpoint(uuid,bigint,text)','execute')
 and not has_function_privilege('authenticated','public.furgo_ai_release_stale(uuid)','execute'),'RPC grants');
do $$
declare id uuid; i integer; b numeric;
begin
 select balance into b from furgo_ai.energy_wallets where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant';
 for i in 1..20 loop
  id:=(public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001','pet_assistant',
    '96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
  perform public.furgo_ai_quick_reply('95000000-0000-4000-8000-000000000001',id,'Hello! How can I help?');
 end loop;
 perform pg_temp.ok((select balance=b from furgo_ai.energy_wallets where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant'),'quick no charge');
end $$;
select set_config('limit.id',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('b',64))->>'id',true);
select pg_temp.ok((select count(*)=0 from furgo_ai.executions),'quick no provider reservation');
select pg_temp.err('54000',$q$select public.furgo_ai_quick_reply('95000000-0000-4000-8000-000000000001',current_setting('limit.id')::uuid,'Hello! How can I help?')$q$);
do $$
declare id uuid; i integer;
begin
 for i in 1..10 loop
  id:=(public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001','pet_assistant',
    '96000000-0000-4000-8000-000000000001',gen_random_uuid(),case when i%2=0 then 'instant' else 'think' end,repeat('c',64))->>'id')::uuid;
  perform public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',id,1000);
  perform public.furgo_ai_capture_response(id,'',null,'failed');
  perform public.furgo_ai_settle_execution(id);
 end loop;
end $$;
select pg_temp.err('54000',$q$select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('limit.id')::uuid,1000)$q$);
-- Disabled service, withdrawn consent and forged pet are denied.
set local role authenticated;
select pg_temp.actor('95000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant',null,false,false);
reset role;
select pg_temp.err('42501',$q$select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('limit.id')::uuid,1000)$q$);
rollback;
