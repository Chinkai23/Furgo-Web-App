"""Review-only adapter around accepted WP073 fixtures; no retained service is selected."""
from pathlib import Path
import argparse,json,os,re,subprocess,sys
p=argparse.ArgumentParser();p.add_argument('action',choices=['prepare','start','serve','stop']);p.add_argument('--tree',required=True);p.add_argument('--instance',default='wp07review');p.add_argument('--port',type=int,default=18774);a=p.parse_args()
tree=Path(a.tree).resolve();original=Path(__file__).resolve().parents[3]
if not str(tree).startswith(('/private/tmp/','/tmp/')) or tree==original:raise SystemExit('Use a disposable archive/overlay tree under /tmp, never an original workspace')
if not re.fullmatch(r'wp07review[a-z0-9]*',a.instance) or not 18774<=a.port<=18874:raise SystemExit('Dedicated review instance and loopback port required')
work=tree/'supabase/tests'/a.instance;data=Path('/tmp/furgo-'+a.instance);stamp=data/'review-instance.json';names=['furgo-'+a.instance+'-'+s for s in ['db','auth','rest','storage','qa-rest','gateway','edge']]
def run(args,**kw):return subprocess.run(args,cwd=tree,check=True,**kw)
if a.action=='prepare':
 if stamp.exists() or any(subprocess.check_output(['docker','ps','-aq','--filter','name=^/'+n+'$']).strip() for n in names):raise SystemExit('Existing instance: use start/serve or choose a NEW review suffix; never reset retained data')
 work.mkdir(parents=True,exist_ok=True)
 for name in ['setup.py','runtime.py','server.cjs','bridge.cjs','gateway.cjs','main.mjs','edge.ts','runtime.d.ts']:
  s=(tree/'supabase/tests/wp073'/name).read_text().replace('wp073',a.instance).replace('WP073',a.instance.upper()).replace('18773',str(a.port));(work/name).write_text(s)
 # Setup intentionally reads accepted WP071R code and all current migration files.
 run([sys.executable,str(work/'setup.py')]);run(['docker','exec','-i',names[0],'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=(tree/'supabase/tests/wp073/first-time.sql').read_text(),text=True);run([sys.executable,str(work/'runtime.py')]);data.mkdir(exist_ok=True);stamp.write_text(json.dumps(dict(tree=str(tree),instance=a.instance,port=a.port,names=names)));os.chmod(stamp,0o600)
 print('Fresh review fixture ready; no browser claim or generation has been submitted')
else:
 if not stamp.exists():raise SystemExit('Prepare this dedicated review instance first')
 record=json.loads(stamp.read_text())
 if record!=dict(tree=str(tree),instance=a.instance,port=a.port,names=names):raise SystemExit('Review stamp mismatch')
 if a.action=='start':
  run(['docker','start',names[0]])
  import time
  for attempt in range(30):
   ready=subprocess.run(['docker','exec',names[0],'psql','-XAtq','-U','supabase_admin','-d','postgres','-c','select 1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
   if ready.returncode==0:break
   time.sleep(1)
  else:raise SystemExit('Preview database not ready; no dependent service was started')
  run(['docker','start',*names[1:]])
 if a.action=='stop':run(['docker','stop',*reversed(names)])
 if a.action=='serve':
  private=json.loads((data/'private.json').read_text())
  import base64,time
  exp=json.loads(base64.urlsafe_b64decode(private['anon'].split('.')[1]+'=='))['exp']
  if exp<=time.time():raise SystemExit('Synthetic keys expired. Prepare a NEW review instance suffix, never reset this one')
  # Review-only login page; no product markup, credentials or model configuration is changed.
  server=work/'server.cjs';source=server.read_text()
  if "pathname==='/owner'" not in source:
   owner=''' if(pathname==='/owner'){res.setHeader('Content-Type','text/html');return res.end(`<meta name="viewport" content="width=device-width,initial-scale=1"><script src="/__sdk.js"></script><h1>Furgo isolated owner preview</h1><p>Mock providers and synthetic customers only.</p><form><label>Customer <select id="email"><option>life-a@example.test</option><option>life-c@example.test</option></select></label><label>Password <input id="password" type="password" required autocomplete="off"></label><button>Sign in locally</button></form><p id="status" role="status"></p><p><a href="/fixture?service=pet_assistant&images=1">Pet Assistant</a> · <a href="/fixture?service=nutritionist&images=1">Nutritionist</a> · <a href="/fixture?service=pet_assistant&images=0">Production-gated image state</a></p><script type="module">import{supabase}from'/js/supabase.js';document.querySelector('form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{const{error}=await supabase.auth.signInWithPassword({email:document.querySelector('#email').value,password:document.querySelector('#password').value});document.querySelector('#status').textContent=error?'Local sign-in failed. Check the synthetic password.':'Signed in. Choose an AI page above.';}finally{button.disabled=false;document.querySelector('#password').value='';}};</script>`);}
'''
   source=source.replace(" if(pathname==='/__login')",owner+" if(pathname==='/__login')")
   source=source.replace("fs.readFileSync(path.join(root,'supabase/tests/wp043b/node_modules/@supabase/supabase-js/dist/umd/supabase.js'))","fs.readFileSync(process.env.FURGO_QA_SDK_PATH||path.join(root,'supabase/tests/wp043b/node_modules/@supabase/supabase-js/dist/umd/supabase.js'))")
   server.write_text(source)
  # The isolated page fixture has no application router. Bridge only the approved
  # clinic route into the existing portal router; product navigation stays unchanged.
  if 'wp07ClinicPreviewRoute' not in source:
   source=source.replace('window.fixture={supabase};',"window.fixture={supabase};window.addEventListener('hashchange',function wp07ClinicPreviewRoute(){if(location.hash==='#local-finder-list?category=clinic')location.assign('/portal'+location.hash);});")
   server.write_text(source)
  # Offer the seeded multiple-pet account only when this disposable fixture has it.
  if (data/'pet-layout-owner-ready').exists() and 'pet-layout-chrome@example.test' not in source:
   source=source.replace('<option>life-c@example.test</option>','<option>life-c@example.test</option><option>pet-layout-chrome@example.test</option>')
   server.write_text(source)
  print('Login: http://127.0.0.1:'+str(a.port)+'/owner',flush=True)
  print('Pet Assistant: http://127.0.0.1:'+str(a.port)+'/fixture?service=pet_assistant&images=1',flush=True)
  print('Nutritionist: http://127.0.0.1:'+str(a.port)+'/fixture?service=nutritionist&images=1',flush=True)
  print('Use the local /owner sign-in form; synthetic password stays in its mode-600 file',flush=True)
  try: run(['node',str(work/'server.cjs')])
  except KeyboardInterrupt: print('Local preview server stopped.')
