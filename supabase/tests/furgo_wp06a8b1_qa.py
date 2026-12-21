#!/usr/bin/env python3
"""Separate named disposable acceptance environment; never touches the retained WP06A.8A DB."""
import pathlib,sys,importlib.util,json,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('localqa',ROOT/'supabase/tests/furgo_local_qa.py');qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
qa.DB='furgo-wp068b1-db';qa.AUTH='furgo-wp068b1-auth';qa.NET='furgo-wp068b1-internal';qa.STORAGE='furgo-wp068b1-storage'
op=sys.argv[1] if len(sys.argv)==2 else ''
if op=='repro':
 qa.DB+='-repro';qa.AUTH+='-repro';qa.NET+='-repro';qa.STORAGE+='-repro'
if op in ('init','repro'):
 if not qa.exists(qa.DB):
  source=(ROOT/'supabase/tests/wp043b/setup.py').read_text()
  for old,new in [('furgo-wp01-db-b1430001',qa.DB),('furgo-b143-auth',qa.AUTH),('furgo-b143-rest','furgo-wp068b1-rest'+('-repro' if op=='repro' else '')),('furgo-b143-edge','furgo-wp068b1-edge'+('-repro' if op=='repro' else '')),('furgo-b143-internal',qa.NET)]:source=source.replace(old,new)
  exec(compile(source,'isolated-existing-qa-bootstrap','exec'),{'__name__':'__main__'})
 if op=='init':qa.start_storage();qa.storage_list_v2_compat()
 print(json.dumps({'environment':qa.DB,'migration_files':[{'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted((ROOT/'supabase/migrations').glob('*.sql'))]}))
elif op=='rest':
 import os,subprocess
 def env(name):return dict(s.split('=',1) for s in json.loads(qa.run(['docker','inspect','--format','{{json .Config.Env}}',name]).stdout) if '=' in s)
 db=env(qa.DB);auth=env(qa.AUTH)
 e=dict(os.environ,PGRST_DB_URI='postgres://authenticator:'+db['POSTGRES_PASSWORD']+'@127.0.0.1:5432/postgres',PGRST_JWT_SECRET=auth['GOTRUE_JWT_SECRET'],PGRST_DB_SCHEMAS='public',PGRST_DB_ANON_ROLE='anon')
 if not qa.exists('furgo-wp068b1-rest'):
  r=subprocess.run(['docker','run','-d','--pull=never','--network','container:'+qa.DB,'--name','furgo-wp068b1-rest',*sum((['-e',k] for k in e if k.startswith('PGRST_')),[]),'public.ecr.aws/supabase/postgrest:v16.6'],env=e,capture_output=True,text=True)
  if r.returncode:raise RuntimeError(r.stderr)
 print('Isolated local HTTP RPC transport started')
elif op=='pet-deps':
 expected={'0142_version_favorites.sql':'0a2de7279edcd7426384d5c6cee52c11d66bc14ddc7124cf44d8fcef394a20ff','0143_prepare_customer_documents.sql':'fcf31d04dd15baf1267dce014b460f383be66313fb9f1025366f9af15ef316fe','0145_delete_pet_with_care.sql':'34940b873695d6a38d4db438250def793eedede39e8d277abaf7c8b0142744c3'}
 main=pathlib.Path('/Users/CKdesign/Desktop/FURGO/Furgo Web App/supabase/migrations')
 for name,digest in expected.items():
  body=(main/name).read_bytes()
  if hashlib.sha256(body).hexdigest()!=digest:raise RuntimeError('Verified dependency checksum differs: '+name)
  qa.run(['docker','exec','-i',qa.DB,'psql','-Xq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=body.decode())
  print('Applied verified existing dependency',name,digest)
else:raise SystemExit('Usage: furgo_wp06a8b1_qa.py init|repro|rest|pet-deps')
