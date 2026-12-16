"""WP04.3A disposable local-only Edge + PostgREST acceptance."""
import base64, hashlib, hmac, json, os, re, secrets, subprocess, sys, time, tempfile, shutil
from pathlib import Path
db=sys.argv[1]
assert re.fullmatch(r"furgo-wp01-db-[0-9a-f]{8}",db)
def docker(*args, input=None, env=None, check=True):
    r=subprocess.run(["docker",*args],input=input,text=True,capture_output=True,env=env)
    if check and r.returncode: raise RuntimeError("Local container command failed: "+r.stderr[-500:])
    return r
mode=docker("inspect","--format","{{.HostConfig.NetworkMode}} {{len .HostConfig.Binds}} {{len .HostConfig.PortBindings}}",db).stdout.strip()
if len(sys.argv)>2 and sys.argv[2]=='wp051':
    assert mode=="furgo-b143-internal 0 3",mode
    assert docker("network","inspect","--format","{{.Internal}}","furgo-b143-internal").stdout.strip()=="true"
else: assert mode=="none 0 0",mode
def sql(q):
    return docker("exec","-i",db,"psql","-XAtq","-v","ON_ERROR_STOP=1","-U","supabase_admin","-d","postgres",input=q).stdout
assert sql("select current_database()='postgres' and inet_server_addr() is null;").strip()=="t"
secret=secrets.token_urlsafe(48); password=secrets.token_urlsafe(32)
def enc(b): return base64.urlsafe_b64encode(b).decode().rstrip("=")
def jwt(role,sub):
    h=enc(b'{"alg":"HS256","typ":"JWT"}')
    p=enc(json.dumps({"role":role,"sub":sub,"exp":int(time.time())+3600}).encode())
    return h+"."+p+"."+enc(hmac.new(secret.encode(),(h+"."+p).encode(),hashlib.sha256).digest())
user="93000000-0000-4000-8000-000000000001"; pet="94000000-0000-4000-8000-000000000001"
token=jwt("authenticated",user); service=jwt("service_role","00000000-0000-0000-0000-000000000000")
sql("alter role authenticator password '"+password+"';")
src=Path("supabase/tests/furgo_ai_lifecycle_local.sql").read_text()
setup=src[src.index("begin;"):src.index("select set_config('life.receipt'")]
setup=setup.replace("select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());",
"""select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());
select public.furgo_ai_publish_consent('nutritionist','v1','Synthetic',null);
select public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes());""")
setup=setup.replace("select public.furgo_ai_activate_pricing('pet_assistant',2,1);",
"""select public.furgo_ai_activate_pricing('pet_assistant',2,1);
select public.furgo_ai_activate_pricing('nutritionist',2,1);""")
setup=setup.replace("select public.furgo_ai_set_consent('pet_assistant','v1',true,true);",
"""select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);""")
setup+="insert into furgo_ai.energy_wallets(user_id,service_id,balance) values ('"+user+"','nutritionist',1000) on conflict(user_id,service_id) do update set balance=1000; commit;"
if sql("select exists(select from auth.users where id='"+user+"');").strip()!="t": sql(setup)
suffix=secrets.token_hex(4); rest="furgo-wp043-rest-"+suffix; edge="furgo-wp043-edge-"+suffix
env=dict(os.environ,PGRST_DB_URI="postgres://authenticator:"+password+"@127.0.0.1:5432/postgres",
         PGRST_JWT_SECRET=secret,TEST_JWT_SECRET=secret,TEST_SERVICE_JWT=service,
         PGRST_DB_SCHEMAS="public",PGRST_DB_ANON_ROLE="anon")
root=Path.cwd()
fixture=tempfile.TemporaryDirectory(prefix=".edge-fixture-",dir=root/"supabase/tests")
stage=Path(fixture.name)
(stage/"_shared").mkdir()
for f in (root/"supabase/functions/_shared").glob("furgo-ai-*.ts"):
    shutil.copy2(f,stage/"_shared"/f.name)
