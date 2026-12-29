from pathlib import Path
import subprocess,concurrent.futures,json,time
p=Path(__file__).resolve().parent
cmd=['docker','exec','-i','furgo-wp097-scope-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp097scope']
def sql(s):
 v=subprocess.run(cmd,input=s,text=True,capture_output=True);assert v.returncode==0,v.stderr[-1200:];return v.stdout.strip()
s="begin;select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);select furgo_ai.setup_wp097_test();commit;"
t=time.monotonic()
with concurrent.futures.ThreadPoolExecutor(max_workers=8)as pool:list(pool.map(lambda _:sql(s),range(8)))
a=json.loads(sql("select json_build_object('credits',(select count(*)from furgo_ai.acceptance_test_energy_events where kind='synthetic_allocation'),'allocated',(select sum(amount)from furgo_ai.acceptance_test_energy_events where kind='synthetic_allocation'),'wallets',(select jsonb_object_agg(service_id,balance)from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),'consentEvents',(select count(*)from furgo_ai.consent_events where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),'round',(select to_jsonb(a)from furgo_ai.acceptance_round a));"))
assert a['credits']==2 and str(a['allocated'])=='1032.83805818' and a['consentEvents']==0 and a['round']['requests']==0
s="begin;select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);select furgo_ai.close_wp097_test();commit;"
with concurrent.futures.ThreadPoolExecutor(max_workers=8)as pool:list(pool.map(lambda _:sql(s),range(8)))
b=json.loads(sql("select json_build_object('recoveries',(select count(*)from furgo_ai.acceptance_test_energy_events where kind='unused_recovery'),'recovered',(select sum(amount)from furgo_ai.acceptance_test_energy_events where kind='unused_recovery'),'zeroWallets',(select bool_and(balance=0)from furgo_ai.energy_wallets where user_id='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8'),'closed',(select closed and not enabled from furgo_ai.acceptance_test_scope));"))
assert b['recoveries']==2 and str(b['recovered'])=='1032.83805818' and b['zeroWallets']and b['closed']
out={'status':'PASS','setupWorkers':8,'cleanupWorkers':8,'afterSetup':a,'afterCleanup':b,'elapsedSeconds':round(time.monotonic()-t,2),'realCalls':0}
(p/'concurrency-results.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps(out))
