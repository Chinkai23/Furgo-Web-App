"""LOCAL ONLY. Focused Migration201 contracts; no hosted/provider connections.
Requires isolated furgo-wp098-production-db/wp098 with the accepted200 fixture.
"""
from pathlib import Path
import subprocess,json,uuid,concurrent.futures,sys
OUT=Path(__file__).resolve().parent
CMD=['docker','exec','-i','furgo-wp098-production-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp098']
D='91000000-0000-4000-8000-000000000002';U='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';PET='7c496927-3618-499d-8bc3-36523a23766d';S='98000001-0000-4000-8000-000000000001';H='e'*64
checks=json.loads((OUT/'results.json').read_text()).get('checks',[]) if '--resume'in sys.argv and (OUT/'results.json').exists()else []
def sql(q,ok=True):
 z=subprocess.run(CMD,input=q,text=True,capture_output=True)
 if ok:assert z.returncode==0,z.stderr[-2000:]
 return z

def test(n,body,actor=D):
 if any(c['test']==n for c in checks):return
 sql(f"begin;set local statement_timeout='15s';select set_config('request.jwt.claim.sub','{actor}',true);\n"+body+'\nrollback;')
 checks.append({'test':n,'status':'PASS'});(OUT/'results.json').write_text(json.dumps({'status':'RUNNING','checks':checks},indent=2));print('PASS',n,flush=True)
