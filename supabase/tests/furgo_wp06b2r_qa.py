#!/usr/bin/env python3
"""Fixed disposable regression target. Never resets retained environments."""
import pathlib,subprocess,os,sys,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
DB='furgo-wp069-accept-b2rpet-db'
MAIN=pathlib.Path('/Users/CKdesign/Desktop/FURGO/Furgo Web App/supabase/migrations')
EXPECTED={'0142_version_favorites.sql':'0a2de7279edcd7426384d5c6cee52c11d66bc14ddc7124cf44d8fcef394a20ff','0143_prepare_customer_documents.sql':'fcf31d04dd15baf1267dce014b460f383be66313fb9f1025366f9af15ef316fe','0145_delete_pet_with_care.sql':'34940b873695d6a38d4db438250def793eedede39e8d277abaf7c8b0142744c3'}
def sql(source):
 return subprocess.run(['docker','exec','-i',DB,'psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres'],input=source,text=True,capture_output=True)
op=sys.argv[1]
if op=='dependencies':
 for name,h in EXPECTED.items():
  p=MAIN/name;assert hashlib.sha256(p.read_bytes()).hexdigest()==h
  r=sql(p.read_text());assert r.returncode==0,r.stderr
  print('PASS QA-only dependency',name,h)
elif op in ['financial','execution']:
 name={'financial':'furgo_ai_financial_local.sql','execution':'furgo_ai_execution_local.sql'}[op]
 r=sql((ROOT/'supabase/tests'/name).read_text());print(r.stdout);print(r.stderr,file=sys.stderr);raise SystemExit(r.returncode)
elif op=='pet':
 raise SystemExit(subprocess.run(['node','--experimental-strip-types',str(ROOT/'supabase/tests/furgo_wp06b2r_pet_connected.mjs')]).returncode)
else:raise SystemExit('dependencies|financial|execution|pet (initialize via accepted QA harness with FURGO_WP06A9_ENV=accept-b2rpet)')
