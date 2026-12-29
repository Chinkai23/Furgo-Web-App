\set ON_ERROR_STOP on
begin;
do $$begin if current_database()<>'wp097r2' then raise exception 'Isolated synthetic database only';end if;end$$;
create function pg_temp.ok(b boolean,l text)returns void language plpgsql as $$begin if b is not true then raise exception 'FAIL:%',l;end if;raise notice 'PASS %',l;end$$;
do $$declare q uuid;u uuid;s text;b numeric;held numeric;n integer;counter integer;exposure numeric;begin
 select request_id,user_id,service_id,reserved into strict q,u,s,held from furgo_ai.executions where state='unknown'and service_id='nutritionist' order by created_at desc limit 1;
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id=s;
 select requests,authorized_usd into counter,exposure from furgo_ai.acceptance_round;
 -- Explicit local external-usage fixture;not a fabricated production record.
 perform public.furgo_ai_capture_response(q,'','{"input":137,"cached":0,"output":20}','failed');
 perform public.furgo_ai_settle_execution(q);
 perform pg_temp.ok((select state='settled'and outcome='failed'and charged=0 from furgo_ai.executions where request_id=q),'failed delivery records provider usage with zero customer charge');
 perform pg_temp.ok((select state='failed'from furgo_ai.requests where id=q),'undelivered request is failed,never completed');
 perform pg_temp.ok(not exists(select from furgo_ai.messages where request_id=q and role='assistant'),'no invented response/delivery message');
 perform pg_temp.ok((select balance=b+held from furgo_ai.energy_wallets where user_id=u and service_id=s),'existing supported settlement returns reservation');
 perform pg_temp.ok((select count(*)=1 and sum(released)=held and sum(charged)=0 from furgo_ai.execution_entries where request_id=q),'audited financial entry reconciles full release');
 perform pg_temp.ok((select actual_usd=.000237 from furgo_ai.acceptance_permits where request_id=q),'provider cost recorded separately from failed customer charge');
 perform public.furgo_ai_capture_response(q,'','{"input":137,"cached":0,"output":20}','failed');perform public.furgo_ai_settle_execution(q);
 perform pg_temp.ok((select count(*)=1 from furgo_ai.execution_entries where request_id=q)and(select balance=b+held from furgo_ai.energy_wallets where user_id=u and service_id=s),'reconciliation idempotent,no duplicate refund');
 perform pg_temp.ok((select requests=counter and authorized_usd=exposure from furgo_ai.acceptance_round),'attempts/exposure never reset or recycled');
end$$;
rollback;
