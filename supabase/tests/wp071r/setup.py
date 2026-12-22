from pathlib import Path
import subprocess,json,ipaddress,os
r=Path(__file__).resolve().parents[3];os.chdir(r)
d=Path('/tmp/furgo-wp071r');d.mkdir(exist_ok=True)
# Retained containers are never started or changed.
names=subprocess.check_output(['docker','ps','-aq'],text=True).split()
ins=json.loads(subprocess.check_output(['docker','inspect',*names],text=True)) if names else []
(d/'retained-containers-before.json').write_text(json.dumps([{'id':x['Id'],'name':x['Name'],'state':x['State'],'mounts':x['Mounts']} for x in ins],indent=2))
nets=json.loads(subprocess.check_output(['docker','network','inspect',*subprocess.check_output(['docker','network','ls','-q'],text=True).split()],text=True))
used=[ipaddress.ip_network(c['Subnet']) for n in nets for c in (n.get('IPAM',{}).get('Config') or []) if c.get('Subnet')]
subnet=next(str(p) for i in range(240,255) if not any((p:=ipaddress.ip_network(f'10.247.{i}.0/24')).overlaps(n) for n in used if n.version==4))
s=(r/'supabase/tests/wp043b/setup.py').read_text()
for a,b in [('furgo-wp01-db-b1430001','furgo-wp071r-db'),('furgo-b143-auth','furgo-wp071r-auth'),('furgo-b143-rest','furgo-wp071r-rest'),('furgo-b143-edge','furgo-wp071r-edge'),('furgo-b143-internal','furgo-wp071r-internal')]: s=s.replace(a,b)
s=s.replace("docker('network','create','--internal',net)","docker('network','create','--internal','--subnet','"+subnet+"',net)")
s += "\nPath=pathlib.Path\nPath('/tmp/furgo-wp071r/local-env.json').write_text(json.dumps(env));os.chmod('/tmp/furgo-wp071r/local-env.json',0o600)\n"
exec(compile(s,'reused-isolated-setup','exec'))
# Real PostgREST uses the exact existing Auth/DB test image pattern. No Edge/provider needed.
docker('run','-d','--pull=never','--network','container:'+db,'--name',rest,*sum((['-e',k] for k in ['PGRST_DB_URI','PGRST_JWT_SECRET','PGRST_DB_SCHEMAS','PGRST_DB_ANON_ROLE']),[]),'public.ecr.aws/supabase/postgrest:v16.6',env=env)
print('Dedicated WP071R database, Auth and PostgREST ready',flush=True)
