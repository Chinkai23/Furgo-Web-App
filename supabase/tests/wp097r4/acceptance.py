# LOCAL SYNTHETIC ONLY. No hosted commands, credentials or provider calls.
from pathlib import Path
import subprocess,json,concurrent.futures,time,uuid,datetime
ROOT=Path(__file__).resolve().parents[3];OUT=Path(__file__).resolve().parent
CMD=['docker','exec','-i','furgo-wp097r4-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp097r4']
D='91000000-0000-4000-8000-000000000002';U='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';PET='7c496927-3618-499d-8bc3-36523a23766d';A='97000004-0000-4000-8000-000000000001';B='97000004-0000-4000-8000-000000000002';C='97000004-0000-4000-8000-000000000003';checks=[]
def sql(q,actor=D,ok=True):
 q=f"select set_config('request.jwt.claim.sub','{actor}',false);\n"+q
 z=subprocess.run(CMD,input=q,text=True,capture_output=True)
 if ok:assert z.returncode==0,z.stderr[-1500:]
 return z

def value(q,actor=D):return sql(q,actor).stdout.strip().splitlines()[-1]
def check(name,q):
 assert value('select ('+q+');')=='t',name;checks.append({'test':name,'status':'PASS'})
def reject(name,q,needle='',actor=D):
 z=sql(q,actor,False);assert z.returncode!=0 and needle.lower()in z.stderr.lower(),name+':'+z.stderr[-900:];checks.append({'test':name,'status':'PASS'})
def start(s,mins=45):return value(f"select furgo_ai.start_acceptance_session('{s}',{mins});")
def close(s):return value(f"select furgo_ai.close_acceptance_session('{s}');")
def req(service='nutritionist',mode='instant'):
 return json.loads(value(f"select public.furgo_ai_begin_context_request('{U}','{service}','{PET}','{uuid.uuid4()}','{mode}','{'f'*64}');",U))['id']
