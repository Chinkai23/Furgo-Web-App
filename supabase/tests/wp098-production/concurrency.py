"""LOCAL ONLY: race changed transition/count/reserve/claim paths on disposable DB clones."""
from pathlib import Path
import subprocess,json,concurrent.futures,uuid
OUT=Path(__file__).resolve().parent;N='furgo-wp098-production-db';D='91000000-0000-4000-8000-000000000002';U='98000000-0000-4000-8000-000000000001';PET='98000001-0000-4000-8000-000000000099';H='c'*64
checks=[]
RUN=uuid.uuid4().hex[:8];TRANS_DB='wp098_transition_race_'+RUN;PROD_DB='wp098_production_race_'+RUN
def sql(db,q):
 z=subprocess.run(['docker','exec','-i',N,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d',db],input=q,text=True,capture_output=True);assert z.returncode==0,z.stderr[-1300:];return z.stdout.strip().splitlines()[-1]if z.stdout.strip()else ''
def check(n,x):assert x,n;checks.append({'test':n,'status':'PASS'});print('PASS',n,flush=True)
sql('postgres',f'create database {TRANS_DB} template wp098;create database {PROD_DB} template wp098;')
q=f"select set_config('request.jwt.claim.sub','{D}',false);select furgo_ai.activate_legacy_cutover('PRESERVE 200 LEGACY ENERGY AT 1:1');"
with concurrent.futures.ThreadPoolExecutor(max_workers=8)as p:z=list(p.map(lambda _:json.loads(sql(TRANS_DB,q)),range(8)))
check('eight racing transitions transfer exactly once',sum(not x['already_active']for x in z)==1 and sql(TRANS_DB,'select count(*)=2 and sum(amount)=200 from furgo_ai.legacy_energy_carryover;')=='t')
DB=PROD_DB
sql(DB,f"""select set_config('request.jwt.claim.sub','{D}',false);
insert into furgo_ai.acceptance_certificates values('gpt-6-luna','real','LOCAL SYNTHETIC ONLY',now()+interval '1 hour',4000,800,.1,.01,.5,.0008)on conflict(model)do update set provenance='real',valid_until=excluded.valid_until,evidence=excluded.evidence;
select public.furgo_ai_set_rollout(service_id,active_version,'all')from furgo_ai.services;
select furgo_ai.set_text_production(true);select set_config('request.jwt.claim.sub','{U}',false);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);update furgo_ai.energy_wallets set balance=1000 where user_id='{U}';""")
r=json.loads(sql(DB,f"select set_config('request.jwt.claim.sub','{U}',false);select public.furgo_ai_begin_context_request('{U}','nutritionist','{PET}','{uuid.uuid4()}','instant',repeat('f',64));"))['id']
def race(query):
 with concurrent.futures.ThreadPoolExecutor(max_workers=8)as p:return list(p.map(lambda _:sql(DB,query),range(8)))
a=race(f"select public.furgo_ai_text_count_claim('{U}','{r}','instant','{H}','real');")
check('eight count claim races dispatch once',sum(json.loads(x)['dispatch']for x in a)==1)
sql(DB,f"select public.furgo_ai_text_count_record('{U}','{r}','{H}',137,'counted');")
a=race(f"select public.furgo_ai_acceptance_reserve_counted('{U}','{r}','{H}');")
check('eight reserve races debit Energy once',sum(json.loads(x)['dispatch']for x in a)==1 and sql(DB,f"select balance+reserved=1000 from furgo_ai.energy_wallets w join furgo_ai.executions e on(e.user_id,e.service_id)=(w.user_id,w.service_id)where request_id='{r}';")=='t')
a=race(f"select public.furgo_ai_acceptance_claim_counted('{U}','{r}','{H}');")
check('eight final generation claim races dispatch once',a.count('t')==1)
check('races preserve historical lifetime/uncertain hold',sql(DB,"select(select requests=4 and authorized_usd=.0016 from furgo_ai.acceptance_round)and exists(select from furgo_ai.executions where request_id='efa082d6-6597-48cb-bf0a-808c705fa251'and state='unknown'and reserved=13.05240908 and usage is null);")=='t')
(OUT/'concurrency-results.json').write_text(json.dumps({'status':'PASS','checks':checks,'focusedChecks':len(checks),'workersPerRace':8,'providerCalls':0,'hostedOperations':0,'isolatedDatabaseClonesRetained':True},indent=2)+'\n')
