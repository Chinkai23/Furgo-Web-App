"""Isolated local WP10 lifecycle races only. Never connect to hosted databases."""
from pathlib import Path
import os,subprocess,concurrent.futures,time,json,uuid
root=os.environ['WP10_LOCAL_ROOT'];assert root.startswith('/private/tmp/furgo-wp202-')
cmd=['/opt/homebrew/bin/psql','-XAtq','-v','ON_ERROR_STOP=1','-h',root+'/socket','-p','19402','-U','postgres','-d','wp10_install'];D='b8ef59f6-a404-4d5d-8538-b2591c295953';U='20200000-0000-4000-8000-000000000001';P='20200000-0000-4000-8000-000000000002';checks=[]
def sql(q):return subprocess.run(cmd,input=q,text=True,capture_output=True)
def ctx(u):return "select set_config('request.jwt.claim.sub','"+u+"',true);"
def must(q):
 r=sql(q);assert r.returncode==0,r.stderr[-1600:];return r.stdout
initial=int(must("select draft_revision from furgo_ai.instruction_heads where scope='nutritionist';").strip());revision=initial+1
save="select public.furgo_ai_save_instruction_draft('nutritionist',"+str(initial)+", jsonb_set((select draft_document from furgo_ai.instruction_heads where scope='nutritionist'),'{rules}',to_jsonb('Be brief. "+str(uuid.uuid4())+"'::text)));"
with concurrent.futures.ThreadPoolExecutor(2)as pool:rows=list(pool.map(sql,['begin;'+ctx(D)+save+'select pg_sleep(.3);commit;']*2))
assert sum(x.returncode==0 for x in rows)==1;checks.append('concurrent draft updates commit once')
assert 'Draft changed'in next(x.stderr for x in rows if x.returncode);checks.append('stale concurrent draft rejected')
must('begin;'+ctx(D)+"select public.furgo_ai_test_instructions('nutritionist',"+str(revision)+",'hello');insert into public.user_roles(user_id,role)values('"+U+"','customer')on conflict do nothing;insert into furgo_ai.legal_approvals(service_id,version,disclosure,kind)values('nutritionist','wp10-race','Synthetic fixture only','major');insert into furgo_ai.consent_documents(service_id,version,disclosure,published_by)values('nutritionist','wp10-race','Synthetic fixture only','"+D+"');update furgo_ai.consent_required set version='wp10-race'where service_id='nutritionist';insert into furgo_ai.consent_events(user_id,service_id,version,status)values('"+U+"','nutritionist','wp10-race','granted');select public.furgo_ai_set_rollout('nutritionist',2,'all');update furgo_ai.text_admission_control set production_enabled=true;commit;")
def begin():return 'begin;'+ctx(U)+"select(public.furgo_ai_begin_context_request('"+U+"','nutritionist','"+P+"',gen_random_uuid(),'instant',repeat('d',64))->>'id');commit;"
ids=[]
for action,expected in [("public.furgo_ai_publish_instructions('nutritionist',"+str(revision)+",1)",2),("public.furgo_ai_rollback_instructions('nutritionist',2,1)",3)]:
 with concurrent.futures.ThreadPoolExecutor(2)as pool:
  a=pool.submit(sql,'begin;'+ctx(D)+'select '+action+';select pg_sleep(.7);commit;');time.sleep(.15);start=time.monotonic();b=pool.submit(sql,begin());ar=a.result();br=b.result();elapsed=time.monotonic()-start
 assert ar.returncode==br.returncode==0,(ar.stderr,br.stderr);assert elapsed>.4
 id=br.stdout.strip().splitlines()[-1];ids.append(id);version=must("select instruction_versions->>'nutritionist'from furgo_ai.requests where id='"+id+"';").strip();assert int(version)==expected
 checks.append(('publication'if expected==2 else'rollback')+' linearizes with request version binding')
assert must("select instruction_versions->>'nutritionist'from furgo_ai.requests where id='"+ids[0]+"';").strip()=='2';checks.append('old request version preserved across rollback')
assert must("select draft_revision||'/'||tested_revision from furgo_ai.instruction_heads where scope='nutritionist';").strip()==str(revision)+'/'+str(revision);checks.append('rollback preserves concurrent saved draft')
must('begin;'+ctx(D)+"update furgo_ai.text_admission_control set production_enabled=false;select public.furgo_ai_set_rollout('nutritionist',3,'disabled');commit;")
assert must('select not production_enabled from furgo_ai.text_admission_control;').strip()=='t';checks.append('isolated fixture restored to disabled production without financial dispatch')
print(json.dumps({'passed':len(checks),'failed':0,'checks':checks,'providerCalls':0,'scope':'isolated synthetic local database only'},indent=2))
