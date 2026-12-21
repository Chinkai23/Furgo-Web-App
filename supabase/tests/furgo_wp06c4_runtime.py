"""Create only named C4 acceptance components; never replaces retained containers."""
import pathlib,subprocess,json,os,secrets,base64,hmac,hashlib,time,struct,zlib
R=pathlib.Path(__file__).resolve().parents[2];D=pathlib.Path('/tmp/furgo-wp06c4');DB='furgo-wp069-accept-c4-db'
def run(a,**kw):return subprocess.check_output(a,text=True,**kw).strip()
for name in ['furgo-wp06c4-gateway','furgo-wp06c4-edge']:assert not run(['docker','ps','-a','--filter','name=^/'+name+'$','--format','{{.Names}}'])
entries=json.loads(run(['docker','inspect','--format','{{json .Config.Env}}','furgo-wp069-accept-c4-auth']));secret=next(e.split('=',1)[1]for e in entries if e.startswith('GOTRUE_JWT_SECRET='));enc=lambda x:base64.urlsafe_b64encode(json.dumps(x).encode()).decode().rstrip('=')
def token(role):
 h=enc({'alg':'HS256','typ':'JWT'});p=enc({'role':role,'exp':int(time.time())+7200});return h+'.'+p+'.'+base64.urlsafe_b64encode(hmac.new(secret.encode(),(h+'.'+p).encode(),hashlib.sha256).digest()).decode().rstrip('=')
verifier=secrets.token_hex(16);import uuid
verifier=str(uuid.UUID(verifier));receipt=secrets.token_hex(32)
run(['docker','exec',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres','-c',f"insert into furgo_ai.image_receipt_verifiers(id,secret) values('{verifier}',decode('{receipt}','hex'))"])
env=dict(os.environ,SUPABASE_URL='http://127.0.0.1:8100',SUPABASE_ANON_KEY=token('anon'),SUPABASE_SERVICE_ROLE_KEY=token('service_role'),FURGO_AI_EXECUTION_ENABLED='true',FURGO_AI_IMAGE_RECEIPT_KEY_ID=verifier,FURGO_AI_IMAGE_RECEIPT_SECRET=receipt)
keys=['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','FURGO_AI_EXECUTION_ENABLED','FURGO_AI_IMAGE_RECEIPT_KEY_ID','FURGO_AI_IMAGE_RECEIPT_SECRET']
(D/'main').mkdir(exist_ok=True);(D/'main/index.ts').write_text((R/'supabase/tests/furgo_wp06c4_main.mjs').read_text());(D/'gateway.cjs').write_text((R/'supabase/tests/furgo_wp06c4_gateway.cjs').read_text())
private=D/'private.json';private.write_text(json.dumps({'anon':env['SUPABASE_ANON_KEY'],'service':env['SUPABASE_SERVICE_ROLE_KEY'],'jwtSecret':secret}));private.chmod(0o600)
run(['docker','run','-d','--pull=never','--network','container:'+DB,'--memory','128m','--cpus','1','--name','furgo-wp06c4-gateway','-v',str(D)+':/qa:ro','--entrypoint','node','public.ecr.aws/supabase/storage-api:v1.103.0','/qa/gateway.cjs'])
run(['docker','run','-d','--pull=never','--network','container:'+DB,'--memory','512m','--memory-swap','512m','--cpus','2','--name','furgo-wp06c4-edge',*sum((['-e',k]for k in keys),[]),'-v',str(R/'supabase/functions')+':/repo:ro','-v',str(D/'main')+':/main:ro','public.ecr.aws/supabase/edge-runtime:v1.80.0','start','--main-service','/main','--ip','127.0.0.1','--port','9000','--policy','oneshot'],env=env)
namespace={'struct':struct,'zlib':zlib};source=(R/'supabase/tests/furgo_wp06c1_fixtures.py').read_text();exec(source[source.index('def chunk'):source.index('def exif')],namespace);(D/'fixture.png').write_bytes(namespace['png'](64,48,True,True));print('C4 actual production image handler and local service router ready; credentials retained privately only')
