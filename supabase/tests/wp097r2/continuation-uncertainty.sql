\set ON_ERROR_STOP on
begin;
do $$begin if current_database()<>'wp097r2_guard'then raise exception 'LOCAL ONLY';end if;end$$;
create function pg_temp.ok(b boolean,l text)returns void language plpgsql as $$begin if b is not true then raise exception 'FAIL:%',l;end if;raise notice 'PASS %',l;end$$;
create function pg_temp.denied(q text,e text)returns void language plpgsql as $$begin begin execute q;exception when others then if sqlerrm not like '%'||e||'%'then raise;end if;raise notice 'PASS denied:%',e;return;end;raise exception 'Expected denial:%',e;end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select pg_temp.denied('select furgo_ai.setup_wp097r2_continuation()','Original financial recovery required');
select pg_temp.ok(not exists(select from furgo_ai.acceptance_continuation)and not exists(select from furgo_ai.continuation_energy_events),'unresolved original prevents all continuation/funding');
do $$declare q uuid;begin select request_id into strict q from furgo_ai.executions where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'and state='unknown';perform public.furgo_ai_capture_response(q,'','{"input":362,"cached":0,"output":60}','failed');perform public.furgo_ai_settle_execution(q);end$$;
select furgo_ai.close_wp097_test();select furgo_ai.setup_wp097r2_continuation();
select set_config('request.jwt.claim.sub','e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',true);
insert into furgo_ai.acceptance_certificates values('gpt-6.1-terra','mock','LOCAL uncertain continuation',now()+interval '1 day',4000,800,1,.05,5,.008);
update furgo_ai.acceptance_round set enabled=true;
do $$declare q uuid;u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';h text:=repeat('c',64);b numeric;held numeric;result jsonb;begin
 q:=(public.furgo_ai_begin_context_request(u,'pet_assistant','7c496927-3618-499d-8bc3-36523a23766d',gen_random_uuid(),'think',repeat('d',64))->>'id')::uuid;
 perform public.furgo_ai_text_count_claim(u,q,'think',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,137,'counted');perform public.furgo_ai_acceptance_reserve_counted(u,q,h);perform public.furgo_ai_acceptance_claim_counted(u,q,h);perform public.furgo_ai_mark_unknown(q);
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant';select e.reserved into held from furgo_ai.executions e where e.request_id=q;
 perform set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);result:=furgo_ai.close_wp097r2_continuation();
 perform pg_temp.ok((result->>'pending_financial_reconciliation')::boolean,'continuation unknown reports pending financial recovery');
 perform pg_temp.ok((select balance=b from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant')and(select e.reserved=held and state='unknown'from furgo_ai.executions e where e.request_id=q),'unknown continuation balance/hold preserved');
 perform pg_temp.ok(not exists(select from furgo_ai.continuation_energy_events where service_id='pet_assistant'and kind='unused_recovery'),'no invented uncertain refund or recovery');
 perform pg_temp.ok((select count(*)=1 and sum(amount)=563.36621355 from furgo_ai.continuation_energy_events where kind='unused_recovery'),'independent resolved wallet recovered safely');
 perform pg_temp.ok((select requests=4 and authorized_usd=.0088 and not enabled from furgo_ai.acceptance_round),'original plus new attempts/exposure retained');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_claim_counted(%L,%L,%L)',u,q,h),'Single-account acceptance scope denied');
 perform pg_temp.ok((select closed and not enabled from furgo_ai.acceptance_test_scope)and(select closed and not enabled from furgo_ai.acceptance_continuation),'both closures retained');
end$$;
rollback;
