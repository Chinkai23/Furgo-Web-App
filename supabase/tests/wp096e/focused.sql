\set ON_ERROR_STOP on
begin;
do $$begin if current_database()<>'wp096e' then raise exception 'Run only in isolated synthetic wp096e database';end if;end$$;
create function pg_temp.ok(b boolean,l text) returns void language plpgsql as $$begin if b is not true then raise exception 'WP096E FAIL: %',l;end if;raise notice 'PASS %',l;end$$;
create function pg_temp.request(s text,m text) returns uuid language plpgsql as $$
declare u uuid:=gen_random_uuid();p uuid:=gen_random_uuid();q uuid;begin
 perform wp094r_qa.enroll(u);perform set_config('request.jwt.claim.sub',u::text,true);
 perform public.furgo_ai_set_consent(s,'v1',true,true);
 insert into public.pet_profiles(id,user_id,name)values(p,u,'WP096E synthetic');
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
-- Resets apply only inside this rolled-back disposable synthetic clone.
delete from furgo_ai.acceptance_permits;
delete from furgo_ai.acceptance_certificates;
update furgo_ai.acceptance_round set enabled=true,requests=0,authorized_usd=0;
do $$declare q uuid;u uuid;b numeric;denied boolean:=false;begin
 q:=pg_temp.request('pet_assistant','instant');select user_id into u from furgo_ai.requests where id=q;
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant';
 begin perform public.furgo_ai_acceptance_reserve(u,q,4000,'real');exception when others then if sqlerrm not like '%Reliable cost authorization unavailable%' then raise;end if;denied:=true;end;
 perform pg_temp.ok(denied,'no real certificate denies before reservation');
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),'no execution without real certificate');
 perform pg_temp.ok((select balance=b from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant'),'no Energy debit without real certificate');
end$$;
-- Existing SQL requires max_output >=800 even for Instant; retain a conservative
-- USD0.0008 mock certificate, not the tighter 400-output USD0.0006 request bound.
insert into furgo_ai.acceptance_certificates values
 ('gpt-6-luna','mock','WP096E synthetic only; no-cache Standard; not real qualification',now()+interval '1 day',4000,800,0.10,0.01,0.50,0.0008),
 ('gpt-6.1-terra','mock','WP096E synthetic only; no-cache Standard; not real qualification',now()+interval '1 day',4000,800,1,0.05,5,0.008);
do $$declare s text;m text;q uuid;u uuid;g jsonb;calc jsonb;b numeric;expected numeric;count_before integer;usd_before numeric;begin
 foreach s in array array['pet_assistant','nutritionist'] loop
 foreach m in array array['instant','think'] loop
 q:=pg_temp.request(s,m);select user_id into u from furgo_ai.requests where id=q;
 insert into furgo_ai.energy_wallets(user_id,service_id,balance)values(u,case s when 'pet_assistant' then 'nutritionist' else 'pet_assistant' end,123);
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id=s;
 calc:=public.furgo_ai_calculate_cost(q,40,0,20);
 expected:=case m when 'instant' then 0.000014 else 0.00014 end;
 perform pg_temp.ok((calc->>'cost_usd')::numeric=expected,s||' '||m||' input/output USD');
 g:=public.furgo_ai_acceptance_reserve(u,q,4000,'mock');
 perform pg_temp.ok((g->>'dispatch')::boolean,s||' '||m||' mock permit');
 perform pg_temp.ok((g->>'maxOutput')::integer=case m when 'instant' then 400 else 800 end,s||' '||m||' unchanged output limit');
 perform pg_temp.ok(public.furgo_ai_acceptance_claim(q),s||' '||m||' single claim');
 perform pg_temp.ok(not public.furgo_ai_acceptance_claim(q),s||' '||m||' duplicate claim rejected');
 perform public.furgo_ai_capture_response(q,'Synthetic safe care information','{"input":40,"cached":0,"output":20}','completed');
 perform public.furgo_ai_settle_execution(q);perform public.furgo_ai_settle_execution(q);
 perform pg_temp.ok((select actual_usd=expected from furgo_ai.acceptance_permits where request_id=q),s||' '||m||' acceptance USD reconciliation');
 perform pg_temp.ok((select actual_myr=expected*(snapshot->>'usd_myr')::numeric and charged=(calc->>'energy')::numeric from furgo_ai.executions where request_id=q),s||' '||m||' locked FX/Energy settlement');
 perform pg_temp.ok((select balance=b-(calc->>'energy')::numeric from furgo_ai.energy_wallets where user_id=u and service_id=s),s||' '||m||' reservation remainder refunded');
 perform pg_temp.ok((select count(*)=1 and bool_and(charged+released=reserved) from furgo_ai.execution_entries where request_id=q),s||' '||m||' idempotent settlement');
 perform pg_temp.ok((select balance=123 from furgo_ai.energy_wallets where user_id=u and service_id<>s),s||' '||m||' independent wallet preserved');
 end loop;end loop;
 perform pg_temp.ok((select requests=4 and authorized_usd=0.0176 from furgo_ai.acceptance_round),'both services and modes share nonrecycled authorization');
 -- Both independent ceilings reject before any execution or wallet debit.
 foreach s in array array['pet_assistant','nutritionist'] loop
 q:=pg_temp.request(s,'instant');select user_id into u from furgo_ai.requests where id=q;
 update furgo_ai.acceptance_round set requests=0,authorized_usd=0.4999;
 begin perform public.furgo_ai_acceptance_reserve(u,q,4000,'mock');raise exception 'Expected dollar denial';exception when others then if sqlerrm not like '%Acceptance limit%' then raise;end if;end;
 update furgo_ai.acceptance_round set requests=100,authorized_usd=0;
 begin perform public.furgo_ai_acceptance_reserve(u,q,4000,'mock');raise exception 'Expected request denial';exception when others then if sqlerrm not like '%Acceptance limit%' then raise;end if;end;
 perform pg_temp.ok(not exists(select from furgo_ai.executions where request_id=q),s||' independent USD0.50/100 ceilings reject before Energy reservation');
 end loop;
end$$;
rollback;
