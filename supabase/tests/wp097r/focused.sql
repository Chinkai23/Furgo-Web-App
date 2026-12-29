\set ON_ERROR_STOP on
begin;
do $$begin if current_database()<>'wp097r' then raise exception 'Isolated wp097r database required';end if;end$$;
create function pg_temp.ok(b boolean,l text) returns void language plpgsql as $$begin if b is not true then raise exception 'WP097R FAIL: %',l;end if;raise notice 'PASS %',l;end$$;
create function pg_temp.request(s text,m text) returns uuid language plpgsql as $$
declare u uuid:=gen_random_uuid();p uuid:=gen_random_uuid();q uuid;begin
 perform wp094r_qa.enroll(u);perform set_config('request.jwt.claim.sub',u::text,true);
 perform public.furgo_ai_set_consent(s,'v1',true,true);
 insert into public.pet_profiles(id,user_id,name)values(p,u,'WP097R synthetic');
 insert into furgo_ai.energy_wallets(user_id,service_id,balance)values(u,s,1000)on conflict(user_id,service_id)do update set balance=1000;
 q:=(public.furgo_ai_begin_context_request(u,s,p,gen_random_uuid(),m,repeat('e',64))->>'id')::uuid;return q;
end$$;
-- Restore only synthetic test prerequisites through existing Director RPCs.
select active_version as pa_version from furgo_ai.services where service_id='pet_assistant' \gset
select active_version as nu_version from furgo_ai.services where service_id='nutritionist' \gset
select active_version as fx_version from furgo_ai.fx_state where singleton \gset
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
set local role authenticated;
select public.furgo_registration_pre_request();
select public.furgo_ai_configure('pet_assistant',:pa_version,'all','[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]');
select public.furgo_ai_configure('nutritionist',:nu_version,'all','[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]');
select public.furgo_ai_override_fx(4.5,:fx_version);
reset role;

delete from furgo_ai.acceptance_permits;
delete from furgo_ai.acceptance_certificates;
update furgo_ai.acceptance_round set enabled=true,requests=0,authorized_usd=0;
create function pg_temp.denied(q text,expected text) returns void language plpgsql as $$begin
 begin execute q;exception when others then if sqlerrm not like '%'||expected||'%' then raise;end if;return;end;
 raise exception 'Expected rejection: %',expected;end$$;
insert into furgo_ai.acceptance_certificates values
 ('gpt-6-luna','mock','WP097R synthetic only',now()+interval '1 day',4000,800,0.10,0.01,0.50,0.0008),
 ('gpt-6.1-terra','mock','WP097R synthetic only',now()+interval '1 day',4000,800,1,0.05,5,0.008);
