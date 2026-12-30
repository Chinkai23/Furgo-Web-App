import subprocess,concurrent.futures,time,json,pathlib
import os
root=os.environ['WP202_LOCAL_ROOT']
assert root.startswith('/private/tmp/furgo-wp202-');cmd=['/opt/homebrew/bin/psql','-XAtq','-v','ON_ERROR_STOP=1','-h',root+'/socket','-p','19402','-U','postgres','-d','wp202'];d='b8ef59f6-a404-4d5d-8538-b2591c295953'
def sql(s):return subprocess.run(cmd,input=s,text=True,capture_output=True)
ctx=f"select set_config('request.jwt.claim.sub','{d}',true);"
ev="jsonb_build_object('source_url','https://developers.openai.com/api/docs/pricing','checked_on',furgo_ai.local_day(now())::text,'note','Synthetic concurrent pricing verification','confirmed',true)"
save="select public.furgo_ai_save_model_settings('pet_assistant',2,(select jsonb_agg(jsonb_build_object('mode',mode,'model_id',model_id,'reasoning',reasoning,'display_name',display_name,'enabled',enabled))from furgo_ai.mode_versions where service_id='pet_assistant'and config_version=2),'[{\"model_id\":\"gpt-6-luna\",\"reasoning\":\"none\",\"input_usd\":0.2,\"cached_usd\":0.02,\"output_usd\":1},{\"model_id\":\"gpt-6.1-terra\",\"reasoning\":\"low\",\"input_usd\":2,\"cached_usd\":0.1,\"output_usd\":10}]',1.25,"+ev+");"
with concurrent.futures.ThreadPoolExecutor(2)as pool:r=list(pool.map(sql,['begin;'+ctx+save+'select pg_sleep(.3);commit;']*2))
assert sum(x.returncode==0 for x in r)==1
assert 'Configuration changed'in next(x.stderr for x in r if x.returncode)
checks=['concurrent same-version updates commit once','losing concurrent update rejects stale expected version']
setup=ctx+"select wp094r_qa.enroll('20200000-0000-4000-8000-000000000001');insert into public.pet_profiles(id,user_id,name)values('20200000-0000-4000-8000-000000000002','20200000-0000-4000-8000-000000000001','Synthetic race fixture');select public.furgo_ai_record_fx(4.5,now(),null);update furgo_ai.text_admission_control set production_enabled=true;insert into furgo_ai.conversations(id,user_id,service_id)values('20200000-0000-4000-8000-000000000003','20200000-0000-4000-8000-000000000001','pet_assistant');insert into furgo_ai.requests(id,user_id,service_id,client_request_id,conversation_id,mode,config_version,pricing_version,fingerprint)values('20200000-0000-4000-8000-000000000004','20200000-0000-4000-8000-000000000001','pet_assistant',gen_random_uuid(),'20200000-0000-4000-8000-000000000003','instant',3,2,repeat('a',64));update furgo_ai.text_admission_control set production_enabled=false;"
z=sql(setup);assert z.returncode==0,z.stderr
# Pricing helper holds a shared service/profile lock; revocation must wait for that authorization transaction.
q="select *from furgo_ai.qualified_production_text_pricing('20200000-0000-4000-8000-000000000004','real');"
with concurrent.futures.ThreadPoolExecutor(2)as pool:
 reader=pool.submit(sql,'begin;'+ctx+q+'select pg_sleep(1);commit;');time.sleep(.2)
 start=time.monotonic();revoker=pool.submit(sql,'begin;'+ctx+"select public.furgo_ai_revoke_text_pricing('pet_assistant',3,'instant','profile',"+ev+");commit;");rr=reader.result();rv=revoker.result();elapsed=time.monotonic()-start
assert rr.returncode==rv.returncode==0,(rr.stderr,rv.stderr)
assert elapsed>.6
checks.append('revocation serializes behind already-authorizing transaction')
z=sql(q);assert z.returncode and 'revoked'in z.stderr;checks.append('new authorization rejects committed revocation')
z=sql("select not production_enabled from furgo_ai.text_admission_control;select requests||'/'||authorized_usd from furgo_ai.acceptance_round;");assert z.stdout.strip().splitlines()==['t','0/0'];checks.append('isolated fixture finishes disabled with acceptance counter untouched')
print(json.dumps({'passed':len(checks),'failed':0,'checks':checks,'scope':'isolated synthetic native PostgreSQL16 only','providerCalls':0},indent=2))
