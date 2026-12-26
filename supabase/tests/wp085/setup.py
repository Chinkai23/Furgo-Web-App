from pathlib import Path
import subprocess,json,hashlib,os,ipaddress
r=Path('/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App');os.chdir(r)
d=Path('/tmp/furgo-wp085');d.mkdir(exist_ok=True)
paths=subprocess.check_output(['git','ls-files','-z','--cached','--others','--exclude-standard'],text=True).split('\0')
files={k:hashlib.sha256((r/k).read_bytes()).hexdigest() for k in paths if k and (r/k).is_file() and not any(x in k.split('/') for x in ['node_modules','image-deps','.temp'])}
(d/'files-before.json').write_text(json.dumps(files))
main=Path('/Users/CKdesign/Desktop/FURGO/Furgo Web App')
filesmain=subprocess.check_output(['git','ls-files','-z'],cwd=main,text=True).split('\0')
(d/'setup-main-before.json').write_text(json.dumps({k:hashlib.sha256((main/k).read_bytes()).hexdigest() for k in filesmain if k and (main/k).is_file()}))
ids=subprocess.check_output(['docker','ps','-aq'],text=True).split()
items=json.loads(subprocess.check_output(['docker','inspect',*ids],text=True))
(d/'setup-containers-before.json').write_text(json.dumps([{'id':x['Id'],'name':x['Name'],'state':{k:v for k,v in x['State'].items() if k!='Health'},'mounts':x['Mounts']} for x in items]))
s=(r/'supabase/tests/wp043b/setup.py').read_text()
for a,b in [('furgo-wp01-db-b1430001','furgo-wp085-db'),('furgo-b143-auth','furgo-wp085-auth'),('furgo-b143-rest','furgo-wp085-rest'),('furgo-b143-edge','furgo-wp085-edge'),('furgo-b143-internal','furgo-wp085-internal')]:s=s.replace(a,b)
nets=json.loads(subprocess.check_output(['docker','network','inspect',*subprocess.check_output(['docker','network','ls','-q'],text=True).split()],text=True))
used=[ipaddress.ip_network(c['Subnet']) for n in nets for c in (n.get('IPAM',{}).get('Config') or []) if c.get('Subnet')]
subnet=next(str(p) for i in range(1,255) if not any((p:=ipaddress.ip_network(f'10.245.{i}.0/24')).overlaps(n) for n in used if n.version==4))
s=s.replace("docker('network','create','--internal',net)","docker('network','create','--internal','--subnet','"+subnet+"',net)")
exec(compile(s,'existing isolated QA setup','exec'))
(d/'local-env.json').write_text(json.dumps(env));os.chmod(d/'local-env.json',0o600)
(d/'password').write_text(pw);os.chmod(d/'password',0o600)
docker('run','-d','--pull=never','--network','container:'+db,'--name',rest,*sum((['-e',k] for k in ['PGRST_DB_URI','PGRST_JWT_SECRET','PGRST_DB_SCHEMAS','PGRST_DB_ANON_ROLE']),[]),'public.ecr.aws/supabase/postgrest:v16.6',env=env)
sql("insert into furgo_ai.legal_approvals(service_id,version,disclosure,kind) values ('pet_assistant','v1','Synthetic','major'),('nutritionist','v1','Synthetic','major');")
# Reuse accepted synthetic financial records exactly, only in this new database.
print(sql((r/'supabase/tests/wp081/synthetic-fixtures.sql').read_text())[-100:])
print('Dedicated Auth / PostgREST / PostgreSQL ready',flush=True)