do $$declare s text;m text;q uuid;u uuid;g jsonb;b numeric;calc jsonb;h text:=repeat('a',64);begin
 foreach s in array array['pet_assistant','nutritionist'] loop foreach m in array array['instant','think'] loop
 q:=pg_temp.request(s,m);select user_id into u from furgo_ai.requests where id=q;
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id=s;
 g:=public.furgo_ai_text_count_claim(u,q,m,h,'mock');perform pg_temp.ok((g->>'dispatch')::boolean and g->>'cost_usd'='0',s||' '||m||' count claimed free');
 perform pg_temp.ok((select balance=b from furgo_ai.energy_wallets where user_id=u and service_id=s),s||' '||m||' no counting Energy');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),s||' '||m||' no count execution');
 perform pg_temp.ok(not(public.furgo_ai_text_count_claim(u,q,m,h,'mock')->>'dispatch')::boolean,s||' '||m||' duplicate count denied');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Qualified count unavailable');
 perform public.furgo_ai_text_count_record(u,q,h,137,'counted');perform public.furgo_ai_text_count_record(u,q,h,137,'counted');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,repeat('b',64)),'Qualified count unavailable');
 g:=public.furgo_ai_acceptance_reserve_counted(u,q,h);perform pg_temp.ok((g->>'dispatch')::boolean,s||' '||m||' generation admission');
 perform pg_temp.ok((select input_bound=137 from furgo_ai.executions where request_id=q),s||' '||m||' qualified Energy input');
 perform pg_temp.ok(not(public.furgo_ai_acceptance_reserve_counted(u,q,h)->>'dispatch')::boolean,s||' '||m||' duplicate reserve denied');
 perform pg_temp.ok(not public.furgo_ai_acceptance_claim_counted(u,q,repeat('b',64)),s||' '||m||' wrong payload denied');
 perform pg_temp.ok(public.furgo_ai_acceptance_claim_counted(u,q,h),s||' '||m||' generation one shot');
 perform pg_temp.ok(not public.furgo_ai_acceptance_claim_counted(u,q,h),s||' '||m||' duplicate generation denied');
 calc:=public.furgo_ai_calculate_cost(q,137,0,20);
 perform public.furgo_ai_capture_response(q,'Synthetic general care','{"input":137,"cached":0,"output":20}','completed');
 perform public.furgo_ai_settle_execution(q);perform public.furgo_ai_settle_execution(q);
 perform pg_temp.ok((select balance=b-(calc->>'energy')::numeric from furgo_ai.energy_wallets where user_id=u and service_id=s),s||' '||m||' actual Energy/refund');
 perform pg_temp.ok((select actual_usd=(calc->>'cost_usd')::numeric from furgo_ai.acceptance_permits where request_id=q),s||' '||m||' actual provider cost');
 perform pg_temp.ok((select count(*)=1 and bool_and(charged+released=reserved) from furgo_ai.execution_entries where request_id=q),s||' '||m||' settlement idempotent');
 end loop;end loop;
 perform pg_temp.ok((select requests=8 and authorized_usd=0.0176 from furgo_ai.acceptance_round),'four generations plus four counts share eight slots');
end$$;
do $$declare q uuid;u uuid;h text:=repeat('c',64);b numeric;v bigint;begin
 q:=pg_temp.request('pet_assistant','instant');select user_id into u from furgo_ai.requests where id=q;
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');
 perform pg_temp.denied(format('select public.furgo_ai_text_count_record(%L,%L,%L,4001,%L)',u,q,h,'counted'),'Invalid count result');
 perform public.furgo_ai_text_count_record(u,q,h,null,'unknown');
 perform pg_temp.ok(not(public.furgo_ai_text_count_claim(u,q,'instant',h,'mock')->>'dispatch')::boolean,'unknown counting attempt cannot retry');
 perform pg_temp.denied(format('select public.furgo_ai_text_count_record(%L,%L,%L,40,%L)',u,q,h,'counted'),'Count result conflict');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'unknown count has no Energy execution');
 q:=pg_temp.request('nutritionist','think');select user_id into u from furgo_ai.requests where id=q;
 perform public.furgo_ai_text_count_claim(u,q,'think',h,'mock');
 perform pg_temp.ok(public.furgo_ai_stop_request(q,'nutritionist',(select conversation_id from furgo_ai.requests where id=q),(select selected_pet_id from furgo_ai.requests where id=q)),'Stop during counting');
 perform pg_temp.denied(format('select public.furgo_ai_text_count_record(%L,%L,%L,40,%L)',u,q,h,'counted'),'Count authorization expired');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'pre-count Stop never reserves Energy');
 q:=pg_temp.request('pet_assistant','instant');select user_id into u from furgo_ai.requests where id=q;
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,40,'counted');
 perform public.furgo_ai_set_consent('pet_assistant','v1',false,true);
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Authorization expired');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'consent withdrawal between count and generation');
 q:=pg_temp.request('nutritionist','instant');select user_id into u from furgo_ai.requests where id=q;
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,40,'counted');
 delete from public.pet_profiles where user_id=u;
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Authorization expired');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'pet deletion between count and generation');
 q:=pg_temp.request('pet_assistant','instant');select user_id into u from furgo_ai.requests where id=q;
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve(%L,%L,100,%L)',u,q,'mock'),'Qualified count identity required');
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'real');perform public.furgo_ai_text_count_record(u,q,h,40,'counted');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Reliable cost authorization unavailable');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'free count does not fabricate real generation certificate');
end$$;
do $$declare q uuid;u uuid;h text:=repeat('d',64);begin
 q:=pg_temp.request('nutritionist','think');select user_id into u from furgo_ai.requests where id=q;
 update furgo_ai.acceptance_round set requests=100,authorized_usd=0;
 perform pg_temp.denied(format('select public.furgo_ai_text_count_claim(%L,%L,%L,%L,%L)',u,q,'think',h,'mock'),'Acceptance limit');
 update furgo_ai.acceptance_round set requests=0,authorized_usd=0.50;
 perform pg_temp.denied(format('select public.furgo_ai_text_count_claim(%L,%L,%L,%L,%L)',u,q,'think',h,'mock'),'Acceptance limit');
 update furgo_ai.acceptance_round set requests=99,authorized_usd=0;
 perform public.furgo_ai_text_count_claim(u,q,'think',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,40,'counted');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Acceptance limit');
 perform pg_temp.ok((select requests=100 and authorized_usd=0 from furgo_ai.acceptance_round),'100th request counting consumes last slot; generation denied');
 q:=pg_temp.request('pet_assistant','instant');select user_id into u from furgo_ai.requests where id=q;
 update furgo_ai.acceptance_round set requests=0,authorized_usd=0.4999;
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,40,'counted');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Acceptance limit');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'USD boundary denies generation before Energy');
 perform pg_temp.ok((select relrowsecurity from pg_class where oid='furgo_ai.text_count_attempts'::regclass),'count ledger RLS enabled');
 perform pg_temp.ok(not has_table_privilege('service_role','furgo_ai.text_count_attempts','SELECT'),'no direct count table privilege');
 perform pg_temp.ok(not has_function_privilege('authenticated','public.furgo_ai_text_count_claim(uuid,uuid,text,text,text)','EXECUTE'),'count RPC not customer callable');
 perform pg_temp.ok(not has_function_privilege('service_role','furgo_ai.counted_generation_base(uuid,uuid,integer,text)','EXECUTE'),'no base generation bypass');
 perform pg_temp.ok(not has_function_privilege('service_role','public.furgo_ai_acceptance_reserve(uuid,uuid,integer,text)','EXECUTE'),'legacy uncounted reserve closed');
