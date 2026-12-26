import subprocess,json,concurrent.futures,pathlib,time
D=pathlib.Path(__file__).parent; start=time.monotonic()
def sql(q,check=True):
 r=subprocess.run(['docker','exec','-i','furgo-wp092-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp092'],input=q,text=True,capture_output=True)
 if check and r.returncode:raise RuntimeError(r.stderr)
 return r
r=sql((D/'focused.sql').read_text());(D/'focused-results.txt').write_text(r.stdout+r.stderr)
requests=[sql("select wp092_qa.request('%s');"%('nutritionist' if i%2 else 'pet_assistant')).stdout.strip() for i in range(110)]
def reserve(q):return sql("select public.furgo_ai_acceptance_reserve((select user_id from furgo_ai.requests where id='%s'),'%s',1000,'mock');"%(q,q),False)
with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:results=list(pool.map(reserve,requests))
assert sum(r.returncode==0 for r in results)==100
state=json.loads(sql("select row_to_json(a) from furgo_ai.acceptance_round a;").stdout);assert state['requests']==100 and state['authorized_usd']==0.5
assert all('Acceptance limit' in r.stderr for r in results if r.returncode)
q=requests[next(i for i,r in enumerate(results) if not r.returncode)]
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:claims=list(pool.map(lambda _:sql("select public.furgo_ai_acceptance_claim('%s');"%q).stdout.strip(),range(8)))
assert claims.count('t')==1
# Crash/unknown permits remain reserved; no usage settlement is fabricated.
assert sql("select count(*) from furgo_ai.acceptance_permits where actual_usd is null;").stdout.strip()=='100'
# Independent cost boundary: a different rollback-only round state; no persistent reset.
r=sql("begin; update furgo_ai.acceptance_round set requests=0,authorized_usd=0.499; select public.furgo_ai_acceptance_reserve((select user_id from furgo_ai.requests where id='%s'),'%s',1000,'mock'); rollback;"%(requests[-1],requests[-1]),False)
assert r.returncode and 'Acceptance limit' in r.stderr
r=sql("begin; update furgo_ai.acceptance_round set requests=100,authorized_usd=0; select public.furgo_ai_acceptance_reserve((select user_id from furgo_ai.requests where id='%s'),'%s',1000,'mock'); rollback;"%(requests[-1],requests[-1]),False)
assert r.returncode and 'Acceptance limit' in r.stderr
(D/'concurrency-results.json').write_text(json.dumps({'attempts':110,'admitted':100,'denied':10,'threads':16,'sharedState':state,'concurrentClaims':claims.count('t'),'unknownExposurePreserved':100,'independentDollarAndRequestLimits':'PASS','elapsedSeconds':round(time.monotonic()-start,2)},indent=2))
print('Focused SQL and concurrency PASS',round(time.monotonic()-start,2),'seconds')