def deny(q):return "do $$declare denied boolean:=false;begin begin "+q+" exception when others then denied:=true;end;if not denied then raise exception 'Expected denial';end if;end$$;"
def expect(q):return "do $$begin if ("+q+")is not true then raise exception 'Assertion failed: "+q.replace("'","''")+"';end if;end$$;"
ROUND="(select requests=4 and authorized_usd=.0016 from furgo_ai.acceptance_round)"
HOLD="exists(select from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and state='unknown'and reserved=13.05240908 and usage is null and charged=0 and actual_myr is null)"
TRANS="select furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1');"
START=f"select furgo_ai.start_acceptance_session('{S}',45);"
CLOSE=f"select furgo_ai.close_acceptance_session('{S}');"
# Fixtures below are synthetic setup ONLY, never intended for hosted execution.
setup='''update furgo_ai.energy_wallets set balance=0 where user_id<>'e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';
do $$declare u uuid;begin for i in 1..10 loop
u:=('98000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid;
insert into auth.users(id,email,email_confirmed_at)values(u,'carryover-'||i||'@example.test',now());
insert into furgo_registration.legacy_accounts values(u);
insert into public.user_roles(user_id,role)values(u,'customer')on conflict do nothing;
insert into public.pet_assistant_energy_accounts(user_id,energy_balance)values(u,case when i=1 then 100 else 0 end);
end loop;
for i in 1..5 loop insert into public.pet_assistant_energy_ledger(user_id,entry_type)values('e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8','coin_top_up');end loop;end$$;
'''
# Setup once, fail if rerun against an already transformed database.
if sql('select count(*)from public.pet_assistant_energy_accounts;').stdout.strip()=='1':sql(setup)
test('inert installation preserves lifetime, hold, wallet zero and disabled controls',expect(ROUND)+expect(HOLD)+expect("not exists(select from furgo_ai.energy_transition_audit)and not exists(select from furgo_ai.production_text_permits)and not exists(select from furgo_ai.text_admission_control where production_enabled)and not exists(select from furgo_ai.energy_wallets where balance<>0)"))
test('new audit/control tables private RLS',expect("(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.text_admission_control'::regclass,'furgo_ai.legacy_energy_carryover'::regclass,'furgo_ai.energy_transition_audit'::regclass,'furgo_ai.production_text_permits'::regclass))")+expect("not has_table_privilege('service_role','furgo_ai.legacy_energy_carryover','INSERT,UPDATE,DELETE')and not has_function_privilege('authenticated','furgo_ai.set_text_production(boolean)','EXECUTE')and not has_function_privilege('anon','furgo_ai.allowed(uuid,text)','EXECUTE')"))
test('customer cannot perform transition',deny("perform furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1');"),U)
test('old destructive confirmation rejected',deny("perform furgo_ai.activate_legacy_cutover('RESET LEGACY ENERGY FOR WP09');"))
test('changed total preflight fails atomically',"update public.pet_assistant_energy_accounts set energy_balance=101 where user_id='98000000-0000-4000-8000-000000000001';"+deny("perform furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1');")+expect("not exists(select from furgo_ai.legacy_energy_carryover)and not exists(select from furgo_ai.cutover_state where active)"))
test('active session blocks transition without touching balances',START+deny("perform furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1');")+expect(HOLD))
test('1:1 carryover is audited, once-only, history-preserving, independent of hold',TRANS+TRANS+expect("(select count(*)=2 and sum(amount)=200 from furgo_ai.legacy_energy_carryover)")+expect("(select sum(energy_balance)=200 from public.pet_assistant_energy_accounts)")+expect("(select sum(balance)=200 from furgo_ai.energy_wallets where service_id='pet_assistant')")+expect("not exists(select from furgo_ai.energy_wallets where service_id='nutritionist'and balance<>0)")+expect("(select count(*)=5 from public.pet_assistant_energy_ledger)")+expect(HOLD)+expect(ROUND))
test('legacy Energy writes fenced after transfer',TRANS+deny("update public.pet_assistant_energy_accounts set energy_balance=energy_balance+1;")+expect("(select sum(energy_balance)=200 from public.pet_assistant_energy_accounts)"))
test('Coin-only compatibility ledger remains writable',TRANS+"insert into public.pet_assistant_energy_ledger(user_id,entry_type,coin_delta,energy_delta)values('"+U+"','coin_checkin',1,0);"+expect("(select count(*)=6 from public.pet_assistant_energy_ledger)"))
test('carryover audit immutable',TRANS+deny("update furgo_ai.legacy_energy_carryover set amount=0;")+deny("delete from furgo_ai.energy_transition_audit;"))
test('reusable sessions after cutover preserve legitimate100, pools and hold',TRANS+START+expect("(select balance=556.41943555 from furgo_ai.energy_wallets where user_id='"+U+"'and service_id='pet_assistant')")+CLOSE+CLOSE+expect("(select balance=100 from furgo_ai.energy_wallets where user_id='"+U+"'and service_id='pet_assistant')")+expect("(furgo_ai.acceptance_funding_state('pet_assistant')->>'recovered_pool')::numeric=456.41943555")+expect(HOLD)+expect(ROUND))
test('funded Nutritionist generation and both modes ready before cutover; exchange remains closed',START+f"select set_config('request.jwt.claim.sub','{U}',true);"+expect("(public.furgo_ai_customer_status('nutritionist')->>'can_generate')::boolean")+expect("(select bool_and((x->>'available')::boolean)from jsonb_array_elements(public.furgo_ai_customer_status('nutritionist')->'modes')x)")+expect("not(public.furgo_ai_customer_status('nutritionist')->>'can_exchange')::boolean"))
test('Pet uncertain wallet cannot generate but does not block Nutritionist',START+f"select set_config('request.jwt.claim.sub','{U}',true);"+expect("not(public.furgo_ai_customer_status('pet_assistant')->>'can_generate')::boolean and(public.furgo_ai_customer_status('nutritionist')->>'can_generate')::boolean")+expect(HOLD))
test('customer cannot enable production',deny("perform furgo_ai.set_text_production(true);"),U)
test('active private session denies production switch',START+deny("perform furgo_ai.set_text_production(true);"))
test('closed requests cannot be promoted to production',deny("update furgo_ai.requests set admission_channel='production';"))
# No network transport: these synthetic certificates/profile grants only qualify local SQL branches.
CERT="""insert into furgo_ai.acceptance_certificates values('gpt-6-luna','real','LOCAL SYNTHETIC FIXTURE ONLY: no provider qualification',now()+interval '1 hour',4000,800,.1,.01,.5,.0008),('gpt-6.1-terra','real','LOCAL SYNTHETIC FIXTURE ONLY: no provider qualification',now()+interval '1 hour',4000,800,1,.05,5,.008)on conflict(model)do update set provenance=excluded.provenance,evidence=excluded.evidence,valid_until=excluded.valid_until,input_usd=excluded.input_usd,cached_usd=excluded.cached_usd,output_usd=excluded.output_usd,maximum_usd=excluded.maximum_usd;"""
# Production happy path uses a distinct enrolled fixture customer, not the protected account.
PU='98000000-0000-4000-8000-000000000001'
sql("insert into public.pet_profiles(id,user_id,name)values('98000001-0000-4000-8000-000000000099','"+PU+"','Production synthetic pet')on conflict do nothing;insert into furgo_ai.energy_wallets(user_id,service_id)select '"+PU+"',service_id from furgo_ai.services on conflict do nothing;")
PP="(select id from public.pet_profiles where user_id='"+PU+"'order by id limit 1)"
PROD=CERT+f"select public.furgo_ai_set_rollout(service_id,active_version,'all')from furgo_ai.services;select furgo_ai.set_text_production(true);select set_config('request.jwt.claim.sub','{PU}',true);"
# Owner-approved public consent test data already v1 from accepted local fixture, customer grants may need latest v1.
PROD+=f"select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true);update furgo_ai.energy_wallets set balance=1000 where user_id='{PU}';"
def flow(service,mode,extra='',usage='completed'):
 return f"""do $$declare q uuid;g jsonb;b numeric;begin
select balance into b from furgo_ai.energy_wallets where user_id='{PU}'and service_id='{service}';
q:=(public.furgo_ai_begin_context_request('{PU}','{service}',{PP},gen_random_uuid(),'{mode}',repeat('f',64))->>'id')::uuid;
if not exists(select from furgo_ai.requests where id=q and admission_channel='production')then raise exception 'Wrong route';end if;
g:=public.furgo_ai_text_count_claim('{PU}',q,'{mode}','{H}','real');if(g->>'dispatch')::boolean is not true then raise exception 'Count denied';end if;
if(public.furgo_ai_text_count_claim('{PU}',q,'{mode}','{H}','real')->>'dispatch')::boolean then raise exception 'Duplicate count';end if;
perform public.furgo_ai_text_count_record('{PU}',q,'{H}',137,'counted');
g:=public.furgo_ai_acceptance_reserve_counted('{PU}',q,'{H}');if(g->>'dispatch')::boolean is not true then raise exception 'Reserve denied';end if;
if public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}')is not true or public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}')is not false then raise exception 'Claim duplication';end if;
{extra}
perform public.furgo_ai_capture_response(q,'Synthetic local test response','{{"input":137,"cached":0,"output":60}}','{usage}');
perform public.furgo_ai_settle_execution(q);perform public.furgo_ai_settle_execution(q);
if not exists(select from furgo_ai.execution_entries j join furgo_ai.executions e using(request_id)where j.request_id=q and j.charged+j.released=j.reserved and e.state='settled'and(e.snapshot->>'multiplier')::numeric=case when '{service}'='pet_assistant'then 1.25 else 1.5 end)then raise exception 'Settlement mismatch';end if;
if not exists(select from furgo_ai.production_text_permits where request_id=q and claimed and actual_usd=(137*case when '{mode}'='instant'then .1 else 1 end+60*case when '{mode}'='instant'then .5 else 5 end)/1000000)then raise exception 'Cost mismatch';end if;
if not exists(select from furgo_ai.energy_wallets w join furgo_ai.executions e on e.request_id=q where w.user_id='{PU}'and w.service_id='{service}'and w.balance=b-e.charged)then raise exception 'Wallet mismatch';end if;
end$$;"""
for service in ['pet_assistant','nutritionist']:
 for mode in ['instant','think']:
  test(service+' '+mode+' counted production text/locked cost/settlement/refund; no acceptance consumption',PROD+flow(service,mode)+expect(ROUND)+expect(HOLD))
