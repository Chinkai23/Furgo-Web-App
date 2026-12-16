-- Rollback-only synthetic settlement cases in a disposable database.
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
select public.furgo_ai_override_fx(4.5,null);
select public.furgo_ai_activate_pricing('pet_assistant',2,1);
select pg_temp.actor('95000000-0000-4000-8000-000000000001');
select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
reset role;
select furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');
update furgo_ai.energy_wallets set balance=1000 where user_id='95000000-0000-4000-8000-000000000001';

-- Independently compute expected MYR/Energy from the approved rates and FX.
-- Each case has a fresh request; the wallet starts at 1000 Energy.
create function pg_temp.case_run(outcome text,txt text,usage jsonb,expected numeric) returns void language plpgsql as $$
declare r jsonb; id uuid; before_balance numeric; reserved numeric; charged numeric; actual numeric;
begin
 select balance into before_balance from furgo_ai.energy_wallets where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant';
 r:=public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001','pet_assistant',
 '96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64));
 id:=(r->>'id')::uuid;
 perform public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',id,1000);
 perform public.furgo_ai_capture_response(id,txt,usage,outcome);
 perform public.furgo_ai_settle_execution(id);
 perform public.furgo_ai_settle_execution(id);
 select e.reserved,e.charged,e.actual_myr into reserved,charged,actual from furgo_ai.execution_entries e where request_id=id;
 perform pg_temp.ok(charged=least(reserved,expected),'charge');
 perform pg_temp.ok((select balance=before_balance-charged and balance>=0 from furgo_ai.energy_wallets
 where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant'),'balance');
 perform pg_temp.ok((select count(*)=1 and bool_and(e.charged+e.released=e.reserved) from furgo_ai.execution_entries e where request_id=id),'unique');
 if usage is not null then
  perform pg_temp.ok(actual=(((usage->>'input')::numeric-(usage->>'cached')::numeric)*0.1+
   (usage->>'cached')::numeric*0.01+(usage->>'output')::numeric*0.5)/1000000*4.5,'actual MYR');
 end if;
end $$;
-- 1000 input (500 cached), 100 output includes any reasoning tokens.
-- ((500*.1 + 500*.01 + 100*.5)/1e6)*4.5*10000*1.25 = 5.90625
select pg_temp.case_run('completed','Valid','{"input":1000,"cached":500,"output":100}',5.90625);
select pg_temp.case_run('limit','Partial','{"input":1000,"cached":500,"output":100}',5.90625);
select pg_temp.case_run('cancelled','Visible partial','{"input":1000,"cached":500,"output":100}',5.90625);
select pg_temp.case_run('cancelled','Visible partial',null,0);
select pg_temp.case_run('failed','', '{"input":1000,"cached":500,"output":100}',0);
select pg_temp.case_run('completed','   ', '{"input":1000,"cached":500,"output":100}',0);
select pg_temp.case_run('completed','Valid', '{"input":5000,"cached":0,"output":900}',999999);
-- Inject failure during settlement and verify the entire transaction rolls back.
select set_config('fault.id',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('c',64))->>'id',true);
select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('fault.id')::uuid,1000);
select public.furgo_ai_capture_response(current_setting('fault.id')::uuid,'Valid','{"input":1000,"cached":500,"output":100}','completed');
select set_config('fault.balance',(select balance::text from furgo_ai.energy_wallets where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant'),true);
create function pg_temp.fail_entry() returns trigger language plpgsql as $$
begin raise exception 'Synthetic failure' using errcode='P0001'; end $$;
create trigger fail_entry before insert on furgo_ai.execution_entries for each row execute function pg_temp.fail_entry();
select pg_temp.err('P0001',$q$select public.furgo_ai_settle_execution(current_setting('fault.id')::uuid)$q$);
select pg_temp.ok((select balance=current_setting('fault.balance')::numeric from furgo_ai.energy_wallets
 where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant')
 and (select state='captured' from furgo_ai.executions where request_id=current_setting('fault.id')::uuid)
 and not exists(select from furgo_ai.execution_entries where request_id=current_setting('fault.id')::uuid),'settlement rollback');
drop trigger fail_entry on furgo_ai.execution_entries;
select public.furgo_ai_settle_execution(current_setting('fault.id')::uuid);
-- Direct browser access and forged privileged calls are denied.
select pg_temp.ok(not has_function_privilege('authenticated','public.furgo_ai_capture_response(uuid,text,jsonb,text)','execute')
 and not has_function_privilege('authenticated','public.furgo_ai_settle_execution(uuid)','execute')
 and not has_function_privilege('service_role','public.furgo_ai_capture_usage(uuid,jsonb,text)','execute')
 and not has_table_privilege('authenticated','furgo_ai.executions','update')
 and not has_table_privilege('authenticated','furgo_ai.stream_checkpoints','select'),'privilege isolation');
set local role authenticated;
select pg_temp.actor('95000000-0000-4000-8000-000000000002');
select pg_temp.err('42501','select * from furgo_ai.stream_checkpoints');
select pg_temp.err('42501',$q$select public.furgo_ai_settle_execution(current_setting('fault.id')::uuid)$q$);
reset role;
-- Failure during terminal release must also roll back the wallet credit.
select set_config('fault.release',public.furgo_ai_begin_context_request('95000000-0000-4000-8000-000000000001',
 'pet_assistant','96000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('d',64))->>'id',true);
select public.furgo_ai_reserve_execution('95000000-0000-4000-8000-000000000001',current_setting('fault.release')::uuid,1000);
update furgo_ai.executions set updated_at=now()-interval '6 minutes' where request_id=current_setting('fault.release')::uuid;
select set_config('fault.release_balance',(select balance::text from furgo_ai.energy_wallets
 where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant'),true);
create trigger fail_release before insert on furgo_ai.execution_entries for each row execute function pg_temp.fail_entry();
select pg_temp.err('P0001',$q$select public.furgo_ai_release_stale(current_setting('fault.release')::uuid)$q$);
select pg_temp.ok((select balance=current_setting('fault.release_balance')::numeric from furgo_ai.energy_wallets
 where user_id='95000000-0000-4000-8000-000000000001' and service_id='pet_assistant')
 and (select state='dispatched' from furgo_ai.executions where request_id=current_setting('fault.release')::uuid),'release rollback');
drop trigger fail_release on furgo_ai.execution_entries;
select pg_temp.ok(public.furgo_ai_release_stale(current_setting('fault.release')::uuid),'release retry');
rollback;
