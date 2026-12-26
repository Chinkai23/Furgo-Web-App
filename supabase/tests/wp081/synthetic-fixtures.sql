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

insert into public.furgo_coin_wallets(user_id,balance) values ('91000000-0000-4000-8000-000000000001',7);
select pg_temp.actor('91000000-0000-4000-8000-000000000002');
select public.furgo_ai_management_dashboard();
-- Funding and usage below are synthetic fixture records only.
do $$ declare s text; req uuid; begin
 foreach s in array array['pet_assistant','nutritionist'] loop
 req := (public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001',s,'92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
 insert into furgo_ai.executions(request_id,user_id,service_id,state,snapshot,reserved,charged,max_output,input_bound,usage,actual_myr,outcome)
 values(req,'91000000-0000-4000-8000-000000000001',s,'settled','{}',10,5,400,1000,'{"input":1000,"cached":200,"output":100}',0.0006225,'completed');
 insert into furgo_ai.execution_entries(request_id,user_id,service_id,reserved,charged,released,actual_myr,outcome)
 values(req,'91000000-0000-4000-8000-000000000001',s,10,5,5,0.0006225,'completed');
 end loop;
 req := (public.furgo_ai_begin_context_request('91000000-0000-4000-8000-000000000001','pet_assistant','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'instant',repeat('b',64))->>'id')::uuid;
 insert into furgo_ai.executions(request_id,user_id,service_id,state,snapshot,reserved,max_output,input_bound)
 values(req,'91000000-0000-4000-8000-000000000001','pet_assistant','unknown','{}',12,400,1000);
 update furgo_ai.energy_wallets set balance=case service_id when 'pet_assistant' then 983 else 995 end where user_id='91000000-0000-4000-8000-000000000001';
end $$;
select pg_temp.actor('91000000-0000-4000-8000-000000000002');
set local role authenticated;
select pg_temp.ok((public.furgo_ai_management_dashboard()->>'outstanding_coins')::numeric=7,'unused coins once');

select pg_temp.actor('91000000-0000-4000-8000-000000000001');
do $$ begin
 begin perform public.furgo_ai_management_dashboard(); raise exception 'Expected denial'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.actor(null);
do $$ begin
 begin perform public.furgo_ai_management_dashboard(); raise exception 'Expected anonymous denial'; exception when insufficient_privilege then null; end;
end $$;
select pg_temp.actor('91000000-0000-4000-8000-000000000002');
commit;
