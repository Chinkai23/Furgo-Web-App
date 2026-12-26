from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess,json
q="""begin;select set_config('request.jwt.claim.sub','91000000-0000-4000-8000-000000000002',true);select public.furgo_ai_save_model_settings('nutritionist',3,'[{"mode":"instant","model_id":"gpt-6-luna","reasoning":"none","display_name":"Instant","enabled":true},{"mode":"think","model_id":"gpt-6.1-terra","reasoning":"low","display_name":"Think","enabled":true}]','[{"model_id":"gpt-6-luna","reasoning":"none","input_usd":0.1,"cached_usd":0.01,"output_usd":0.5},{"model_id":"gpt-6.1-terra","reasoning":"low","input_usd":1,"cached_usd":0.05,"output_usd":5}]',1.5);select pg_sleep(0.4);rollback;"""
# First transaction commits after holding the service lock; its competitor must fail stale.
q=q.replace('rollback;','commit;')
def run(_):return subprocess.run(['docker','exec','-i','furgo-wp082a-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','supabase_admin','-d','postgres'],input=q,capture_output=True,text=True)
with ThreadPoolExecutor(2)as pool:results=list(pool.map(run,range(2)))
assert sorted(p.returncode for p in results)==[0,3]
assert '40001' in next(p.stderr for p in results if p.returncode)
Path('/tmp/furgo-wp082a/evidence/concurrency.json').write_text(json.dumps({'passed':True,'successful_commits':1,'stale_rejections':1,'rejection_sqlstate':'40001','scope':'Two real PostgreSQL sessions race the same expected Nutritionist config version; one immutable configuration/pricing version commits'},indent=2))
print('PASS two-session service-configuration CAS: one commit, one 40001')
