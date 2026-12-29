# LOCAL ONLY: final duration, pet binding, and journal attribution checks.
from pathlib import Path
import subprocess,json
OUT=Path(__file__).resolve().parent;CMD=['docker','exec','-i','furgo-wp097r4-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp097r4_final'];D='91000000-0000-4000-8000-000000000002';U='e6509eaf-93b5-4d3d-8e2c-1d34db8aa2a8';S='97000004-0000-4000-8000-000000000060';checks=[]
def run(q):
 z=subprocess.run(CMD,input=q,text=True,capture_output=True);assert z.returncode==0,z.stderr[-1500:];return z.stdout
z=run(f"begin;select set_config('request.jwt.claim.sub','{D}',true);select furgo_ai.start_acceptance_session('{S}',60);select expires_at=created_at+interval '1 hour'from furgo_ai.acceptance_sessions where id='{S}';rollback;");assert z.strip().splitlines()[-1]=='t';checks.append({'test':'maximum duration exactly one hour uses a shared timestamp','status':'PASS'})
z=run(f"""begin;select set_config('request.jwt.claim.sub','{D}',true);select furgo_ai.start_acceptance_session('{S}',45);update furgo_ai.acceptance_round set enabled=true;
insert into public.pet_profiles(id,user_id,name)values('97000004-0000-4000-8000-000000000099','{U}','Other synthetic pet');
select set_config('request.jwt.claim.sub','{U}',true);
do $$declare q uuid;denied boolean:=false;begin
q:=(public.furgo_ai_begin_context_request('{U}','nutritionist','97000004-0000-4000-8000-000000000099',gen_random_uuid(),'instant',repeat('a',64))->>'id')::uuid;
begin perform public.furgo_ai_text_count_claim('{U}',q,'instant',repeat('b',64),'mock');exception when insufficient_privilege then denied:=true;end;
if not denied or exists(select from furgo_ai.acceptance_session_requests where request_id=q)then raise exception 'Other pet binding not denied';end if;
end$$;select requests=4 and authorized_usd=.0016 from furgo_ai.acceptance_round;rollback;""");assert z.strip().splitlines()[-1]=='t';checks.append({'test':'different owned pet denied before counting or financial reservation','status':'PASS'})
z=run(f"""begin;select set_config('request.jwt.claim.sub','{D}',true);
do $$declare q uuid:=gen_random_uuid();r furgo_ai.requests%rowtype;e furgo_ai.executions%rowtype;denied boolean:=false;begin
select *into r from furgo_ai.requests where id='eea9a389-26af-44e4-8d89-5d8123ca0155';r.id:=q;r.client_request_id:=gen_random_uuid();insert into furgo_ai.requests select(r).*;
select *into e from furgo_ai.executions where request_id='eea9a389-26af-44e4-8d89-5d8123ca0155';e.request_id:=q;e.reserved:=0;e.charged:=0;e.usage:=null;insert into furgo_ai.executions select(e).*;
insert into furgo_ai.execution_entries(request_id,user_id,service_id,reserved,charged,released,outcome)values(q,'{U}','nutritionist',0,0,0,'failed');
begin perform furgo_ai.start_acceptance_session('{S}',45);exception when check_violation then denied:=true;end;
if not denied then raise exception 'Wrong-service ledger proof accepted';end if;end$$;
select not exists(select from furgo_ai.acceptance_sessions);rollback;""");assert z.strip().splitlines()[-1]=='t';checks.append({'test':'cross-service settlement attribution fails funding proof without changing funds','status':'PASS'})
(OUT/'final-boundary-results.json').write_text(json.dumps({'status':'PASS','checks':checks,'count':len(checks),'allTransactionsRolledBack':True,'providerCalls':0},indent=2)+'\n');print(json.dumps({'status':'PASS','checks':len(checks)}))
