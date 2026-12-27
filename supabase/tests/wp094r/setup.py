import subprocess, secrets, json, time, pathlib, os, sys, uuid
db='furgo-wp094r-db'; auth='furgo-wp094r-auth'; rest='furgo-wp094r-rest'; edge='furgo-wp094r-edge'; net='furgo-wp094r-internal'
def run(*args, input=None, env=None, check=True):
 r=subprocess.run(args,input=input,text=True,capture_output=True,env=env)
 if check and r.returncode: raise RuntimeError(r.stderr[-800:])
 return r.stdout.strip()
def docker(*a,**kw): return run('docker',*a,**kw)
def sql(q): return docker('exec','-i',db,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres',input=q)
secret=secrets.token_urlsafe(48); pw=secrets.token_urlsafe(24)
import base64,hmac,hashlib
def enc(b): return base64.urlsafe_b64encode(b).decode().rstrip('=')
def jwt(role,sub=None):
 h=enc(b'{"alg":"HS256","typ":"JWT"}'); p=enc(json.dumps(dict(role=role,exp=int(time.time())+7200,**({'sub':sub} if sub else {}))).encode())
 return h+'.'+p+'.'+enc(hmac.new(secret.encode(),(h+'.'+p).encode(),hashlib.sha256).digest())
env=dict(os.environ,POSTGRES_PASSWORD=pw,GOTRUE_DB_DRIVER='postgres',GOTRUE_DB_DATABASE_URL='postgres://supabase_auth_admin:'+pw+'@127.0.0.1:5432/postgres',
 API_EXTERNAL_URL='http://127.0.0.1:9999',GOTRUE_API_HOST='127.0.0.1',GOTRUE_API_PORT='9999',GOTRUE_SITE_URL='http://localhost',GOTRUE_JWT_SECRET=secret,
 GOTRUE_JWT_AUD='authenticated',GOTRUE_JWT_DEFAULT_GROUP_NAME='authenticated',
 PGRST_DB_URI='postgres://authenticator:'+pw+'@127.0.0.1:5432/postgres',PGRST_JWT_SECRET=secret,
 PGRST_DB_SCHEMAS='public',PGRST_DB_ANON_ROLE='anon',TEST_JWT_SECRET=secret,TEST_SERVICE_JWT=jwt('service_role','00000000-0000-0000-0000-000000000000'))
for name in [db,auth,rest,edge]:
 if docker('ps','-a','--filter','name=^/'+name+'$','--format','{{.Names}}'): raise RuntimeError('Container name conflict')
if docker('network','ls','--filter','name=^'+net+'$','--format','{{.Name}}'): raise RuntimeError('Network name conflict')
try:
 docker('network','create','--internal','--subnet','10.249.243.0/24',net)
 docker('run','-d','--pull=never','--network',net,'--name',db,'-p','127.0.0.1::9999','-p','127.0.0.1::3000','-p','127.0.0.1::9000','-e','POSTGRES_PASSWORD','public.ecr.aws/supabase/postgres:17.12.0.006',env=env)
 for i in range(60):
  try: sql('select 1;'); break
  except RuntimeError: time.sleep(1)
 sql("alter role supabase_auth_admin password '"+pw+"'; alter role authenticator password '"+pw+"';")
 docker('run','-d','--pull=never','--network','container:'+db,'--name',auth,'-e','API_EXTERNAL_URL',*sum((['-e',k] for k in env if k.startswith('GOTRUE_')),[]),'public.ecr.aws/supabase/gotrue:v2.199.0',env=env)
 time.sleep(5)
 if docker('inspect','--format','{{.State.Running}}',auth)!='true': raise RuntimeError('Auth startup: '+subprocess.run(['docker','logs',auth],capture_output=True,text=True).stderr[-1800:])
 print('Auth started',flush=True)
 sql("""alter table auth.users add column if not exists phone text, add column if not exists email_confirmed_at timestamptz, add column if not exists phone_confirmed_at timestamptz, add column if not exists banned_until timestamptz, add column if not exists phone_change_sent_at timestamptz, add column if not exists phone_change text;
 create table if not exists storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[],created_at timestamptz default now(),updated_at timestamptz default now());
 create table if not exists storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner uuid,metadata jsonb,created_at timestamptz default now(),updated_at timestamptz default now());
 alter table storage.objects enable row level security;
 create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:greatest(array_length(string_to_array(name,'/'),1)-1,0)] $$;
 create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
 create or replace function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;""")
 files=sorted(pathlib.Path('supabase/migrations').glob('*.sql'))
 try: sql('\n'.join(f.read_text() for f in files))
 except RuntimeError as e: raise RuntimeError('Repository migration batch: '+str(e))
 print('Migrations initialized from',len(files),'worktree files',flush=True)
except BaseException:
 for name in [edge,rest,auth,db]: docker('rm','-fv',name,check=False)
 docker('network','rm',net,check=False)
 raise