test('failed production delivery refunds Energy without erasing provider cost',PROD+flow('nutritionist','instant',usage='failed')+expect(ROUND))
test('Emergency Stop invalidates production disclosure',PROD+flow('nutritionist','instant',extra="perform public.furgo_ai_stop_request(q,'nutritionist',(select conversation_id from furgo_ai.requests where id=q),(select selected_pet_id from furgo_ai.requests where id=q));if public.furgo_ai_worker_active(q)then raise exception 'Stop not applied';end if;",usage='failed'))
# Targeted acceptance regression: same lifetime counter and qualified payload path, both modes.
ACCEPT=START+"update furgo_ai.acceptance_round set enabled=true;"+CERT.replace("'real'","'mock'")+f"select set_config('request.jwt.claim.sub','{U}',true);"
for mode in ['instant','think']:
 test('Nutritionist '+mode+' acceptance still consumes count+generation independently',ACCEPT+f"""do $$declare q uuid;begin q:=(public.furgo_ai_begin_context_request('{U}','nutritionist','{PET}',gen_random_uuid(),'{mode}',repeat('f',64))->>'id')::uuid;perform public.furgo_ai_text_count_claim('{U}',q,'{mode}','{H}','mock');perform public.furgo_ai_text_count_record('{U}',q,'{H}',137,'counted');perform public.furgo_ai_acceptance_reserve_counted('{U}',q,'{H}');if public.furgo_ai_acceptance_claim_counted('{U}',q,'{H}')is not true then raise exception 'Claim rejected';end if;end$$;"""+expect("(select requests=6 and authorized_usd="+('.0024'if mode=='instant'else'.0096')+" from furgo_ai.acceptance_round)")+expect(HOLD))
