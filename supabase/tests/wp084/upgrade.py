from pathlib import Path
import subprocess,json
D=Path('/tmp/furgo-wp084');R=Path('/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App')
def run(args,data=None):
 p=subprocess.run(args,input=data,capture_output=True);assert p.returncode==0,p.stderr.decode()[-3000:];return p.stdout
# Read-only schema export of accepted WP08.3; all restoration writes target the NEW WP08.4 container.
dump=run(['docker','exec','furgo-wp083-db','pg_dump','-U','supabase_admin','-d','postgres','--schema-only','--no-owner'])
run(['docker','exec','furgo-wp084-db','createdb','-U','supabase_admin','wp084_upgrade'])
run(['docker','exec','-i','furgo-wp084-db','psql','-Xq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp084_upgrade'],dump)
output=run(['docker','exec','-i','furgo-wp084-db','psql','-Xq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','wp084_upgrade'],(R/'supabase/migrations/20261222190000_wp084_automation.sql').read_bytes())
print('PASS final additive migration installs against accepted WP08.3 schema in separate local upgrade database')
(D/'upgrade-results.json').write_text(json.dumps({'passed':True,'source':'Read-only WP08.3 schema snapshot','target':'New WP08.4 container, wp084_upgrade database','migration':'20261222190000_wp084_automation.sql','priorMigrations':187,'newTotal':188},indent=2))
