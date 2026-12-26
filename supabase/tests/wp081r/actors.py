from pathlib import Path
import subprocess,json,urllib.request
p=Path('/tmp/furgo-wp081r');env=json.loads((p/'local-env.json').read_text());pw=(p/'password').read_text()
actors=json.loads(subprocess.check_output(['docker','exec','furgo-wp081r-gateway','node','/qa/create-actors.cjs'],text=True))
queries=[]
for role,a in actors.items():
 uid=a['id'];queries.append(f"insert into furgo_registration.legacy_accounts(user_id) values ('{uid}');")
 if role in ['director','manager','executive']:queries.append(f"insert into public.portal_access(user_id,level) values ('{uid}','{role}');")
 if role=='driver':queries.append(f"insert into public.user_roles(user_id,role) values ('{uid}','driver') on conflict do nothing;")
 if role=='supplier':queries.append(f"insert into public.marketplace_supplier_access(supplier_user_id,supplier_name) values ('{uid}','WP081R Store');")
z=subprocess.run(['docker','exec','-i','furgo-wp081r-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input='begin;'+''.join(queries)+'commit;',capture_output=True,text=True)
if z.returncode:raise RuntimeError(z.stderr)
(p/'actors.json').write_text(json.dumps(actors,indent=2))
print('Six distinct Auth actors created with authoritative registration/portal/store/driver roles')