# Further changed-boundary cases only; accepted earlier checks are reused.
test('production remains independent when lifetime acceptance allowance is exhausted',PROD+"update furgo_ai.acceptance_round set requests=100,authorized_usd=.50;"+flow('nutritionist','instant')+expect("(select requests=100 and authorized_usd=.50 from furgo_ai.acceptance_round)"))
test('production disabled on installation and owner switch cannot grant unpublished consent',"update furgo_ai.consent_required set version=null;"+deny("perform furgo_ai.set_text_production(true);"))
test('real certificate absent fails before free production counting or Energy debit',PROD+"delete from furgo_ai.acceptance_certificates;"+f"""do $$declare q uuid;begin q:=(public.furgo_ai_begin_context_request('{PU}','nutritionist',{PP},gen_random_uuid(),'instant',repeat('f',64))->>'id')::uuid;
begin perform public.furgo_ai_text_count_claim('{PU}',q,'instant','{H}','real');raise exception 'UNEXPECTED_SUCCESS';exception when others then if sqlerrm='UNEXPECTED_SUCCESS'then raise;end if;end;
if exists(select from furgo_ai.text_count_attempts where request_id=q)or exists(select from furgo_ai.executions where request_id=q)then raise exception 'Unauthorized debit/count';end if;end$$;""")
test('new sessions after transition use same bounded Nutritionist execution path',TRANS+ACCEPT+f"""do $$declare q uuid;begin q:=(public.furgo_ai_begin_context_request('{U}','nutritionist','{PET}',gen_random_uuid(),'instant',repeat('f',64))->>'id')::uuid;perform public.furgo_ai_text_count_claim('{U}',q,'instant','{H}','mock');perform public.furgo_ai_text_count_record('{U}',q,'{H}',137,'counted');perform public.furgo_ai_acceptance_reserve_counted('{U}',q,'{H}');if public.furgo_ai_acceptance_claim_counted('{U}',q,'{H}')is not true then raise exception 'Claim rejected';end if;perform public.furgo_ai_mark_unknown(q);end$$;select set_config('request.jwt.claim.sub','{D}',true);"""+CLOSE+expect("(select balance=100 from furgo_ai.energy_wallets where user_id='"+U+"'and service_id='pet_assistant')")+expect(HOLD))
# Rejected/uncertain counts never obtain generation admission, and cannot be retried.
for state in ['unknown','rejected']:
 test('production '+state+' counting is durable, uncharged and non-retryable',PROD+f"""do $$declare q uuid;g jsonb;begin q:=(public.furgo_ai_begin_context_request('{PU}','nutritionist',{PP},gen_random_uuid(),'instant',repeat('f',64))->>'id')::uuid;perform public.furgo_ai_text_count_claim('{PU}',q,'instant','{H}','real');perform public.furgo_ai_text_count_record('{PU}',q,'{H}',null,'{state}');
if(public.furgo_ai_text_count_claim('{PU}',q,'instant','{H}','real')->>'dispatch')::boolean then raise exception 'Duplicate dispatch';end if;
begin perform public.furgo_ai_acceptance_reserve_counted('{PU}',q,'{H}');raise exception 'UNEXPECTED_SUCCESS';exception when others then if sqlerrm='UNEXPECTED_SUCCESS'then raise;end if;end;
if exists(select from furgo_ai.executions where request_id=q)then raise exception 'Count charged customer';end if;end$$;"""+expect(ROUND))
for variant in ['identity','input','cache','stop','uncertain']:
 tail={
 'identity':f"begin perform public.furgo_ai_acceptance_reserve_counted('{PU}',q,repeat('d',64));raise exception 'UNEXPECTED_SUCCESS';exception when others then if sqlerrm='UNEXPECTED_SUCCESS'then raise;end if;end;if exists(select from furgo_ai.executions where request_id=q)then raise exception 'Wrong payload reserved';end if;",
 'input':f"perform public.furgo_ai_acceptance_reserve_counted('{PU}',q,'{H}');perform public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}');begin perform public.furgo_ai_capture_usage(q,'{{\"input\":138,\"cached\":0,\"output\":60}}','completed');raise exception 'UNEXPECTED_SUCCESS';exception when others then if sqlerrm='UNEXPECTED_SUCCESS'then raise;end if;end;",
 'cache':f"perform public.furgo_ai_acceptance_reserve_counted('{PU}',q,'{H}');perform public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}');begin perform public.furgo_ai_capture_usage(q,'{{\"input\":137,\"cached\":1,\"output\":60}}','completed');raise exception 'UNEXPECTED_SUCCESS';exception when others then if sqlerrm='UNEXPECTED_SUCCESS'then raise;end if;end;",
 'stop':f"perform public.furgo_ai_stop_request(q,'nutritionist',(select conversation_id from furgo_ai.requests where id=q),(select selected_pet_id from furgo_ai.requests where id=q));if public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}')then raise exception 'Stop bypass';end if;",
 'uncertain':f"perform public.furgo_ai_acceptance_reserve_counted('{PU}',q,'{H}');perform public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}');perform public.furgo_ai_mark_unknown(q);if public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}')or not exists(select from furgo_ai.executions where request_id=q and state='unknown'and reserved>0 and charged=0 and usage is null)then raise exception 'Uncertain protection failed';end if;"
 }[variant]
 test('production '+variant+' boundary fails closed',PROD+f"""do $$declare q uuid;begin q:=(public.furgo_ai_begin_context_request('{PU}','nutritionist',{PP},gen_random_uuid(),'instant',repeat('f',64))->>'id')::uuid;perform public.furgo_ai_text_count_claim('{PU}',q,'instant','{H}','real');perform public.furgo_ai_text_count_record('{PU}',q,'{H}',137,'counted');{tail}end$$;"""+expect(ROUND)+expect(HOLD))

