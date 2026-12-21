#!/usr/bin/env python3
"""Separate named A9 disposable environment; never resets any retained QA environment."""
import pathlib,sys,importlib.util,os,subprocess,shutil,json,re
ROOT=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('qa',ROOT/'supabase/tests/furgo_local_qa.py');qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
TAG=os.environ.get('FURGO_WP06A9_ENV','accept')
if not re.fullmatch(r'(accept|repro)(-[a-z0-9]{1,16})?',TAG):raise RuntimeError('Only named isolated A9 targets are permitted')
qa.DB='furgo-wp069-'+TAG+'-db';qa.AUTH='furgo-wp069-'+TAG+'-auth';qa.NET='furgo-wp069-'+TAG+'-internal';qa.STORAGE='furgo-wp069-'+TAG+'-storage'
def container_env(n):return dict(s.split('=',1) for s in json.loads(qa.run(['docker','inspect','--format','{{json .Config.Env}}',n]).stdout) if '=' in s)
op=sys.argv[1] if len(sys.argv)==2 else ''
if op=='init':
 if not qa.exists(qa.DB):
  source=(ROOT/'supabase/tests/wp043b/setup.py').read_text()
  for old,new in [('furgo-wp01-db-b1430001',qa.DB),('furgo-b143-auth',qa.AUTH),('furgo-b143-rest','furgo-wp069-'+TAG+'-rest'),('furgo-b143-edge','furgo-wp069-'+TAG+'-edge'),('furgo-b143-internal',qa.NET)]:source=source.replace(old,new)
  exec(compile(source,'existing-qa-isolated-a9','exec'),{'__name__':'__main__'})
 qa.start_storage();qa.storage_list_v2_compat()
elif op=='rest':
 db=container_env(qa.DB);auth=container_env(qa.AUTH)
 env=dict(os.environ,PGRST_DB_URI='postgres://authenticator:'+db['POSTGRES_PASSWORD']+'@127.0.0.1:5432/postgres',PGRST_JWT_SECRET=auth['GOTRUE_JWT_SECRET'],PGRST_DB_SCHEMAS='public',PGRST_DB_ANON_ROLE='anon')
 if not qa.exists('furgo-wp069-'+TAG+'-rest'):
  r=subprocess.run(['docker','run','-d','--pull=never','--network','container:'+qa.DB,'--name','furgo-wp069-'+TAG+'-rest',*sum((['-e',k] for k in env if k.startswith('PGRST_')),[]),'public.ecr.aws/supabase/postgrest:v16.6'],env=env,text=True,capture_output=True)
  if r.returncode:raise RuntimeError(r.stderr)
 elif not qa.running('furgo-wp069-'+TAG+'-rest'):qa.run(['docker','start','furgo-wp069-'+TAG+'-rest'])
 print('A9 isolated PostgREST ready')
elif op=='text-edge':
 auth=container_env(qa.AUTH);import base64,hmac,hashlib,time
 enc=lambda b:base64.urlsafe_b64encode(b).decode().rstrip('=')
 h=enc(b'{"alg":"HS256","typ":"JWT"}');p=enc(json.dumps({'role':'service_role','exp':int(time.time())+7200}).encode());token=h+'.'+p+'.'+enc(hmac.new(auth['GOTRUE_JWT_SECRET'].encode(),(h+'.'+p).encode(),hashlib.sha256).digest())
 stage=pathlib.Path('/private/tmp/furgo-wp069-'+TAG+'-text');(stage/'_shared').mkdir(parents=True,exist_ok=True);(stage/'main').mkdir(exist_ok=True)
 for f in (ROOT/'supabase/functions/_shared').glob('furgo-ai-*.ts'):shutil.copy2(f,stage/'_shared'/f.name)
 shutil.copy2(stage/'_shared/furgo-ai-handler.ts',stage/'_shared/furgo-ai-handler-original.ts')
 shim=(ROOT/'supabase/tests/edge-runtime-main/test-handler.ts').read_text().replace('file:///original/_shared/furgo-ai-handler.ts','./furgo-ai-handler-original.ts').replace('file:///repo/_shared/','./')
 (stage/'_shared/furgo-ai-handler.ts').write_text(shim)
 for name in ['pet-assistant-chat','ai-nutritionist-chat']:
  (stage/name).mkdir(exist_ok=True);shutil.copy2(ROOT/'supabase/functions'/name/'index.ts',stage/name/'index.ts')
 shutil.copy2(ROOT/'supabase/tests/edge-runtime-main/index.ts',stage/'main/index.ts')
 env=dict(os.environ,TEST_JWT_SECRET=auth['GOTRUE_JWT_SECRET'],TEST_SERVICE_JWT=token)
 if qa.exists('furgo-wp069-'+TAG+'-edge'):raise RuntimeError('Test Edge already exists; will not replace')
 r=subprocess.run(['docker','run','-d','--pull=never','--network','container:'+qa.DB,'--name','furgo-wp069-'+TAG+'-edge','-e','TEST_JWT_SECRET','-e','TEST_SERVICE_JWT','-v',str(stage)+':/repo:ro','-v',str(stage/'main')+':/main:ro','public.ecr.aws/supabase/edge-runtime:v1.80.0','start','--main-service','/main','--ip','127.0.0.1','--port','9000'],env=env,text=True,capture_output=True)
 if r.returncode:raise RuntimeError(r.stderr)
 print('Existing mock-provider QA fixture installed; no live provider transport')
else:raise SystemExit('init|rest|text-edge')
