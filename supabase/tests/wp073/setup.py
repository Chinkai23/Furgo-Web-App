from pathlib import Path
import subprocess,json,os,secrets,base64,hmac,hashlib,time
R=Path(__file__).resolve().parents[3];os.chdir(R);D=Path('/tmp/furgo-wp073');D.mkdir(exist_ok=True)
s=(R/'supabase/tests/wp071r/setup.py').read_text().replace("r=Path(__file__).resolve().parents[3]",'r=R').replace('wp071r','wp073')
exec(compile(s,'reused-isolated-customer-setup','exec'))
s=(R/'supabase/tests/wp071r/seed.py').read_text().replace("r=pathlib.Path(__file__).resolve().parents[3]",'r=R').replace('wp071r','wp073')
exec(compile(s,'reused-synthetic-seed','exec'))
DB='furgo-wp073-db'
def sql(q):
 p=subprocess.run(['docker','exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q,text=True,capture_output=True)
 if p.returncode:raise RuntimeError(p.stderr[-1600:])
 return p.stdout.strip()
sql("""insert into public.pet_profiles(id,user_id,name) values
 ('94000000-0000-4000-8000-000000000002','93000000-0000-4000-8000-000000000001','Luna'),
 ('94000000-0000-4000-8000-000000000003','93000000-0000-4000-8000-000000000003','Biscuit');
update furgo_ai.energy_wallets set balance=case user_id when '93000000-0000-4000-8000-000000000001' then 1000 else 0 end;
insert into furgo_ai.customer_mode_preferences(user_id,service_id,mode) select u.id,s.service_id,'instant' from auth.users u cross join furgo_ai.services s where u.email in ('life-a@example.test','life-b@example.test');
begin;select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000001',true);select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true);commit;
begin;select set_config('request.jwt.claim.sub','93000000-0000-4000-8000-000000000003',true);select public.furgo_ai_set_consent('pet_assistant','v1',true,true);select public.furgo_ai_set_consent('nutritionist','v1',true,true);commit;
alter table storage.buckets add column if not exists owner uuid;
-- Same bounded capacity used by accepted C5, only in this fresh QA database.
update furgo_ai.image_capacity set limit_bytes=67108864;
""")
settings=json.loads((D/'local-env.json').read_text());secret=settings['GOTRUE_JWT_SECRET']
def enc(v):return base64.urlsafe_b64encode(json.dumps(v).encode()).decode().rstrip('=')
def token(role):
 h=enc({'alg':'HS256','typ':'JWT'});p=enc({'role':role,'exp':int(time.time())+86400});return h+'.'+p+'.'+base64.urlsafe_b64encode(hmac.new(secret.encode(),(h+'.'+p).encode(),hashlib.sha256).digest()).decode().rstrip('=')
service=token('service_role');anon=token('anon');key=secrets.token_hex(32)
private={'service':service,'anon':anon,'fixtureKey':key,'jwtSecret':secret};(D/'private.json').write_text(json.dumps(private));os.chmod(D/'private.json',0o600)
storageEnv=dict(os.environ,DATABASE_URL='postgres://supabase_admin:'+settings['POSTGRES_PASSWORD']+'@127.0.0.1:5432/postgres',AUTH_JWT_SECRET=secret,STORAGE_BACKEND='file',FILE_STORAGE_BACKEND_PATH='/tmp/furgo-storage-test',TENANT_ID='stub',REGION='local',GLOBAL_S3_BUCKET='stub',POSTGREST_URL='http://127.0.0.1:3000',ANON_KEY=anon,SERVICE_KEY=service,SERVER_PORT='5000')
keys=['DATABASE_URL','AUTH_JWT_SECRET','STORAGE_BACKEND','FILE_STORAGE_BACKEND_PATH','TENANT_ID','REGION','GLOBAL_S3_BUCKET','POSTGREST_URL','ANON_KEY','SERVICE_KEY','SERVER_PORT']
subprocess.run(['docker','run','-d','--pull=never','--network','container:'+DB,'--name','furgo-wp073-storage',*sum((['-e',k]for k in keys),[]),'public.ecr.aws/supabase/storage-api:v1.103.0'],env=storageEnv,check=True,capture_output=True)
print('Fresh WP073 Auth/PostgREST/database and actual private Storage started',flush=True)
