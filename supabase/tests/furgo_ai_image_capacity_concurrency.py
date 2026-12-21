import concurrent.futures,json,subprocess,time,uuid,sys
from pathlib import Path
DB='furgo-wp06-fresh-db'; root=Path('/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App')
base=['docker','exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres']
def sql(q,app='wp06_control',check=True):
 p=subprocess.run(base[:3]+['-e','PGAPPNAME='+app]+base[3:],input=q,text=True,capture_output=True)
 if check and p.returncode: raise RuntimeError(p.stderr[-1500:])
 return p
def val(q): return sql(q).stdout.strip().splitlines()[-1]
def race(qs, request_id=None, cleanup_id=None):
 proc=subprocess.Popen(base,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,bufsize=1)
 proc.stdin.write((f"begin; select 1 from furgo_ai.image_cleanup_queue where attachment_id='{cleanup_id}' for update; " if cleanup_id else (f"begin; select 1 from furgo_ai.requests where id='{request_id}' for update; " if request_id else "begin; select 1 from furgo_ai.image_capacity where singleton for update; "))+"\\echo READY\n");proc.stdin.flush()
 while proc.stdout.readline().strip()!='READY':
  if proc.poll() is not None: raise RuntimeError('lock coordinator failed')
 try:
  with concurrent.futures.ThreadPoolExecutor(max_workers=len(qs)) as pool:
   fs=[pool.submit(sql,'begin; '+q+'; commit;',f'wp06_capacity_worker_{i}',False) for i,q in enumerate(qs)]
   deadline=time.monotonic()+35
   while True:
    state=val("select count(*) from pg_stat_activity where application_name like 'wp06_capacity_worker_%' and wait_event_type='Lock';")
    if int(state)==len(qs): break
    if time.monotonic()>deadline: raise RuntimeError('both workers did not reach lock barrier')
    time.sleep(.1)
   print('EVIDENCE',len(qs),'independent worker connections waiting on locks',flush=True)
   proc.stdin.write('commit;\n\\q\n');proc.stdin.flush()
   out=[f.result() for f in fs]
 finally:
  if proc.poll() is None: proc.kill()
  proc.wait()
 return out