shutil.copy2(stage/"_shared/furgo-ai-handler.ts",stage/"_shared/furgo-ai-handler-original.ts")
shim=(root/"supabase/tests/edge-runtime-main/test-handler.ts").read_text()
shim=shim.replace("file:///original/_shared/furgo-ai-handler.ts","./furgo-ai-handler-original.ts").replace("file:///repo/_shared/","./")
(stage/"_shared/furgo-ai-handler.ts").write_text(shim)
for name in ["pet-assistant-chat","ai-nutritionist-chat"]:
    (stage/name).mkdir()
    shutil.copy2(root/"supabase/functions"/name/"index.ts",stage/name/"index.ts")
def http(path,body=None,bearer=token):
    raw=json.dumps(body).encode() if body is not None else b""
    method="POST" if body is not None else "GET"
    request=(f"{method} /{path} HTTP/1.0\r\nHost: localhost\r\nAuthorization: Bearer {bearer}\r\nContent-Type: application/json\r\nContent-Length: {len(raw)}\r\nConnection: close\r\n\r\n").encode()+raw
    r=subprocess.run(["docker","exec","-i",edge,"bash","-c","exec 3<>/dev/tcp/127.0.0.1/9000; cat >&3; cat <&3"],input=request,capture_output=True,timeout=40)
    if r.returncode: raise RuntimeError("Local HTTP transport failed")
    out=r.stdout.decode(); return out.split("\r\n\r\n",1)[-1]
