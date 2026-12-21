#!/usr/bin/env python3
"""Only the fixed isolated b3clean containers. No hosted endpoint or real provider."""
import pathlib,subprocess,os,json,base64,hmac,hashlib,time,urllib.parse,shutil
ROOT=pathlib.Path(__file__).resolve().parents[2];DB='furgo-wp069-accept-b3clean-db'
def env(n):return dict(x.split('=',1) for x in json.loads(subprocess.check_output(['docker','inspect','--format','{{json .Config.Env}}',n])) if '=' in x)
a=env('furgo-wp069-accept-b3clean-auth');db=env(DB)
def enc(v):return base64.urlsafe_b64encode(json.dumps(v).encode()).decode().rstrip('=')
h=enc({'alg':'HS256','typ':'JWT'});p=enc({'role':'service_role','exp':int(time.time())+7200});token=h+'.'+p+'.'+base64.urlsafe_b64encode(hmac.new(a['GOTRUE_JWT_SECRET'].encode(),(h+'.'+p).encode(),hashlib.sha256).digest()).decode().rstrip('=')
stage=pathlib.Path('/private/tmp/furgo-wp06b3-edge');(stage/'_shared').mkdir(parents=True,exist_ok=True)
for f in (ROOT/'supabase/functions/_shared').glob('furgo-ai-*.ts'):shutil.copy2(f,stage/'_shared'/f.name)
(stage/'index.ts').write_text((ROOT/'supabase/tests/furgo_wp06b3_edge.ts').read_text().replace('../functions/_shared/','./_shared/'))
settings=dict(os.environ,PGRST_DB_URI='postgres://authenticator:'+urllib.parse.quote(db['POSTGRES_PASSWORD'],safe='')+'@127.0.0.1:5432/postgres',PGRST_JWT_SECRET=a['GOTRUE_JWT_SECRET'],PGRST_DB_SCHEMAS='public,b3qa',PGRST_DB_ANON_ROLE='anon',TEST_TOKEN=token,TEST_USER='91000000-0000-4000-8000-000000000001')
for name,image,keys,extra in [('furgo-wp06b3-qa-rest','public.ecr.aws/supabase/postgrest:v16.6',[k for k in settings if k.startswith('PGRST_')],[]),('furgo-wp06b3-qa-edge','public.ecr.aws/supabase/edge-runtime:v1.80.0',['TEST_TOKEN','TEST_USER'],['-v',str(stage)+':/main:ro'])]:
 exists=subprocess.check_output(['docker','ps','-a','--filter','name=^/'+name+'$','--format','{{.Names}}']).decode().strip();assert not exists,'Will not replace QA transport'
 args=['docker','run','-d','--pull=never','--network','container:'+DB,'--name',name]+sum((['-e',k] for k in keys),[])+extra+[image]
 if 'edge' in name:args+=['start','--main-service','/main','--ip','127.0.0.1','--port','9100']
 r=subprocess.run(args,env=settings,capture_output=True,text=True);assert r.returncode==0,r.stderr
 print('Started isolated',name)
