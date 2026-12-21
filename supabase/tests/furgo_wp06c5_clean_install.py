"""Clean local schema install, reusing cached accepted setup; never resets any target."""
import pathlib,hashlib,json,subprocess
R=pathlib.Path(__file__).resolve().parents[2];base=json.loads((R/'supabase/WP06C5_BASELINE.json').read_text());prior={p:h for p,h in base['hashes'].items()if p.startswith('supabase/migrations/')};assert len(prior)==180;assert all(hashlib.sha256((R/p).read_bytes()).hexdigest()==h for p,h in prior.items())
source=(R/'supabase/tests/wp043b/setup.py').read_text()
for a,b in [('furgo-wp01-db-b1430001','furgo-wp06c5-clean-db'),('furgo-b143-auth','furgo-wp06c5-clean-auth'),('furgo-b143-rest','furgo-wp06c5-clean-rest'),('furgo-b143-edge','furgo-wp06c5-clean-edge'),('furgo-b143-internal','furgo-wp06c5-clean-internal')]:source=source.replace(a,b)
# Default Docker pools are occupied by retained QA networks. Use a non-overlapping
# explicitly scoped internal test subnet; never prune or reconfigure those networks.
import ipaddress
ids=subprocess.check_output(['docker','network','ls','-q'],text=True).split();networks=json.loads(subprocess.check_output(['docker','network','inspect',*ids]))
used=[ipaddress.ip_network(c['Subnet'])for n in networks for c in (n.get('IPAM',{}).get('Config') or [])if c.get('Subnet')]
subnet=next(str(candidate)for candidate in [ipaddress.ip_network('198.18.250.0/24'),ipaddress.ip_network('198.18.251.0/24')]if not any(candidate.version==old.version and candidate.overlaps(old)for old in used))
source=source.replace("docker('network','create','--internal',net)","docker('network','create','--internal','--subnet',"+repr(subnet)+",net)")
exec(compile(source,'accepted-clean-c5-setup','exec'),{'__name__':'__main__'})
q="select jsonb_build_object('imageIdsInHistory',position('history_image_ids' in pg_get_functiondef('public.furgo_ai_history(uuid,bigint)'::regprocedure))>0,'authenticatedCanExecute',has_function_privilege('authenticated','public.furgo_ai_history(uuid,bigint)','execute'),'anonCanExecute',has_function_privilege('anon','public.furgo_ai_history(uuid,bigint)','execute'),'securityDefiner',(select prosecdef from pg_proc where oid='public.furgo_ai_history(uuid,bigint)'::regprocedure));"
x=json.loads(subprocess.check_output(['docker','exec','furgo-wp06c5-clean-db','psql','-XAtq','-U','supabase_admin','-d','postgres','-c',q],text=True));assert x=={'imageIdsInHistory':True,'authenticatedCanExecute':True,'anonCanExecute':False,'securityDefiner':True};out={'migrationCount':len(list((R/'supabase/migrations').glob('*.sql'))),'prior180HashesPreserved':True,'catalog':x};assert out['migrationCount']==181;(R/'supabase/WP06C5_CLEAN_INSTALL.json').write_text(json.dumps(out,indent=2)+'\n');print('PASS clean 181-migration installation; all previous 180 hashes unchanged')
