# LOCAL SYNTHETIC ONLY. Boundary fixtures advance, never reset, consumed history.
from pathlib import Path
import subprocess,json,uuid,concurrent.futures
OUT=Path(__file__).resolve().parent;D='91000000-0000-4000-8000-000000000002';U='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';PET='7c496927-3618-499d-8bc3-36523a23766d';checks=[]
BASE=['docker','exec','-i','furgo-wp097r4-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin']
def run(q,db='wp097r4',actor=D,ok=True):
 z=subprocess.run(BASE+['-d',db],input=f"select set_config('request.jwt.claim.sub','{actor}',false);\n"+q,text=True,capture_output=True)
 if ok:assert z.returncode==0,z.stderr[-1400:]
 return z

def val(q,db,actor=D):return run(q,db,actor).stdout.strip().splitlines()[-1]
def check(n,q,db):assert val('select ('+q+');',db)=='t',n;checks.append({'test':n,'status':'PASS'})
def reject(n,q,db,needle):
 z=run(q,db,ok=False);assert z.returncode!=0 and needle.lower()in z.stderr.lower(),n+z.stderr[-1000:];checks.append({'test':n,'status':'PASS'})
def req(db,mode='instant'):
 return json.loads(val(f"select public.furgo_ai_begin_context_request('{U}','nutritionist','{PET}','{uuid.uuid4()}','{mode}','{'f'*64}');",db,U))['id']
def cq(q):return f"select public.furgo_ai_text_count_claim('{U}','{q}','instant','{'9'*64}','mock');"
def record(q):return f"select public.furgo_ai_text_count_record('{U}','{q}','{'9'*64}',137,'counted');"
def reserve(q):return f"select public.furgo_ai_acceptance_reserve_counted('{U}','{q}','{'9'*64}');"
for db in ['wp097r4_request_limit_final','wp097r4_spend_limit_final']:
 run('create database '+db+' template wp097r4;','postgres')
# Request ceiling: new fixture count rows represent earlier mock-only admissions.
db='wp097r4_request_limit_final';s=str(uuid.uuid4());run(f"select furgo_ai.start_acceptance_session('{s}',45);",db);template=req(db)
run(f"""do $$declare n integer;v furgo_ai.requests%rowtype;begin
for n in 1..91 loop
select *into v from furgo_ai.requests where id='{template}';v.id:=gen_random_uuid();v.client_request_id:=gen_random_uuid();v.created_at:=clock_timestamp();
insert into furgo_ai.requests select(v).*;
insert into furgo_ai.text_count_attempts(request_id,user_id,service_id,mode,identity,provenance,state,input_tokens,claimed_at)values(v.id,v.user_id,v.service_id,v.mode,repeat('7',64),'mock','counted',137,clock_timestamp()-interval '2 minutes');
end loop;update furgo_ai.acceptance_round set requests=requests+91;end$$;
update furgo_ai.acceptance_round set enabled=true;""",db)
check('request cap fixture advanced from7 to98 without reset',"(select requests=98 and authorized_usd=.0024 from furgo_ai.acceptance_round)",db)
q=req(db);run(cq(q)+record(q),db);check('free count consumes slot99',"(select requests=99 from furgo_ai.acceptance_round)",db)
run(reserve(q),db);check('generation admission consumes slot100 separately',"(select requests=100 and authorized_usd=.0032 from furgo_ai.acceptance_round)",db)
q2=req(db);reject('attempt101 denied before provider or Energy',cq(q2),db,'Acceptance limit')
check('cap failure preserves count and original unknown hold',f"(select requests=100 from furgo_ai.acceptance_round)and(select sum(reserved)=13.05240908 from furgo_ai.executions where user_id='{U}'and state='unknown')",db)
# Unclaimed permit survives close/restart. Settle only this local admitted case.
run(f"select public.furgo_ai_capture_response('{q}','','{{\"input\":137,\"cached\":0,\"output\":0}}','failed');select public.furgo_ai_settle_execution('{q}');select furgo_ai.close_acceptance_session('{s}');",db)
reject('new session denied at lifetime request ceiling',f"select furgo_ai.start_acceptance_session('{uuid.uuid4()}',45);",db,'lifetime allowance')
# USD boundary and interrupted-unclaimed permit, represented as explicit mock fixture.
db='wp097r4_spend_limit_final';template=val(f"select request_id from furgo_ai.executions where user_id='{U}'and service_id='nutritionist'and state='settled'limit 1;",db)
run(f"""do $$declare r furgo_ai.requests%rowtype;e furgo_ai.executions%rowtype;q uuid:=gen_random_uuid();begin
select *into r from furgo_ai.requests where id='{template}';r.id:=q;r.client_request_id:=gen_random_uuid();insert into furgo_ai.requests select(r).*;
select *into e from furgo_ai.executions where request_id='{template}';e.request_id:=q;e.state:='released';e.reserved:=0;e.charged:=0;e.outcome:='failed';e.usage:=null;e.actual_myr:=null;insert into furgo_ai.executions select(e).*;
insert into furgo_ai.execution_entries(request_id,user_id,service_id,reserved,charged,released,outcome)values(q,'{U}','nutritionist',0,0,0,'failed');
insert into furgo_ai.acceptance_permits values(q,'mock',.4972,null,false,'{{}}');update furgo_ai.acceptance_round set requests=requests+1,authorized_usd=authorized_usd+.4972;
end$$;""",db)
s=str(uuid.uuid4());run(f"select furgo_ai.start_acceptance_session('{s}',45);",db)
check('unclaimed generation slot recognized by restarted session',"(select requests=8 and authorized_usd=.4996 from furgo_ai.acceptance_round)",db)
run('update furgo_ai.acceptance_round set enabled=true;',db);q=req(db);run(cq(q)+record(q),db)
reject('generation cost exceeding remaining .0004 fails closed',reserve(q),db,'Acceptance limit')
check('rejected generation has no Energy execution or permit',f"not exists(select from furgo_ai.executions where request_id='{q}')and not exists(select from furgo_ai.acceptance_permits where request_id='{q}')",db)
run(f"select furgo_ai.close_acceptance_session('{s}');",db);s2=str(uuid.uuid4());run(f"select furgo_ai.start_acceptance_session('{s2}',45);",db)
check('new session never replenishes spending exposure',"(select authorized_usd=.4996 and requests=9 from furgo_ai.acceptance_round)",db)
check('unknown Pet hold still protected through boundary tests',f"(select count(*)=1 and sum(reserved)=13.05240908 from furgo_ai.executions where user_id='{U}'and service_id='pet_assistant'and state='unknown')",db)
run(f"select furgo_ai.close_acceptance_session('{s2}');",db)
(OUT/'limits-results.json').write_text(json.dumps({'status':'PASS','checks':checks,'count':len(checks),'requestLimit':100,'spendingBoundary':'.4996 + .0008 rejected','fixtureOnly':True,'hostedOperations':0,'liveProviderCalls':0},indent=2)+'\n');print(json.dumps({'status':'PASS','checks':len(checks)}))
