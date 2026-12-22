from pathlib import Path
import json,subprocess,os,secrets,uuid
R=Path(__file__).resolve().parents[3];D=Path('/tmp/furgo-wp073');DB='furgo-wp073-db'
private=json.loads((D/'private.json').read_text());settings=json.loads((D/'local-env.json').read_text())
def sql(q):subprocess.run(['docker','exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=q,text=True,check=True,capture_output=True)
sql((R/'supabase/tests/furgo_wp06c5_schema.sql').read_text())
verifier=str(uuid.uuid4());receipt=secrets.token_hex(32)
sql("insert into furgo_ai.image_receipt_verifiers(id,secret) values('"+verifier+"',decode('"+receipt+"','hex'))")
values=dict(os.environ,SUPABASE_URL='http://127.0.0.1:8100',SUPABASE_ANON_KEY=private['anon'],SUPABASE_SERVICE_ROLE_KEY=private['service'],FURGO_AI_EXECUTION_ENABLED='true',FURGO_PET_ASSISTANT_OPENAI_KEY='qa-mock',FURGO_NUTRITIONIST_OPENAI_KEY='qa-mock',WP073_FIXTURE_KEY=private['fixtureKey'],FURGO_AI_IMAGE_RECEIPT_KEY_ID=verifier,FURGO_AI_IMAGE_RECEIPT_SECRET=receipt,FURGO_AI_CUSTOMER_ORIGIN='http://127.0.0.1:18773',PGRST_DB_URI='postgres://authenticator:'+settings['POSTGRES_PASSWORD']+'@127.0.0.1:5432/postgres',PGRST_JWT_SECRET=private['jwtSecret'],PGRST_DB_SCHEMAS='c5qa',PGRST_DB_ANON_ROLE='anon',PGRST_SERVER_PORT='3001')
# Byte-identical production modules execute in actual user workers.
import shutil
worker=D/'chat-worker';(worker/'_shared').mkdir(parents=True,exist_ok=True)
for p in (R/'supabase/functions/_shared').glob('furgo-ai-*.ts'):shutil.copy2(p,worker/'_shared'/p.name)
(worker/'edge.ts').write_text((R/'supabase/tests/wp073/edge.ts').read_text().replace("'../../functions/_shared/","'./_shared/"))
(worker/'index.ts').write_text("import {chat} from './edge.ts';\nDeno.serve(req=>chat(req,new URL(req.url).pathname.includes('nutritionist')?'nutritionist':'pet_assistant'));\n")
(D/'index.ts').write_text((R/'supabase/tests/wp073/main.mjs').read_text())
subprocess.run(['docker','run','-d','--pull=never','--network','container:'+DB,'--name','furgo-wp073-qa-rest',*sum((['-e',k]for k in values if k.startswith('PGRST_')),[]),'public.ecr.aws/supabase/postgrest:v16.6'],env=values,check=True,capture_output=True)
subprocess.run(['docker','run','-d','--pull=never','--network','container:'+DB,'--name','furgo-wp073-gateway','-v',str(R/'supabase/tests/wp073')+':/qa:ro','--entrypoint','node','public.ecr.aws/supabase/storage-api:v1.103.0','/qa/gateway.cjs'],check=True,capture_output=True)
keys=[k for k in values if k.startswith(('SUPABASE_','FURGO_','WP073_'))]
subprocess.run(['docker','run','-d','--pull=never','--network','container:'+DB,'--name','furgo-wp073-edge','--memory','512m','--memory-swap','512m','--cpus','2',*sum((['-e',k]for k in keys),[]),'-v',str(D)+':/qa:ro','-v',str(R/'supabase/functions')+':/repo:ro','public.ecr.aws/supabase/edge-runtime:v1.80.0','start','--main-service','/qa','--ip','127.0.0.1','--port','9000','--policy','oneshot'],env=values,check=True,capture_output=True)
print('Isolated mock Edge, service-only image accounting wrappers, real WASM upload and gateway ready')
