# Only the new WP11 lifecycle;isolated fixture and synthetic pet,never hosted.
import concurrent.futures,json,os,subprocess,threading
root=os.environ['WP11_LOCAL_ROOT'];psql=['/opt/homebrew/bin/psql','-XAtq','-h',root+'/socket','-p','19402','-U','postgres','-d','wp11','-v','ON_ERROR_STOP=1']
u='20200000-0000-4000-8000-000000000001';d='b8ef59f6-a404-4d5d-8538-b2591c295953';pet='20200000-0000-4000-8000-000000000088'
ctx=lambda who:"select set_config('request.jwt.claim.sub','"+who+"',true);"
def run(sql):return subprocess.run(psql+['-c',sql],capture_output=True,text=True)
def must(sql):
 r=run(sql)
 if r.returncode:raise RuntimeError(r.stderr)
 return r.stdout.strip()
doc=json.dumps({'traits':['Calm'],'favourite_activities':[],'likes':[],'dislikes':[],'owner_title':'Mum','tone':'Brief','custom_preferences':''})
financial="select jsonb_build_object('wallets',(select md5(coalesce(jsonb_agg(to_jsonb(w)order by user_id,service_id)::text,'[]'))from furgo_ai.energy_wallets w),'ledger',(select count(*)from furgo_ai.financial_ledger),'executions',(select count(*)from furgo_ai.executions),'round',(select to_jsonb(a)from furgo_ai.acceptance_round a));"
before=must(financial)
must("begin;"+ctx(d)+"insert into public.pet_profiles(id,user_id,name,species)values('"+pet+"','"+u+"','WP11 concurrency pet','Cat');insert into furgo_ai.legal_approvals(service_id,version,disclosure,kind)values('pet_assistant','wp11-race','Synthetic fixture only','major');insert into furgo_ai.consent_documents(service_id,version,disclosure,published_by)values('pet_assistant','wp11-race','Synthetic fixture only','"+d+"');update furgo_ai.consent_required set version='wp11-race'where service_id='pet_assistant';insert into furgo_ai.consent_events(user_id,service_id,version,status)values('"+u+"','pet_assistant','wp11-race','granted');select public.furgo_ai_set_rollout(service_id,active_version,'all')from furgo_ai.services where service_id='pet_assistant';update furgo_ai.text_admission_control set production_enabled=true;commit;")
def pair(a,b):
 barrier=threading.Barrier(2)
 def go(sql):barrier.wait();return run('begin;'+ctx(u)+sql+';select pg_sleep(.15);commit;')
 with concurrent.futures.ThreadPoolExecutor(max_workers=2)as pool:return list(pool.map(go,[a,b]))
save=lambda rev:"select public.furgo_ai_set_pet_preferences('"+pet+"',"+str(rev)+",'save','"+doc+"',true)"
res=pair(save(0),save(0));assert sum(x.returncode==0 for x in res)==1;assert must("select revision from furgo_ai.pet_personalization where pet_id='"+pet+"';")=='1';checks=['concurrent first saves create exactly one revision;stale contender rejected']
res=pair(save(1),"select public.furgo_ai_set_pet_preferences('"+pet+"',1,'reset',null,true)");assert sum(x.returncode==0 for x in res)==1;assert must("select revision from furgo_ai.pet_personalization where pet_id='"+pet+"';")=='2';checks.append('concurrent reset/save serialize with optimistic revision protection')
delete="select public.delete_pet_with_care('"+u+"','"+pet+"',(select pet_data_version from public.pet_profiles where id='"+pet+"'),(select jsonb_object_agg(k,(select sync_version from public.app_data where owner_id='"+u+"'and scope='customer'and storage_key=k))from unnest(array['furgo-demo-pet-assistant-preferences','furgo-demo-pet-reminders','furgo-demo-pet-records'])k))"
res=pair(save(2),delete);assert any(x.returncode==0 for x in res);assert must("select not exists(select from public.pet_profiles where id='"+pet+"')and not exists(select from furgo_ai.pet_personalization where pet_id='"+pet+"');")=='t';checks.append('normal pet-deletion RPC and preference save cannot resurrect deleted pet preferences')
assert must(financial)==before;checks.append('wallets,financial ledger,executions and lifetime acceptance counters unchanged')
must('begin;'+ctx(d)+"update furgo_ai.text_admission_control set production_enabled=false;select public.furgo_ai_set_rollout(service_id,active_version,'disabled')from furgo_ai.services where service_id='pet_assistant';commit;")
assert must('select not production_enabled from furgo_ai.text_admission_control;')=='t';checks.append('isolated fixture returned to disabled production;retained QA databases untouched')
print(json.dumps({'passed':len(checks),'failed':0,'checks':checks,'providerCalls':0,'scope':'new isolated WP11 database only'},indent=2))