end$$;
do $$declare q uuid;u uuid;g jsonb;h text:=repeat('e',64);begin
 update furgo_ai.acceptance_round set requests=0,authorized_usd=0;
 q:=pg_temp.request('pet_assistant','instant');select user_id into u from furgo_ai.requests where id=q;
 update furgo_ai.energy_wallets set balance=0 where user_id=u and service_id='pet_assistant';
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,137,'counted');
 g:=public.furgo_ai_acceptance_reserve_counted(u,q,h);
 perform pg_temp.ok(not(g->>'dispatch')::boolean and g->>'state'='paused','insufficient Energy pauses before generation');
 perform pg_temp.ok((select requests=1 and authorized_usd=0 from furgo_ai.acceptance_round),'paused request consumes only its free count attempt');
 perform pg_temp.ok(not exists(select from furgo_ai.acceptance_permits where request_id=q),'paused request has no generation permit');
 perform pg_temp.ok((select balance=0 from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant'),'no negative Energy or count charge');
 perform pg_temp.denied(format('update furgo_ai.text_count_attempts set identity=%L where request_id=%L',repeat('f',64),q),'Count evidence immutable');
 perform pg_temp.denied(format('delete from furgo_ai.text_count_attempts where request_id=%L',q),'Count evidence retained');
 q:=pg_temp.request('nutritionist','instant');select user_id into u from furgo_ai.requests where id=q;
 insert into furgo_ai.text_count_attempts(request_id,user_id,service_id,mode,identity,provenance,state,input_tokens,claimed_at,expires_at)
 values(q,u,'nutritionist','instant',h,'mock','counted',137,now()-interval '20 minutes',now()-interval '10 minutes');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Qualified count unavailable');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'expired proof cannot reserve Energy');
end$$;
rollback;