def claim(q,mode='instant',h='e'*64):return value(f"select public.furgo_ai_text_count_claim('{U}','{q}','{mode}','{h}','mock');")
def record(q,h='e'*64):return value(f"select public.furgo_ai_text_count_record('{U}','{q}','{h}',137,'counted');")
def reserve(q,h='e'*64):return value(f"select public.furgo_ai_acceptance_reserve_counted('{U}','{q}','{h}');")
def gen(q,h='e'*64):return value(f"select public.furgo_ai_acceptance_claim_counted('{U}','{q}','{h}');")
check('baseline lifetime four attempts and .0016',"(select requests=4 and authorized_usd=.0016 and not enabled from furgo_ai.acceptance_round)")
check('all new tables RLS',"(select bool_and(relrowsecurity)from pg_class where oid in('furgo_ai.acceptance_sessions'::regclass,'furgo_ai.acceptance_session_requests'::regclass,'furgo_ai.acceptance_session_energy_events'::regclass))")
check('private lifecycle and funding ACLs',"not has_function_privilege('service_role','furgo_ai.start_acceptance_session(uuid,integer)','EXECUTE')and not has_function_privilege('authenticated','furgo_ai.close_acceptance_session(uuid,text)','EXECUTE')and not has_function_privilege('anon','furgo_ai.acceptance_funding_state(text)','EXECUTE')")
check('no direct session or funding writes',"not has_table_privilege('authenticated','furgo_ai.acceptance_sessions','INSERT,UPDATE,DELETE')and not has_table_privilege('service_role','furgo_ai.acceptance_session_energy_events','INSERT,UPDATE,DELETE')")
reject('customer cannot start',f"select furgo_ai.start_acceptance_session('{uuid.uuid4()}',45);",'Director required',U)
reject('customer cannot close',f"select furgo_ai.close_acceptance_session('{A}');",'Director required',U)
reject('service role cannot bypass with Director claim',f"set role service_role;select furgo_ai.start_acceptance_session('{uuid.uuid4()}',45);",'permission denied')
for m in [0,61]:reject(f'duration {m} denied',f"select furgo_ai.start_acceptance_session('{uuid.uuid4()}',{m});",'Invalid session')
# The smoke session has a real one-minute lifetime. Do not alter its expiry or guards.
remaining=float(value(f"select greatest(0,extract(epoch from(expires_at-clock_timestamp())))from furgo_ai.acceptance_sessions where id='{A}';"))
if remaining>0:time.sleep(min(remaining+.1,60))
check('real expiry denies scope',f"not exists(select from furgo_ai.current_acceptance_scope('{U}'))")
start(A,1);check('expired idempotent retry closes without revival',f"(select closed_at is not null and close_reason='expired'from furgo_ai.acceptance_sessions where id='{A}')")
check('expiry retained hold',f"(select count(*)=1 and sum(reserved)=13.05240908 from furgo_ai.executions where user_id='{U}'and state='unknown')")
start(B)
check('new session can restore eligible funds with historical hold',f"(select balance=456.41943555 from furgo_ai.energy_wallets where user_id='{U}'and service_id='pet_assistant')and(select balance=563.36621355 from furgo_ai.energy_wallets where user_id='{U}'and service_id='nutritionist')")
check('only one open session',"(select count(*)=1 from furgo_ai.acceptance_sessions where closed_at is null)")
start(B);check('idempotent start no duplicate restores',f"(select count(*)=2 from furgo_ai.acceptance_session_energy_events where session_id='{B}'and kind='restore')")
reject('concurrent distinct session prohibited',f"select furgo_ai.start_acceptance_session('{C}',45);",'Another acceptance session')
reject('cannot extend session',f"update furgo_ai.acceptance_sessions set expires_at=expires_at+interval '1 minute'where id='{B}';",'immutable')
reject('cannot delete closed session',f"delete from furgo_ai.acceptance_sessions where id='{A}';",'history retained')
reject('cannot reopen closed session',f"update furgo_ai.acceptance_sessions set closed_at=null,closed_by=null,close_reason=null where id='{A}';",'immutable')
reject('cannot rewrite restoration',f"update furgo_ai.acceptance_session_energy_events set amount=amount+1 where session_id='{B}';",'immutable')
check('original closed scopes unchanged',"(select closed and not enabled from furgo_ai.acceptance_test_scope)and(select closed and not enabled from furgo_ai.acceptance_continuation)")
check('other account never allowed',"not furgo_ai.allowed('91000000-0000-4000-8000-000000000001','nutritionist')")
check('test consent recognized without inserted grants',f"furgo_ai.consent_allowed('{U}','pet_assistant')and furgo_ai.consent_allowed('{U}','nutritionist')")
reject('withdrawn consent prevents new session',f"begin;select furgo_ai.close_acceptance_session('{B}');insert into furgo_ai.consent_events(user_id,service_id,version,status)values('{U}','nutritionist','wp097-synthetic-v1','withdrawn');select furgo_ai.start_acceptance_session('{C}',45);",'explicit test consent')
reject('legitimate extra wallet funds never reclassified as synthetic',f"begin;select furgo_ai.close_acceptance_session('{B}');update furgo_ai.energy_wallets set balance=balance+1 where user_id='{U}'and service_id='nutritionist';select furgo_ai.start_acceptance_session('{C}',45);",'conservation')
check('failed funding start leaves normal balances untouched',f"(select balance=563.36621355 from furgo_ai.energy_wallets where user_id='{U}'and service_id='nutritionist')")
# Enable only this LOCAL mock admission; production controls never touched.
sql("update furgo_ai.acceptance_round set enabled=true;")
q=req();check('new request bound at admission',f"exists(select from furgo_ai.acceptance_session_requests where request_id='{q}'and session_id='{B}')")
check('new bound request preserves existing authorization',f"public.furgo_ai_execution_authorized('{q}')")
old=value(f"select request_id from furgo_ai.executions where user_id='{U}'and state='unknown';")
check('old uncertain request not revived by new scope',f"not public.furgo_ai_execution_authorized('{old}')")
reject('old count cannot redispatch in new session',f"select public.furgo_ai_text_count_claim('{U}','{old}','instant','{'c'*64}','mock');",'Active admitting session')
claim(q);claim(q);check('duplicate count consumes only one new attempt',"(select requests=5 and authorized_usd=.0016 from furgo_ai.acceptance_round)")
record(q);reserve(q);check('generation reservation separately advances attempt/exposure',"(select requests=6 and authorized_usd=.0024 from furgo_ai.acceptance_round)")
assert gen(q)=='t';assert gen(q)=='f';checks.append({'test':'generation claim single dispatch/idempotent','status':'PASS'})
sql(f"select public.furgo_ai_capture_response('{q}','Synthetic local answer','{{\"input\":137,\"cached\":0,\"output\":20}}','completed');select public.furgo_ai_settle_execution('{q}');")
check('independent Nutritionist settlement succeeds with Pet hold',f"(select state='settled'and charged>0 from furgo_ai.executions where request_id='{q}')and(select state='unknown'and reserved=13.05240908 and usage is null from furgo_ai.executions where request_id='{old}')")
qp=req('pet_assistant');claim(qp);record(qp)
reject('same-service uncertain execution retains wallet-busy guard',f"select public.furgo_ai_acceptance_reserve_counted('{U}','{qp}','{'e'*64}');",'Wallet busy')
check('wallet-busy denial creates no second Pet hold',f"(select count(*)=1 from furgo_ai.executions where user_id='{U}'and service_id='pet_assistant'and state in('unknown','dispatched','captured'))")
queued=req();close(B)
check('close disables admission',"(select not enabled from furgo_ai.acceptance_round)")
check('close preserves unknown hold, recovers only available Pet funds',f"(select reserved=13.05240908 and usage is null and charged=0 and state='unknown'from furgo_ai.executions where request_id='{old}')and(select balance=0 from furgo_ai.energy_wallets where user_id='{U}'and service_id='pet_assistant')")
check('old request no longer authorized',f"not public.furgo_ai_execution_authorized('{q}')")
close(B);check('close idempotency no duplicate recovery',f"(select count(*)=2 from furgo_ai.acceptance_session_energy_events where session_id='{B}'and kind='unused_recovery')")
start(C);sql('update furgo_ai.acceptance_round set enabled=true;')
check('new session cannot authorize queued prior session request',f"not public.furgo_ai_execution_authorized('{queued}')")
reject('prior queued count denied even with same account/pet',f"select public.furgo_ai_text_count_claim('{U}','{queued}','instant','{'e'*64}','mock');",'Active admitting session')
close(B);check('stale close cannot disable a later active session',"(select enabled from furgo_ai.acceptance_round)")
start(B);check('stale start cannot revive old session or disable current',f"(select closed_at is not null from furgo_ai.acceptance_sessions where id='{B}')and(select enabled from furgo_ai.acceptance_round)")
check('aggregate funding equation still exact',"(furgo_ai.acceptance_funding_state('pet_assistant')->>'held')::numeric=13.05240908 and(furgo_ai.acceptance_funding_state('nutritionist')->>'charged')::numeric>0")
close(C)
# Race identical idempotency keys: one session/funding operation, no duplicate.
R=str(uuid.uuid4())
with concurrent.futures.ThreadPoolExecutor(max_workers=8)as pool:starts=list(pool.map(lambda _:start(R),range(8)))
check('eight racing identical starts create one session',f"(select count(*)=1 from furgo_ai.acceptance_sessions where id='{R}')")
check('eight racing identical starts restore each pool once',f"(select count(*)=2 from furgo_ai.acceptance_session_energy_events where session_id='{R}'and kind='restore')")
with concurrent.futures.ThreadPoolExecutor(max_workers=8)as pool:closes=list(pool.map(lambda _:close(R),range(8)))
check('eight racing closes recover each wallet once',f"(select count(*)=2 from furgo_ai.acceptance_session_energy_events where session_id='{R}'and kind='unused_recovery')")
check('races preserve full held principal',f"(select reserved=13.05240908 and state='unknown'and charged=0 and usage is null from furgo_ai.executions where request_id='{old}')")
# Race distinct IDs: exactly one winner.
ids=[str(uuid.uuid4())for _ in range(8)]
with concurrent.futures.ThreadPoolExecutor(max_workers=8)as pool:distinct=list(pool.map(lambda x:sql(f"select furgo_ai.start_acceptance_session('{x}',45);",ok=False),ids))
assert sum(z.returncode==0 for z in distinct)==1;checks.append({'test':'eight racing distinct starts exactly one active winner','status':'PASS'})
winner=value('select id from furgo_ai.acceptance_sessions where closed_at is null;');close(winner)
check('original global counter/exposure never reset by lifecycle',"(select requests=7 and authorized_usd=.0024 from furgo_ai.acceptance_round)")
check('coin and legacy balances unchanged',f"(select balance=1 from public.furgo_coin_wallets where user_id='{U}')and(select energy_balance=100 from public.pet_assistant_energy_accounts where user_id='{U}')")
check('no image or automation/cutover activation',"not exists(select from furgo_ai.automation_jobs where enabled)and not exists(select from furgo_ai.cutover_state where active)and not furgo_ai.image_accounting_eligible(null::text)and not exists(select from furgo_ai.image_capacity where limit_bytes<>0)")
(OUT/'lifecycle-results.json').write_text(json.dumps({'status':'PASS','checks':checks,'count':len(checks),'mockProviderRpcAttemptsAdded':3,'newGenerationClaims':1,'lifetimeAttempts':7,'authorizedUsd':'.0024','unknownHoldPreserved':'13.05240908','concurrentStartWorkers':8,'concurrentCloseWorkers':8,'distinctStartWorkers':8,'liveProviderCalls':0},indent=2)+'\n')
print(json.dumps({'status':'PASS','checks':len(checks),'races':'8 same start + 8 close + 8 distinct start','lifetimeFixtureAttempts':7,'exposure':'.0024','held':'13.05240908'}))