test('normal rewards/exchange after preserving transition are idempotent and cannot be swept as synthetic',TRANS+START+f"select set_config('request.jwt.claim.sub','{U}',true);"+f"""do $$declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();x jsonb;op uuid;begin
perform public.furgo_ai_claim('pet_assistant',a);perform public.furgo_ai_claim('pet_assistant',a);
perform public.furgo_ai_claim('nutritionist',b);perform public.furgo_ai_claim('nutritionist',b);
x:=public.furgo_ai_prepare_exchange('nutritionist',1);op:=(x->>'operation')::uuid;
x:=public.furgo_ai_submit_exchange('nutritionist',op);if x->>'state'<>'settled'then raise exception 'Exchange not settled';end if;
perform public.furgo_ai_submit_exchange('nutritionist',op);perform public.furgo_ai_ack_exchange('nutritionist',op);
if(select balance from public.furgo_coin_wallets where user_id='{U}')<>0 then raise exception 'Wrong Coin debit';end if;
if(select count(*)from furgo_ai.financial_ledger where user_id='{U}')<>3 then raise exception 'Duplicate rewards/exchange';end if;
end$$;select set_config('request.jwt.claim.sub','{D}',true);"""+CLOSE+expect("(select balance=200 from furgo_ai.energy_wallets where user_id='"+U+"'and service_id='pet_assistant')")+expect("(select balance=200 from furgo_ai.energy_wallets where user_id='"+U+"'and service_id='nutritionist')")+expect(HOLD)+expect(ROUND))

test('missing production terminal usage retains reservation and cannot settle',PROD+f"""do $$declare q uuid;begin q:=(public.furgo_ai_begin_context_request('{PU}','nutritionist',{PP},gen_random_uuid(),'instant',repeat('f',64))->>'id')::uuid;perform public.furgo_ai_text_count_claim('{PU}',q,'instant','{H}','real');perform public.furgo_ai_text_count_record('{PU}',q,'{H}',137,'counted');perform public.furgo_ai_acceptance_reserve_counted('{PU}',q,'{H}');perform public.furgo_ai_acceptance_claim_counted('{PU}',q,'{H}');begin perform public.furgo_ai_capture_usage(q,null,'completed');raise exception 'UNEXPECTED_SUCCESS';exception when others then if sqlerrm='UNEXPECTED_SUCCESS'then raise;end if;end;perform public.furgo_ai_mark_unknown(q);if not exists(select from furgo_ai.executions where request_id=q and state='unknown'and reserved>0 and usage is null and charged=0)then raise exception 'Unknown hold lost';end if;end$$;"""+expect(HOLD)+expect(ROUND))

