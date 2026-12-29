# LOCAL SYNTHETIC ONLY. Real one-minute expiry; no trigger bypass or clock mutation.
from pathlib import Path
import subprocess,json,time,uuid
OUT=Path(__file__).resolve().parent;CMD=['docker','exec','-i','furgo-wp097r4-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp097r4'];D='91000000-0000-4000-8000-000000000002';U='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';P='7c496927-3618-499d-8bc3-36523a23766d';S=str(uuid.uuid4());N=str(uuid.uuid4());checks=[]
def sql(q,actor=D,ok=True):
 z=subprocess.run(CMD,input=f"select set_config('request.jwt.claim.sub','{actor}',false);\n"+q,text=True,capture_output=True)
 if ok:assert z.returncode==0,z.stderr[-1400:]
 return z

def val(q,actor=D):return sql(q,actor).stdout.strip().splitlines()[-1]
def check(n,q):assert val('select('+q+');')=='t',n;checks.append({'test':n,'status':'PASS'})
val(f"select furgo_ai.start_acceptance_session('{S}',1);")
# Test that closure still stops access when extra non-synthetic funds are present.
z=sql(f"begin;update furgo_ai.energy_wallets set balance=balance+1 where user_id='{U}'and service_id='nutritionist';select furgo_ai.close_acceptance_session('{S}');select (select balance>1 from furgo_ai.energy_wallets where user_id='{U}'and service_id='nutritionist')and(select closed_at is not null from furgo_ai.acceptance_sessions where id='{S}')and(select not enabled from furgo_ai.acceptance_round);rollback;")
assert z.stdout.strip().splitlines()[-1]=='t';checks.append({'test':'close disables access but does not recover unproven legitimate extra funds','status':'PASS'})
val('update furgo_ai.acceptance_round set enabled=true;select 1;')
Q=json.loads(val(f"select public.furgo_ai_begin_context_request('{U}','nutritionist','{P}','{uuid.uuid4()}','instant','{'1'*64}');",U))['id']
val(f"select public.furgo_ai_text_count_claim('{U}','{Q}','instant','{'2'*64}','mock');select public.furgo_ai_text_count_record('{U}','{Q}','{'2'*64}',137,'counted');select 1;")
remaining=float(val(f"select greatest(0,extract(epoch from(expires_at-clock_timestamp())))from furgo_ai.acceptance_sessions where id='{S}';"));print(json.dumps({'waitingForRealExpirySeconds':round(remaining,2)}),flush=True)
if remaining>0:time.sleep(min(remaining+.15,60))
check('expired request immediately loses authorization',f"not public.furgo_ai_execution_authorized('{Q}')")
z=sql(f"select public.furgo_ai_acceptance_reserve_counted('{U}','{Q}','{'2'*64}');",ok=False);assert z.returncode!=0 and 'Active admitting session'in z.stderr;checks.append({'test':'expired counted input cannot reserve Energy or generation','status':'PASS'})
val(f"select furgo_ai.start_acceptance_session('{N}',45);")
check('next session auto-closes expired history permanently',f"(select closed_at is not null and close_reason='expired'from furgo_ai.acceptance_sessions where id='{S}')and(select closed_at is null from furgo_ai.acceptance_sessions where id='{N}')")
check('auto-expiry cannot carry over old request',f"not public.furgo_ai_execution_authorized('{Q}')")
check('expiry and successor retain cumulative counters/exposure',"(select requests=8 and authorized_usd=.0024 and not enabled from furgo_ai.acceptance_round)")
check('unknown historical Pet hold remains unchanged through expiry',f"(select count(*)=1 and sum(reserved)=13.05240908 and bool_and(usage is null and charged=0)from furgo_ai.executions where user_id='{U}'and state='unknown')")
val(f"select furgo_ai.close_acceptance_session('{N}');")
check('final local controls disabled',"(select not enabled from furgo_ai.acceptance_round)and not exists(select from furgo_ai.acceptance_sessions where closed_at is null)")
(OUT/'expiry-results.json').write_text(json.dumps({'status':'PASS','checks':checks,'count':len(checks),'realClockExpiry':True,'clockOrGuardBypass':False,'liveProviderCalls':0},indent=2)+'\n');print(json.dumps({'status':'PASS','checks':len(checks)}))
