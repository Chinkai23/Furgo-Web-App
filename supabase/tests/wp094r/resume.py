from pathlib import Path
import subprocess,json,re,time
p=Path(__file__).parent;start=time.monotonic()
def sql(s):
 return subprocess.run(['docker','exec','-i','furgo-wp094r-db','psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=s,text=True,capture_output=True)
r=sql((p/'enrollment-fixture.sql').read_text());assert not r.returncode,r.stderr
results=[]
for prefix in ['0142','0143','0144','0145','0146','0148','0151']:
 src=next(Path('/Users/CKdesign/Desktop/FURGO/Furgo Web App/supabase/tests').glob(prefix+'_*sql'));s=src.read_text()
 pattern=r"insert into auth.users\(id,\s*email\).*?unnest\(array\[([^]]+)\]\) id;"
 match=re.search(pattern,s,re.S|re.I);
 if not match and prefix=='0151':
  s=s.replace("insert into auth.users(id,email) values(u,u||'@example.test'),(other,other||'@example.test');","perform wp094r_qa.enroll(u); perform wp094r_qa.enroll(other);")
 else:
  assert match,src
 if match:
  actors=match.group(1).split(',');s=s[:match.start()]+''.join('perform wp094r_qa.enroll('+a.strip()+');\n' for a in actors)+s[match.end():]
 (p/src.name).write_text(s);r=sql(s);(p/(prefix+'-enrolled-results.txt')).write_text(r.stdout+r.stderr);results.append({'test':src.name,'exit':r.returncode});print(prefix,r.returncode,flush=True)
 if r.returncode:print(r.stderr[-1600:]);break
(p/'enrolled-results.json').write_text(json.dumps({'results':results,'seconds':round(time.monotonic()-start,2)},indent=2))
