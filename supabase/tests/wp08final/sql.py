from pathlib import Path
import subprocess
r=Path('/Users/CKdesign/.codex/worktrees/furgo-ai/Furgo Web App');e=Path('/tmp/furgo-wp08final/evidence')
for folder,name in [('wp082b','additional'),('wp082b','privacy'),('wp084','estimate-acceptance'),('wp084','additional')]:
 s=(r/f'supabase/tests/{folder}/{name}.sql').read_text()
 if folder=='wp082b'and name=='additional':s=s.replace('-- Revoking Director authority',"insert into public.portal_notifications(recipient_user_id,event_type,title,message,entity_id)values(auth.uid(),'ai_budget','Synthetic fixture prerequisite','Rollback-only RLS positive fixture','final-review-prerequisite');\n-- Revoking Director authority")
 p=subprocess.run(['docker','exec','-i','furgo-wp08final-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=s,text=True,capture_output=True);(e/f'{folder}-{name}.log').write_text(p.stdout+p.stderr);print(folder,name,p.returncode,flush=True)
 if p.returncode:raise RuntimeError(p.stderr[-900:])