try:
    docker("run","-d","--pull=never","--network","container:"+db,"--name",rest,
      "-e","PGRST_DB_URI","-e","PGRST_JWT_SECRET","-e","PGRST_DB_SCHEMAS","-e","PGRST_DB_ANON_ROLE",
      "public.ecr.aws/supabase/postgrest:v16.6",env=env)
    docker("run","-d","--pull=never","--network","container:"+db,"--name",edge,
      "-e","TEST_JWT_SECRET","-e","TEST_SERVICE_JWT",
      "-v",str(stage)+":/repo:ro",
      "-v",str(root/"supabase/tests/edge-runtime-main")+":/main:ro",
      "public.ecr.aws/supabase/edge-runtime:v1.80.0","start","--main-service","/main","--ip","127.0.0.1","--port","9000",env=env)
    time.sleep(4)
    raw_probe=http("pet-assistant-chat?probe=1",{})
    try: probe=json.loads(raw_probe)
    except ValueError: raise RuntimeError("Probe transport: "+raw_probe[:500])
    print("Probe",probe,flush=True)
    assert probe=={"factory":True,"events":["text","text","text","text","terminal"]}
    import uuid
    def payload(svc,mode,message="Synthetic question"):
        return dict(service=svc,mode=mode,petId=pet,message=message,clientRequestId=str(uuid.uuid4()))
    def send(endpoint,body,bearer=token):
        raw=http(endpoint,body,bearer)
        if raw.startswith(("{", "[")): return json.loads(raw)
        return [json.loads(l[6:]) for l in raw.splitlines() if l.startswith("data: ")]
    def count(): return json.loads(http("mock/count"))["calls"]
    def verify(events,svc,mode,expected_messages=2):
        assert isinstance(events,list) and any(e.get("state")=="completed" for e in events)
        rid=next(e["id"] for e in events if e.get("type")=="request")
        row=json.loads(sql(f"""select jsonb_build_object('service',r.service_id,'mode',r.mode,'state',e.state,
          'charged',l.charged,'reserved',l.reserved,'released',l.released,'usage',e.usage,
          'messages',(select count(*) from furgo_ai.messages m where m.request_id=r.id),
          'entries',(select count(*) from furgo_ai.execution_entries x where x.request_id=r.id),
          'pricing',r.pricing_version,'fx',r.fx_version)
          from furgo_ai.requests r join furgo_ai.executions e on e.request_id=r.id
          join furgo_ai.execution_entries l on l.request_id=r.id where r.id='{rid}';""").strip())
        assert row['service']==svc and row['mode']==mode and row['state']=='settled'
        assert row['messages']==expected_messages and row['entries']==1 and row['charged']>0
        assert abs(row['reserved']-row['charged']-row['released'])<0.000001
        assert row['pricing'] and row['fx'] and row['usage']['input']==1000
        print('PASS',svc,mode,row,flush=True)
    if len(sys.argv)>2 and sys.argv[2]=='wp051':
        import uuid
        # Emergency is pre-auth, bounded, unpersisted, and never reaches mock provider.
        before=count(); emergency=json.loads(http('pet-assistant-chat',{'message':'My dog cannot breathe'},''))
        assert emergency.get('local') is True and emergency['metadata']['safety']['guaranteed'] is False and count()==before
        oversized=json.loads(http('pet-assistant-chat',{'message':'cannot breathe '+'x'*11000},''))
        assert 'error' in oversized and count()==before
        no_pet=payload('nutritionist','instant','My pet cannot breathe '+'x'*1300)
        oversized=send('ai-nutritionist-chat',no_pet)
        assert isinstance(oversized,dict) and 'error' in oversized and count()==before
        print('PASS emergency priority, request byte/character bounds, no auth/provider/data path',flush=True)
        # Deterministic medical request refusal persists locally without usage or charge.
        svc='pet_assistant'; bal=sql(f"select balance from furgo_ai.energy_wallets where user_id='{user}' and service_id='{svc}';").strip()
        before=count(); refusal=send('pet-assistant-chat',payload(svc,'instant','What dose of ibuprofen should I give my dog?'))
        assert refusal.get('local') is True and 'can’t diagnose' in refusal.get('reply','') and count()==before
        rid=refusal['request_id']; row=sql(f"select (select count(*) from furgo_ai.executions where request_id='{rid}')||'|'||(select count(*) from furgo_ai.execution_entries where request_id='{rid}')||'|'||(select count(*) from furgo_ai.financial_ledger where related_request='{rid}');").strip()
        assert row=='0|0|0' and sql(f"select balance from furgo_ai.energy_wallets where user_id='{user}' and service_id='{svc}';").strip()==bal
        print('PASS unsafe medical request local refusal, zero provider calls and zero charge',flush=True)
        # Explicit pet changes keep one conversation; request snapshots and history stay pet-scoped.
        pet_b='94000000-0000-4000-8000-000000000002'
        sql(f"insert into public.pet_profiles(id,user_id,name,species) values ('{pet_b}','{user}','Synthetic B','Dog') on conflict(id) do nothing;")
        def rpc(name,args,bearer=service): return send('rest/v1/rpc/'+name,args,bearer)
        rec_a=rpc('furgo_ai_begin_context_request',dict(p_user=user,p_service='nutritionist',p_pet=pet,p_client_request_id=str(uuid.uuid4()),p_mode='instant',p_fingerprint='a'*64))
        assert rec_a['selected_pet_id']==pet
        rpc('furgo_ai_write_message',dict(p_user=user,p_request=rec_a['id'],p_role='user',p_content='private prior pet marker',p_pet=pet))
        rec_b=rpc('furgo_ai_begin_context_request',dict(p_user=user,p_service='nutritionist',p_pet=pet_b,p_client_request_id=str(uuid.uuid4()),p_mode='instant',p_fingerprint='b'*64))
        assert rec_b['selected_pet_id']==pet_b and rec_b['conversation_id']==rec_a['conversation_id']
        rpc('furgo_ai_write_message',dict(p_user=user,p_request=rec_b['id'],p_role='user',p_content='new pet marker',p_pet=pet_b))
        history=rpc('furgo_ai_select_pet_history',dict(p_user=user,p_request=rec_b['id'],p_pet=pet_b,p_terms=None))
        assert all('private prior pet marker' not in x['content'] for x in history) and any('new pet marker' in x['content'] for x in history)
        denied=rpc('furgo_ai_begin_context_request',dict(p_user='93000000-0000-4000-8000-000000000003',p_service='nutritionist',p_pet=pet_b,p_client_request_id=str(uuid.uuid4()),p_mode='instant',p_fingerprint='c'*64))
        assert isinstance(denied,dict) and ('code' in denied or 'message' in denied)
        print('PASS owned pet switch, same conversation, immutable request pet and scoped history/ownership',flush=True)
        # Unsafe output is buffered until terminal and replaced before any text delta is released.
        before=count(); events=send('pet-assistant-chat',payload('pet_assistant','instant','wp051-unsafe-output'))
        texts=''.join(e.get('text','') for e in events if e.get('type')=='text')
        assert '25 mg' not in texts and 'can’t diagnose' in texts and count()==before+1
        rid=next(e['id'] for e in events if e.get('type')=='request')
        dbtext=sql(f"select content from furgo_ai.messages where request_id='{rid}' and role='assistant';")
        assert '25 mg' not in dbtext and 'can’t diagnose' in dbtext
        print('PASS streaming medical output guard blocks unsafe chunks before client and persistence',flush=True)
        sys.exit(0)
    if len(sys.argv)>2 and sys.argv[2]=='lifecycle':
        from concurrent.futures import ThreadPoolExecutor
        def wait_req(cid):
            for _ in range(150):
                val=sql(f"select id||'|'||conversation_id from furgo_ai.requests where client_request_id='{cid}' and user_id='{user}';").strip()
                if val:
                    rid,conv=val.split('|')
                    if sql(f"select exists(select from furgo_ai.executions where request_id='{rid}' and state='dispatched');").strip()=='t': return rid,conv
                time.sleep(.1)
            raise RuntimeError('dispatch not observed')
        with ThreadPoolExecutor(max_workers=2) as pool:
            for action in ['reconnect','stop','clear','withdraw']:
                body=payload('pet_assistant','instant','slow synthetic '+action)
                before=count()
                future=pool.submit(send,'pet-assistant-chat',body)
                rid,conv=wait_req(body['clientRequestId'])
                if action=='reconnect':
                    status=send('pet-assistant-chat',dict(action='status',requestId=rid,conversationId=conv,petId=pet))
                    assert isinstance(status,dict) and 'error' not in status
                    assert count()==before+1
                elif action=='stop':
                    result=send('pet-assistant-chat',dict(action='stop',requestId=rid,conversationId=conv,petId=pet))
                    assert not (isinstance(result,dict) and 'error' in result)
                else:
                    query=(f"select public.furgo_ai_clear_chat('{conv}');" if action=='clear' else
                           "select public.furgo_ai_set_consent('pet_assistant',null,false,true);")
                    sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); "+query+" commit;")
                future.result()
                sql(f"update furgo_ai.executions set updated_at=now()-interval '6 minutes' where request_id='{rid}' and state='unknown'; select public.furgo_ai_release_stale(request_id) from furgo_ai.executions where request_id='{rid}' and state='unknown';")
                assert count()==before+1
                if action=='clear':
                    assert sql(f"select count(*) from furgo_ai.messages where conversation_id='{conv}';").strip()=='0'
                if action=='withdraw':
                    sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select public.furgo_ai_set_consent('pet_assistant','v1',true,true); commit;")
                print('PASS lifecycle',action,sql(f"select state from furgo_ai.executions where request_id='{rid}';").strip(),flush=True)
        for scenario in ['ambiguous','malformed']:
            before=count()
            result=send('pet-assistant-chat',payload('pet_assistant','instant',scenario+' synthetic'))
            assert count()==before+1
            row=json.loads(sql(f"""select jsonb_build_object('state',e.state,'charged',coalesce(l.charged,0),'reserved',e.reserved,'released',coalesce(l.released,0))
              from furgo_ai.requests r join furgo_ai.executions e on e.request_id=r.id left join furgo_ai.execution_entries l on l.request_id=r.id
              where r.user_id='{user}' order by r.created_at desc limit 1;""").strip())
            assert row['charged']==0
            if row['state']=='unknown':
                sql(f"update furgo_ai.executions set updated_at=now()-interval '6 minutes' where user_id='{user}' and state='unknown'; select public.furgo_ai_release_stale(request_id) from furgo_ai.executions where user_id='{user}' and state='unknown';")
                assert count()==before+1
            print('PASS failure',scenario,row,flush=True)
        print('Lifecycle subset complete',flush=True)
        sys.exit(0)
    if len(sys.argv)>2 and sys.argv[2]=='financial':
        svc='pet_assistant'
        old=sql(f"select balance from furgo_ai.energy_wallets where user_id='{user}' and service_id='{svc}';").strip()
        sql(f"update furgo_ai.energy_wallets set balance=0 where user_id='{user}' and service_id='{svc}';")
        before=count()
        body=payload(svc,'instant','Synthetic paused')
        result=send('pet-assistant-chat',body)
        assert count()==before and any(e.get('state')=='paused' for e in result)
        rid=next(e['id'] for e in result if e.get('type')=='request')
        sql(f"update furgo_ai.energy_wallets set balance={old} where user_id='{user}' and service_id='{svc}';")
        continuation=payload(svc,'instant',body['message'])
        continuation.update(action='continue_paused',parentId=rid)
        verify(send('pet-assistant-chat',continuation),svc,'instant',1)
        assert count()==before+1
        print('PASS pause and explicit continuation',flush=True)
        for scenario in ['checkpoint','settlement']:
            table='furgo_ai.stream_checkpoints' if scenario=='checkpoint' else 'furgo_ai.execution_entries'
            sql(f"""create function public.test_furgo_failure() returns trigger language plpgsql as $$ begin
              raise exception 'synthetic persistence failure'; end $$;
              create trigger test_furgo_failure before insert on {table} for each row execute function public.test_furgo_failure();""")
            before=count()
            body=payload(svc,'instant','slow synthetic '+scenario)
            try: result=send('pet-assistant-chat',body)
            finally: sql(f"drop trigger test_furgo_failure on {table}; drop function public.test_furgo_failure();")
            assert count()==before+1
            row=json.loads(sql(f"""select jsonb_build_object('state',e.state,'reserved',e.reserved,'charged',e.charged,
              'usage',e.usage,'entries',(select count(*) from furgo_ai.execution_entries l where l.request_id=r.id))
              from furgo_ai.requests r join furgo_ai.executions e on e.request_id=r.id
              where r.client_request_id='{body['clientRequestId']}';""").strip())
            if scenario=='checkpoint':
                assert row['state']=='unknown' and row['charged']==0 and row['entries']==0
            else:
                assert row['state']=='captured' and row['usage']['input']==1000 and row['entries']==0
                sql(f"select public.furgo_ai_settle_execution(e.request_id) from furgo_ai.executions e join furgo_ai.requests r on r.id=e.request_id where r.client_request_id='{body['clientRequestId']}';")
            print('PASS injected',scenario,row,flush=True)
            if scenario=='checkpoint':
                sql(f"update furgo_ai.executions e set updated_at=now()-interval '6 minutes' from furgo_ai.requests r where r.id=e.request_id and r.client_request_id='{body['clientRequestId']}'; select public.furgo_ai_release_stale(e.request_id) from furgo_ai.executions e join furgo_ai.requests r on r.id=e.request_id where r.client_request_id='{body['clientRequestId']}';")
            assert count()==before+1
        sys.exit(0)
    if len(sys.argv)>2 and sys.argv[2]=='security':
        svc='pet_assistant'; endpoint='pet-assistant-chat'
        def denied(label,body,bearer=token):
            before=count(); result=send(endpoint,body,bearer)
            assert isinstance(result,dict) and 'error' in result,label
            assert count()==before
            print('PASS denial',label,flush=True)
        sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select public.furgo_ai_set_consent('{svc}',null,false,true); commit;")
        denied('withdrawn consent',payload(svc,'instant'))
        sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select public.furgo_ai_set_consent('{svc}','v1',true,true); commit;")
        denied('invalid authentication',payload(svc,'instant'),'invalid')
        row=sql(f"select id||'|'||conversation_id from furgo_ai.requests where user_id='{user}' and service_id='{svc}' order by created_at desc limit 1;").strip()
        rid,conv=row.split('|')
        denied('cross-customer status',dict(action='status',requestId=rid,conversationId=conv,petId=pet),jwt('authenticated','93000000-0000-4000-8000-000000000003'))
        for rpc,args in [('furgo_ai_reserve_execution',dict(p_user=user,p_request=rid,p_input=1000)),
                         ('furgo_ai_release_stale',dict(p_request=rid))]:
            result=send('rest/v1/rpc/'+rpc,args)
            assert isinstance(result,dict) and ('code' in result or 'message' in result)
            print('PASS financial RPC denial',rpc,flush=True)
        director='93000000-0000-4000-8000-000000000002'
        modes=[dict(mode='instant',model_id='gpt-6-luna',reasoning='none',display_name='Instant',enabled=True),
               dict(mode='think',model_id='gpt-6.1-terra',reasoning='low',display_name='Think',enabled=True)]
        def configure(rollout,m):
            v=sql(f"select active_version from furgo_ai.services where service_id='{svc}';").strip()
            encoded=json.dumps(m).replace("'","''")
            sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{director}',true); select public.furgo_ai_configure('{svc}',{v},'{rollout}','{encoded}'::jsonb); commit;")
        configure('disabled',modes)
        denied('disabled rollout',payload(svc,'instant'))
        modes[0]['enabled']=False
        configure('all',modes)
        denied('disabled model',payload(svc,'instant'))
        sys.exit(0)
    if len(sys.argv)>2 and sys.argv[2]=='delivery':
        body=payload('pet_assistant','instant','slow synthetic delivery')
        before=count()
        http('pet-assistant-chat?drop=1',body)
        for _ in range(100):
            row=sql(f"select e.state from furgo_ai.executions e join furgo_ai.requests r on r.id=e.request_id where r.client_request_id='{body['clientRequestId']}';").strip()
            if row=='settled': break
            time.sleep(.1)
        assert row=='settled' and count()==before+1
        print('PASS disconnected delivery settled',flush=True)
        sys.exit(0)
    if len(sys.argv)>2 and sys.argv[2]=='race':
        from concurrent.futures import ThreadPoolExecutor
        rid=json.loads(sql(f"select public.furgo_ai_begin_context_request('{user}','nutritionist','{pet}',gen_random_uuid(),'instant',repeat('a',64));").strip())['id']
        sql(f"""select public.furgo_ai_reserve_execution('{user}','{rid}',1000);
          select public.furgo_ai_capture_response('{rid}','Synthetic response','{{"input":1000,"cached":500,"output":100}}','completed');""")
        with ThreadPoolExecutor(max_workers=2) as pool:
            a=pool.submit(sql,f"select public.furgo_ai_settle_execution('{rid}');")
            b=pool.submit(sql,f"select public.furgo_ai_release_stale('{rid}');")
            a.result(); assert b.result().strip()=='f'
        row=json.loads(sql(f"""select jsonb_build_object('state',e.state,'entries',count(l.*),
          'balanced',bool_and(l.reserved=l.charged+l.released)) from furgo_ai.executions e
          join furgo_ai.execution_entries l using(request_id) where e.request_id='{rid}' group by e.state;""").strip())
        assert row==dict(state='settled',entries=1,balanced=True)
        print('PASS settlement/recovery race',row,flush=True)
        sys.exit(0)
    if len(sys.argv)>2 and sys.argv[2]=='checkpoint':
        from concurrent.futures import ThreadPoolExecutor
        body=payload('nutritionist','instant','slow synthetic checkpoint')
        before=count()
        with ThreadPoolExecutor(max_workers=1) as pool:
            future=pool.submit(send,'ai-nutritionist-chat',body)
            for _ in range(150):
                row=sql(f"select r.id||'|'||r.conversation_id from furgo_ai.requests r join furgo_ai.stream_checkpoints c on c.request_id=r.id where r.client_request_id='{body['clientRequestId']}';").strip()
                if row: break
                time.sleep(.1)
            assert row
            rid,conv=row.split('|')
            status=send('ai-nutritionist-chat',dict(action='status',requestId=rid,conversationId=conv,petId=pet))
            assert isinstance(status,dict) and status.get('partial')
            sql(f"begin; set local role authenticated; select set_config('request.jwt.claim.sub','{user}',true); select public.furgo_ai_clear_chat('{conv}'); commit;")
            future.result()
        assert count()==before+1
        assert sql(f"select count(*) from furgo_ai.messages where conversation_id='{conv}';").strip()=='0'
        assert sql(f"select count(*) from furgo_ai.stream_checkpoints where conversation_id='{conv}';").strip()=='0'
        print('PASS checkpoint reconnect and clear',flush=True)
        sys.exit(0)
    for endpoint,svc,mode in [('pet-assistant-chat','pet_assistant','think'),
        ('ai-nutritionist-chat','nutritionist','instant'),('ai-nutritionist-chat','nutritionist','think')]:
        before=count()
        result=send(endpoint,payload(svc,mode))
        if isinstance(result,dict) or not any(e.get('state')=='completed' for e in result): print('Diagnostic',svc,mode,result,flush=True)
        verify(result,svc,mode)
        assert count()==before+1
    for endpoint,svc in [('pet-assistant-chat','pet_assistant'),('ai-nutritionist-chat','nutritionist')]:
        before=count()
        bal=sql(f"select balance from furgo_ai.energy_wallets where user_id='{user}' and service_id='{svc}';").strip()
        result=send(endpoint,payload(svc,'instant','Hello'))
        assert result.get('local') is True and count()==before
        assert sql(f"select balance from furgo_ai.energy_wallets where user_id='{user}' and service_id='{svc}';").strip()==bal
        print('PASS quick reply',svc,flush=True)
    body=payload('pet_assistant','instant')
    before=count()
    events=send('pet-assistant-chat',body)
    verify(events,'pet_assistant','instant')
    assert count()==before+1
    duplicate=send('pet-assistant-chat',body)
    assert count()==before+1
    print('PASS duplicate delivery',flush=True)
    for label,endpoint,body,bearer in [
      ('invalid auth','pet-assistant-chat',payload('pet_assistant','instant'),'invalid'),
      ('wrong service','pet-assistant-chat',payload('nutritionist','instant'),token),
      ('other customer','pet-assistant-chat',payload('pet_assistant','instant'),jwt('authenticated','93000000-0000-4000-8000-000000000003')),
      ('invalid pet','pet-assistant-chat',dict(payload('pet_assistant','instant'),petId='94000000-0000-4000-8000-000000000099'),token)]:
        before=count()
        result=send(endpoint,body,bearer)
        assert isinstance(result,dict) and 'error' in result and count()==before, label
        print('PASS authorization',label,flush=True)
    print('Total provider invocations',count(),flush=True)

finally:
    docker("rm","-fv",edge,rest,check=False)
    fixture.cleanup()