test('fresh inventory mismatch fails before transfer',deny("perform furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1',12,5);"))
test('new Coin-only ledger rows need fresh owner-approved counts, not another migration',f"insert into public.pet_assistant_energy_ledger(user_id,entry_type)values('{U}','coin_top_up');"+deny("perform furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1');")+"select furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1',11,6);"+expect("(select sum(amount)=200 from furgo_ai.legacy_energy_carryover)")+expect(HOLD)+expect(ROUND))
test('customer cannot supply fresh preflight counts to bypass Director',deny("perform furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1',11,5);"),U)

test('transition after legitimate acceptance progress preserves new counters and depleted synthetic pools without another migration',ACCEPT+f"""do $$declare q uuid;begin q:=(public.furgo_ai_begin_context_request('{U}','nutritionist','{PET}',gen_random_uuid(),'instant',repeat('f',64))->>'id')::uuid;perform public.furgo_ai_text_count_claim('{U}',q,'instant','{H}','mock');perform public.furgo_ai_text_count_record('{U}',q,'{H}',137,'counted');perform public.furgo_ai_acceptance_reserve_counted('{U}',q,'{H}');perform public.furgo_ai_acceptance_claim_counted('{U}',q,'{H}');perform public.furgo_ai_capture_response(q,'Local fixture only','{{"input":137,"cached":0,"output":60}}','completed');perform public.furgo_ai_settle_execution(q);end$$;select set_config('request.jwt.claim.sub','{D}',true);"""+CLOSE+TRANS+expect("(select requests=6 and authorized_usd=.0024 from furgo_ai.acceptance_round)")+expect("(furgo_ai.acceptance_funding_state('nutritionist')->>'recovered_pool')::numeric<563.36621355")+expect("(select sum(amount)=200 from furgo_ai.legacy_energy_carryover)")+expect(HOLD))

test('ordinary production customer rewards and exchange work after carryover with independent wallets',TRANS+PROD+f"insert into public.furgo_coin_wallets(user_id,balance)values('{PU}',1)on conflict(user_id)do update set balance=1;"+f"""do $$declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();x jsonb;op uuid;begin
if(public.furgo_ai_customer_status('nutritionist')->>'can_exchange')::boolean is not true then raise exception 'Normal financial access unavailable';end if;
perform public.furgo_ai_claim('pet_assistant',a);perform public.furgo_ai_claim('pet_assistant',a);perform public.furgo_ai_claim('nutritionist',b);
x:=public.furgo_ai_prepare_exchange('nutritionist',1);op:=(x->>'operation')::uuid;x:=public.furgo_ai_submit_exchange('nutritionist',op);perform public.furgo_ai_submit_exchange('nutritionist',op);
if x->>'state'<>'settled'or(select balance from public.furgo_coin_wallets where user_id='{PU}')<>0 or(select balance from furgo_ai.energy_wallets where user_id='{PU}'and service_id='nutritionist')<>1200 or(select balance from furgo_ai.energy_wallets where user_id='{PU}'and service_id='pet_assistant')<>1100 then raise exception 'Normal wallet reconciliation mismatch';end if;end$$;"""+expect(ROUND)+expect(HOLD))

test('carryover appears exactly once in existing Energy statements and credit totals',TRANS+f"""do $$declare j jsonb;begin
j:=public.furgo_ai_statement('energy',furgo_ai.local_day(now()),furgo_ai.local_day(now()),'pet_assistant',null,'legacy_carryover');
if(j->>'total')::integer<>2 or(j->'summary'->>'energy_credits')::numeric<>200 or(j->'summary'->>'net_movement')::numeric<>200 then raise exception 'Carryover statement missing/duplicated';end if;
if exists(select from jsonb_array_elements(j->'rows')x where(x->>'energy')::numeric<>100 or x->>'category'<>'legacy_carryover')then raise exception 'Carryover amount wrong';end if;end$$;"""+expect(HOLD)+expect(ROUND))
test('customer cannot access Director carryover statements',TRANS+f"select set_config('request.jwt.claim.sub','{U}',true);"+deny("perform public.furgo_ai_statement('energy',furgo_ai.local_day(now()),furgo_ai.local_day(now()));"))

# Save incremental result even if later cases reveal a correction needed.
(OUT/'results.json').write_text(json.dumps({'status':'PASS','focusedChecks':len(checks),'checks':checks,'providerCalls':0,'hostedOperations':0,'protectedHistoricalHold':'13.05240908','originalLifetime':'4/.0016','allTestTransactionsRolledBack':True},indent=2)+'\n')
print('Focused checks',len(checks))
