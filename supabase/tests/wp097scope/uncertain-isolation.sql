\set ON_ERROR_STOP on
begin;
do $$begin if current_database() not in('wp097scope','wp097scope_final')then raise exception 'ISOLATED LOCAL DATABASE ONLY';end if;end$$;
create function pg_temp.ok(b boolean,l text)returns void language plpgsql as $$begin if b is not true then raise exception 'WP097 FAIL:%',l;end if;raise notice 'PASS %',l;end$$;
create function pg_temp.denied(q text,e text)returns void language plpgsql as $$begin begin execute q;exception when others then if sqlerrm not like '%'||e||'%'then raise;end if;raise notice 'PASS denied:%',e;return;end;raise exception 'Expected denial:%',e;end$$;
select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
select furgo_ai.setup_wp097_test();
-- A second normally enrolled local synthetic user keeps its public consent contract,
-- but is denied generation for this single-account acceptance window.
select wp094r_qa.enroll('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
select pg_temp.ok((public.furgo_ai_consent_status('pet_assistant')->>'version')='v1','other enrolled customer sees only original public policy');
select pg_temp.denied($q$select public.furgo_ai_set_consent('pet_assistant','wp097-synthetic-v1',true,true)$q$,'Explicit current consent required');
select pg_temp.ok(not furgo_ai.allowed('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','pet_assistant'),'other enrolled customer denied');
select set_config('request.jwt.claim.sub','e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8',true);
select public.furgo_ai_set_consent('pet_assistant','wp097-synthetic-v1',true,true);
select pg_temp.denied($q$select public.furgo_ai_begin_context_request('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','pet_assistant','7c496927-3618-499d-8bc3-36523a23766d',gen_random_uuid(),'instant',repeat('b',64))$q$,'Consent and rollout required');
insert into furgo_ai.acceptance_certificates values('gpt-6-luna','mock','WP097 unknown local only',now()+interval '1 day',4000,800,0.1,0.01,0.5,0.0008);
update furgo_ai.acceptance_round set enabled=true;
do $$declare u uuid:='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';q uuid;h text:=repeat('c',64);g jsonb;b numeric;v_reserved numeric;before_count integer;begin
 q:=(public.furgo_ai_begin_context_request(u,'pet_assistant','7c496927-3618-499d-8bc3-36523a23766d',gen_random_uuid(),'instant',repeat('b',64))->>'id')::uuid;
 perform public.furgo_ai_text_count_claim(u,q,'instant',h,'mock');perform public.furgo_ai_text_count_record(u,q,h,137,'counted');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,repeat('a',64)),'Qualified count unavailable');
 g:=public.furgo_ai_acceptance_reserve_counted(u,q,h);perform public.furgo_ai_acceptance_claim_counted(u,q,h);perform public.furgo_ai_mark_unknown(q);
 select balance into b from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant';
 select e.reserved into v_reserved from furgo_ai.executions e where request_id=q;
 perform set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);
 g:=furgo_ai.close_wp097_test();
 perform pg_temp.ok((g->>'pending_financial_reconciliation')::boolean,'unknown execution cleanup reports pending');
 perform pg_temp.ok((select balance=b from furgo_ai.energy_wallets where user_id=u and service_id='pet_assistant'),'unknown wallet funds isolated without alteration');
 perform pg_temp.ok((select e.reserved=v_reserved and e.state='unknown'from furgo_ai.executions e where request_id=q),'unknown reservation and state retained');
 perform pg_temp.ok(not exists(select from furgo_ai.acceptance_test_energy_events where service_id='pet_assistant'and kind='unused_recovery'),'no false uncertain recovery event');
 perform pg_temp.ok((select count(*)=1 and sum(amount)=563.36621355 from furgo_ai.acceptance_test_energy_events where kind='unused_recovery'),'independent resolved wallet safely recovered');
 perform pg_temp.ok((select requests=2 and authorized_usd=.0008 and not enabled from furgo_ai.acceptance_round),'unknown exposure and both attempts retained');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_reserve_counted(%L,%L,%L)',u,q,h),'Single-account acceptance scope denied');
 perform pg_temp.denied(format('select public.furgo_ai_text_count_claim(%L,%L,%L,%L,%L)',u,q,'instant',h,'mock'),'Single-account acceptance scope denied');
 perform pg_temp.denied(format('select public.furgo_ai_acceptance_claim_counted(%L,%L,%L)',u,q,h),'Single-account acceptance scope denied');
end$$;
rollback;