u='99000000-0000-4000-8000-000000000001'; ids=[]
source=(root/'supabase/tests/furgo_ai_image_acceptance_local.sql').read_text(); fixture=source.split('-- Run with psql')[0]
print('Baseline',val("select jsonb_build_object('capacity',(select row_to_json(c) from furgo_ai.image_capacity c),'rollouts',(select jsonb_agg(c.rollout order by s.service_id) from furgo_ai.services s join furgo_ai.config_versions c on c.service_id=s.service_id and c.version=s.active_version),'users',(select count(*) from auth.users));"),flush=True)
if val("select (select count(*)=0 from auth.users) and (select limit_bytes=0 and reserved_bytes=0 from furgo_ai.image_capacity where singleton) and not exists(select from furgo_ai.services s join furgo_ai.config_versions c on c.service_id=s.service_id and c.version=s.active_version where c.rollout<>'disabled')")!='t': raise RuntimeError('fresh closed baseline required')
selected=[int(x) for x in sys.argv[1:]] if len(sys.argv)>1 else [1,2]
if not selected or any(n not in (1,2,3,4,5,6,7) for n in selected): raise SystemExit('Select scenarios 1, 2, 3, 4, 5, 6, or 7')
try:
 fixture=fixture.replace('wp05-local-v1','capacity-'+uuid.uuid4().hex)
 sql("update furgo_ai.services s set active_version=(select max(c.version) from furgo_ai.config_versions c where c.service_id=s.service_id);")
 sql(fixture+'commit;')
 for n,size in [(n,{1:40,2:60,3:10,4:10,5:10,6:100,7:100}[n]) for n in selected]:
  sql('update furgo_ai.image_capacity set limit_bytes=100;')
  if n==6:
   snapq="select jsonb_build_array((select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.energy_wallets t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.financial_ledger t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.executions t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.execution_entries t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from public.pet_assistant_energy_reservations t));"
   before=val(snapq)
   for case in ('identical','stale'):
    req=val(f"set role service_role; select public.furgo_ai_begin_context_request('{u}','nutritionist','99000000-0000-4000-8000-000000000011','{uuid.uuid4()}','instant',repeat('a',64))->>'id';")
    a=str(uuid.uuid4());reg=json.loads(val(f"set role service_role; select public.furgo_ai_image_register('{u}','{req}','{a}',100);"));path=reg['path']
    sql(f"set role service_role; select public.furgo_ai_image_upload_outcome('{a}','{path}','settled'); select public.furgo_ai_image_authorize('{u}','{a}','delete');")
    def claim(): return json.loads(val(f"set role service_role; select public.furgo_ai_image_cleanup_claim('{path}','{a}');"))
    first=claim(); current=claim() if case=='stale' else first
    def ack(c): return f"set local role service_role; select public.furgo_ai_image_cleanup_ack('{path}','{a}','{c['token']}',{c['generation']})"
    if case=='stale':
     stale=sql('begin; '+ack(first)+'; commit;',check=False);assert stale.returncode!=0 and '42501' in stale.stderr
     assert val(f"select (select reserved_bytes=100 from furgo_ai.image_capacity where singleton) and (select confirmed_at is null from furgo_ai.image_cleanup_queue where attachment_id='{a}')")=='t'
    results=race([ack(first),ack(current)],cleanup_id=a)
    successes=sum(x.returncode==0 and x.stdout.strip()=='t' for x in results)
    print('ACK',case,'success',successes,'errors',[x.stderr.strip().splitlines()[0] for x in results if x.returncode],flush=True)
    assert (successes==2 if case=='identical' else successes==1 and any('42501' in x.stderr for x in results))
    assert val(f"select (select reserved_bytes=0 and reserved_bytes>=0 and reserved_bytes<=limit_bytes from furgo_ai.image_capacity where singleton) and (select state='deleted' from furgo_ai.image_attachments where id='{a}') and (select state='settled' from furgo_ai.image_upload_attempts where attachment_id='{a}') and (select confirmed_at is not null and claim_token='{current['token']}'::uuid and claim_generation={current['generation']} from furgo_ai.image_cleanup_queue where attachment_id='{a}')")=='t'
    assert sql('begin; '+ack(current)+'; commit;').stdout.strip()=='t'
    assert val('select reserved_bytes=0 from furgo_ai.image_capacity where singleton')=='t' and val(snapq)==before
    sql(f"delete from furgo_ai.image_attachments where id='{a}'; delete from furgo_ai.image_cleanup_queue where attachment_id='{a}' and confirmed_at is not null; delete from furgo_ai.image_upload_attempts where attachment_id='{a}';")
    print('PASS',case,'acknowledgment reconciliation',flush=True)
   print('PASS scenario 6 cleanup released capacity exactly once',flush=True)
   continue
  if n==5:
   snapq="select jsonb_build_array((select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.energy_wallets t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.financial_ledger t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.executions t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.execution_entries t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from public.pet_assistant_energy_reservations t),(select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') from furgo_ai.image_attachments t),(select row_to_json(c) from furgo_ai.image_capacity c));"
   all_ids=[]
   for case in ('identical','conflicting'):
    req=val(f"set role service_role; select public.furgo_ai_begin_context_request('{u}','nutritionist','99000000-0000-4000-8000-000000000011','{uuid.uuid4()}','instant',repeat('a',64))->>'id';")
    images=[str(uuid.uuid4()),str(uuid.uuid4())]; all_ids+=images
    for a in images:
     reg=json.loads(val(f"set role service_role; select public.furgo_ai_image_register('{u}','{req}','{a}',10);")); path=reg['path']
     sql(f"set role service_role; select public.furgo_ai_image_upload_outcome('{a}','{path}','settled'); select public.furgo_ai_image_authorize('{u}','{a}','finalize');")
    before=val(snapq)
    batches=[images,images] if case=='identical' else [[images[0]],[images[1]]]
    def bind(batch): return f"set local role service_role; select public.furgo_ai_bind_images('{u}','{req}',array["+','.join("'"+a+"'::uuid" for a in batch)+"])"
    results=race([bind(x) for x in batches],req)
    print('BIND',case,'success',sum(x.returncode==0 for x in results),'errors',[x.stderr.strip().splitlines()[0] for x in results if x.returncode],flush=True)
    assert (all(x.returncode==0 and x.stdout.strip()=='t' for x in results) if case=='identical' else sum(x.returncode==0 for x in results)==1 and any('23505' in x.stderr for x in results))
    winner=0 if results[0].returncode==0 else 1; expected=batches[winner]
    actual=json.loads(val(f"select to_json(image_binding) from furgo_ai.requests where id='{req}';")); assert actual==expected
    assert val(snapq)==before
    for a in images:
     result=sql(f"set role service_role; select public.furgo_ai_image_provider_authorize('{u}','{req}','{a}');",check=False)
     assert (result.returncode==0 and result.stdout.strip()=='t') if a in expected else (result.returncode!=0 and '42501' in result.stderr)
    assert val(snapq)==before
    print('PASS',case,'canonical binding and state reconciliation',flush=True)
   rows=json.loads(val("select jsonb_agg(jsonb_build_object('id',id,'path',object_path)) from furgo_ai.image_attachments where user_id='"+u+"';"))
   for x in rows:
    a=x['id'];path=x['path'];sql(f"set role service_role; select public.furgo_ai_image_authorize('{u}','{a}','delete');")
    claim=json.loads(val(f"set role service_role; select public.furgo_ai_image_cleanup_claim('{path}','{a}');"))
    sql(f"set role service_role; select public.furgo_ai_image_cleanup_ack('{path}','{a}','{claim['token']}',{claim['generation']});")
   assert val('select reserved_bytes=0 from furgo_ai.image_capacity where singleton')=='t'
   alist=','.join("'"+a+"'" for a in all_ids)
   sql("delete from furgo_ai.image_attachments where id in ("+alist+"); delete from furgo_ai.image_cleanup_queue where confirmed_at is not null and attachment_id in ("+alist+"); delete from furgo_ai.image_upload_attempts where attachment_id in ("+alist+");")
   print('PASS scenario 5 cleanup released capacity to zero',flush=True)
   continue
  if n==7:
   financial_query="select jsonb_build_array((select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.energy_wallets t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.financial_ledger t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.executions t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.execution_entries t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from public.pet_assistant_energy_reservations t));"
   financial=val(financial_query)
   def request():
    return val(f"set role service_role; select public.furgo_ai_begin_context_request('{u}','nutritionist','99000000-0000-4000-8000-000000000011','{uuid.uuid4()}','instant',repeat('a',64))->>'id';")
   req=request(); a=str(uuid.uuid4()); denied=str(uuid.uuid4()); recovered=str(uuid.uuid4())
   out=json.loads(val(f"set role service_role; select public.furgo_ai_image_register('{u}','{req}','{a}',100);")); path=out['path']
   assert val("select reserved_bytes=100 and limit_bytes=100 from furgo_ai.image_capacity where singleton")=='t'
   p=sql(f"set role service_role; select public.furgo_ai_image_register('{u}','{req}','{denied}',10);",check=False)
   assert p.returncode!=0 and '54000' in p.stderr, p.stderr
   assert val(f"select (select count(*)=1 from furgo_ai.image_attachments) and not exists(select from furgo_ai.image_upload_attempts where attachment_id='{denied}') and (select reserved_bytes=100 from furgo_ai.image_capacity where singleton)")=='t'
   print('PASS exhaustion: 100 reserved; extra image rejected 54000 without records',flush=True)
   text_request=request()
   assert val(f"select exists(select from furgo_ai.requests where id='{text_request}' and user_id='{u}' and image_binding is null and state='created')")=='t'
   print('PASS text-only context request created while image capacity exhausted',flush=True)
   sql(f"set role service_role; select public.furgo_ai_image_upload_outcome('{a}','{path}','settled'); select public.furgo_ai_image_authorize('{u}','{a}','delete');")
   claim=json.loads(val(f"set role service_role; select public.furgo_ai_image_cleanup_claim('{path}','{a}');"))
   sql(f"set role service_role; select public.furgo_ai_image_cleanup_ack('{path}','{a}','{claim['token']}',{claim['generation']});")
   assert val('select reserved_bytes=0 from furgo_ai.image_capacity where singleton')=='t'
   out2=json.loads(val(f"set role service_role; select public.furgo_ai_image_register('{u}','{text_request}','{recovered}',100);")); path2=out2['path']
   assert val(f"select (select reserved_bytes=100 and reserved_bytes<=limit_bytes from furgo_ai.image_capacity where singleton) and exists(select from furgo_ai.image_attachments where id='{recovered}' and state='pending' and reserved_bytes=100) and (select count(*)=1 from furgo_ai.image_cleanup_queue where attachment_id='{a}' and confirmed_at is not null)")=='t'
   assert financial==val(financial_query)
   print('PASS recovery: 100 bytes released and reused; financial and execution records unchanged',flush=True)
   sql(f"set role service_role; select public.furgo_ai_image_upload_outcome('{recovered}','{path2}','settled'); select public.furgo_ai_image_authorize('{u}','{recovered}','delete');")
   claim2=json.loads(val(f"set role service_role; select public.furgo_ai_image_cleanup_claim('{path2}','{recovered}');"))
   sql(f"set role service_role; select public.furgo_ai_image_cleanup_ack('{path2}','{recovered}','{claim2['token']}',{claim2['generation']});")
   assert val('select reserved_bytes=0 from furgo_ai.image_capacity where singleton')=='t'
   sql(f"delete from furgo_ai.image_attachments where id in ('{a}','{recovered}'); delete from furgo_ai.image_cleanup_queue where confirmed_at is not null and attachment_id in ('{a}','{recovered}'); delete from furgo_ai.image_upload_attempts where attachment_id in ('{a}','{recovered}');")
   print('PASS scenario 7 cleanup released capacity to zero',flush=True)
   continue
  req=[]
  for i in range(1 if n in (3,4) else 2):
   req.append(val(f"set role service_role; select public.furgo_ai_begin_context_request('{u}','nutritionist','99000000-0000-4000-8000-000000000011','{uuid.uuid4()}','instant',repeat('a',64))->>'id';"))
  req=req*(4 if n==3 else 2) if n in (3,4) else req
  aids=([str(uuid.uuid4()) for _ in range(4)] if n==3 else ([str(uuid.uuid4())]*2 if n==4 else [str(uuid.uuid4()) for _ in range(2)])); ids+=aids
  financial=val("select jsonb_build_array((select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.energy_wallets t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.financial_ledger t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.executions t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.execution_entries t));")
  results=race([f"set local role service_role; select public.furgo_ai_image_register('{u}','{r}','{a}',{size})" for r,a in zip(req,aids)])
  success=sum(p.returncode==0 for p in results); expected={1:2,2:1,3:3,4:1}[n]
  print('RESULT',n,'success',success,'errors',[p.stderr.strip().splitlines()[0] for p in results if p.returncode],flush=True)
  check=val(f"select (select reserved_bytes={size*expected} and reserved_bytes between 0 and limit_bytes from furgo_ai.image_capacity where singleton) and (select count(*)={expected} and coalesce(sum(reserved_bytes),0)={size*expected} from furgo_ai.image_attachments) and (select count(*)={expected} from furgo_ai.image_upload_attempts);")
  print('RECONCILIATION',n,check,'reserved',size*expected,'attachments',expected,flush=True)
  assert success==expected and check=='t' and (n==1 or any({2:'54000',3:'23514',4:'23505'}[n] in p.stderr for p in results))
  assert financial==val("select jsonb_build_array((select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.energy_wallets t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.financial_ledger t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.executions t),(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from furgo_ai.execution_entries t));")
  rows=json.loads(val("select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'path',a.object_path)),'[]') from furgo_ai.image_attachments a;"))
  for x in rows:
   aid=x['id'];path=x['path']
   sql(f"set role service_role; select public.furgo_ai_image_upload_outcome('{aid}','{path}','settled'); select public.furgo_ai_image_authorize('{u}','{aid}','delete');")
   claim=json.loads(val(f"set role service_role; select public.furgo_ai_image_cleanup_claim('{path}','{aid}');"))
   sql(f"set role service_role; select public.furgo_ai_image_cleanup_ack('{path}','{aid}','{claim['token']}',{claim['generation']});")
  assert val('select reserved_bytes=0 from furgo_ai.image_capacity where singleton')=='t'
  # Delete only confirmed synthetic cleanup rows and their attempts after removing attachments.
  sql("delete from furgo_ai.image_attachments where user_id='"+u+"'; delete from furgo_ai.image_cleanup_queue where confirmed_at is not null and attachment_id in ("+','.join("'"+a+"'" for a in aids)+"); delete from furgo_ai.image_upload_attempts where attachment_id in ("+','.join("'"+a+"'" for a in aids)+");")
  print('PASS scenario',n,'cleanup released capacity to zero',flush=True)
finally:
 try:
  # Do not remove evidence if any reservation was not successfully reconciled.
  if val('select reserved_bytes=0 from furgo_ai.image_capacity where singleton')=='t':
   sql("update furgo_ai.image_capacity set limit_bytes=0; update furgo_ai.services set active_version=1; update furgo_ai.consent_required set version=null; delete from auth.users where id in ('99000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000003');")
   print('RESTORED closed capacity and disabled rollout; synthetic users removed',flush=True)
  else: print('CLEANUP INCOMPLETE: retained evidence',flush=True)
 except Exception as e: print('CLEANUP ERROR',str(e),flush=True); raise
