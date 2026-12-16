import subprocess, os, json, pathlib, secrets, time, base64,hmac,hashlib,shutil,threading,urllib.parse
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
P=pathlib.Path; root=P.cwd(); tmp=root/'supabase/tests/wp043b'
db='furgo-wp01-db-b1430001'; auth='furgo-b143-auth'; rest='furgo-b143-rest'; edge='furgo-b143-edge'; net='furgo-b143-internal'
def cmd(*a,input=None,env=None,check=True):
 r=subprocess.run(a,input=input,text=True,capture_output=True,env=env)
 if check and r.returncode: raise RuntimeError('Local command failed: '+r.stderr[-700:])
 return r.stdout.strip()
def docker(*a,**kw): return cmd('docker',*a,**kw)
def sql(q): return docker('exec','-i',db,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres',input=q)
config=json.loads(docker('inspect','--format','{{json .Config.Env}}',auth))
secret=next(x.split('=',1)[1] for x in config if x.startswith('GOTRUE_JWT_SECRET='))
def enc(b): return base64.urlsafe_b64encode(b).decode().rstrip('=')
def jwt(role,sub=None):
 h=enc(b'{"alg":"HS256","typ":"JWT"}'); p=enc(json.dumps(dict(role=role,exp=int(time.time())+7200,**({'sub':sub} if sub else {}))).encode())
 return h+'.'+p+'.'+enc(hmac.new(secret.encode(),(h+'.'+p).encode(),hashlib.sha256).digest())
pw=secrets.token_urlsafe(24)
sql("alter role authenticator password '"+pw+"';")
env=dict(os.environ,PGRST_DB_URI='postgres://authenticator:'+pw+'@127.0.0.1:5432/postgres',PGRST_JWT_SECRET=secret,
 PGRST_DB_SCHEMAS='public',PGRST_DB_ANON_ROLE='anon',TEST_JWT_SECRET=secret,TEST_SERVICE_JWT=jwt('service_role','00000000-0000-0000-0000-000000000000'))
stage=tmp/'fixture'; (stage/'_shared').mkdir(parents=True,exist_ok=True)
for f in (root/'supabase/functions/_shared').glob('furgo-ai-*.ts'): shutil.copy2(f,stage/'_shared'/f.name)
shutil.copy2(stage/'_shared/furgo-ai-handler.ts',stage/'_shared/furgo-ai-handler-original.ts')
shim=(root/'supabase/tests/edge-runtime-main/test-handler.ts').read_text().replace('file:///original/_shared/furgo-ai-handler.ts','./furgo-ai-handler-original.ts').replace('file:///repo/_shared/','./')
(stage/'_shared/furgo-ai-handler.ts').write_text(shim)
for n in ['pet-assistant-chat','ai-nutritionist-chat']:
 (stage/n).mkdir(exist_ok=True); shutil.copy2(root/'supabase/functions'/n/'index.ts',stage/n/'index.ts')
gateway=tmp/'gateway'; gateway.mkdir(exist_ok=True)
s=(root/'supabase/tests/edge-runtime-main/index.ts').read_text()
a=s.index('  if (url.pathname==="/auth/v1/user")'); b=s.index('  if (url.pathname.startsWith("/rest/v1/"))',a)
s=s[:a]+'''  if (url.pathname.startsWith("/auth/v1/")) {
    return await fetch("http://127.0.0.1:9999/"+url.pathname.slice(9)+url.search,{
      method:req.method,headers:req.headers,body:req.method==="GET"?undefined:await req.text()
    });
  }
'''+s[b:]
(gateway/'index.ts').write_text(s)
src=(root/'supabase/tests/furgo_ai_lifecycle_local.sql').read_text()
setup=src[src.index('begin;'):src.index('select set_config(\'life.receipt\'')]
setup=setup.replace("select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());","""select public.furgo_ai_configure('pet_assistant',1,'all',pg_temp.modes());
select public.furgo_ai_publish_consent('nutritionist','v1','Synthetic',null);
select public.furgo_ai_configure('nutritionist',1,'all',pg_temp.modes());""")
setup=setup.replace("select public.furgo_ai_activate_pricing('pet_assistant',2,1);","""select public.furgo_ai_activate_pricing('pet_assistant',2,1);
select public.furgo_ai_activate_pricing('nutritionist',2,1);""")
setup=setup.replace("select public.furgo_ai_set_consent('pet_assistant','v1',true,true);","""select public.furgo_ai_set_consent('pet_assistant','v1',true,true);
select public.furgo_ai_set_consent('nutritionist','v1',true,true);""")
password=secrets.token_urlsafe(18)
setup+="""insert into furgo_ai.energy_wallets(user_id,service_id,balance) values ('93000000-0000-4000-8000-000000000001','nutritionist',1000) on conflict(user_id,service_id) do update set balance=1000;
update auth.users set encrypted_password=extensions.crypt('"""+password+"""',extensions.gen_salt('bf')),aud='authenticated',role='authenticated',instance_id='00000000-0000-0000-0000-000000000000' where id in ('93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000003');
commit;"""
sql(setup)
# Read-only source migrations from main, applied only to this disposable database.
original=pathlib.Path('/Users/CKdesign/Desktop/FURGO/Furgo Web App/supabase/migrations')
for name in ['0142_version_favorites.sql','0143_prepare_customer_documents.sql','0145_delete_pet_with_care.sql']:
 sql((original/name).read_text())
 print('Disposable synchronization dependency applied:',name,flush=True)
sql((tmp/'portal-seed.sql').read_text())
sql("update auth.users set created_at=coalesce(created_at,now()),updated_at=now() where id in ('93000000-0000-4000-8000-000000000001','93000000-0000-4000-8000-000000000003');")
for name in [rest,edge]:
 if docker('ps','-a','--filter','name=^/'+name+'$','--format','{{.Names}}'): raise RuntimeError('Container name conflict')
try:
 docker('run','-d','--pull=never','--network','container:'+db,'--name',rest,*sum((['-e',k] for k in ['PGRST_DB_URI','PGRST_JWT_SECRET','PGRST_DB_SCHEMAS','PGRST_DB_ANON_ROLE']),[]),'public.ecr.aws/supabase/postgrest:v16.6',env=env)
 docker('run','-d','--pull=never','--network','container:'+db,'--name',edge,'-e','TEST_JWT_SECRET','-e','TEST_SERVICE_JWT','-v',str(stage)+':/repo:ro','-v',str(gateway)+':/main:ro','public.ecr.aws/supabase/edge-runtime:v1.80.0','start','--main-service','/main','--ip','127.0.0.1','--port','9000',env=env)
 time.sleep(4)
 sdk=tmp/'node_modules/@supabase/supabase-js/dist/umd/supabase.js'
 anon=jwt('anon')
 class Handler(BaseHTTPRequestHandler):
  protocol_version='HTTP/1.1'
  def log_message(self,*a): pass
  def do_GET(self): self.handle_req()
  def do_POST(self): self.handle_req()
  def do_PATCH(self): self.handle_req()
  def do_DELETE(self): self.handle_req()
  def do_OPTIONS(self): self.handle_req()
  def handle_req(self):
   path=urllib.parse.urlsplit(self.path).path
   port=next((p for prefix,p in [('/auth/v1/',9999),('/rest/v1/',3000),('/functions/v1/',9000)] if path.startswith(prefix)),None)
   if port:
    target=self.path
    if port==9999: target=target.replace('/auth/v1/','/',1)
    if port==3000: target=target.replace('/rest/v1/','/',1)
    if port==9000: target=target.replace('/functions/v1/','/',1)
    body=self.rfile.read(int(self.headers.get('Content-Length','0')))
    headers={k:v for k,v in self.headers.items() if k.lower() not in ('host','connection','content-length','accept-encoding')}
    headers.update({'Host':'127.0.0.1','Connection':'close','Content-Length':str(len(body))})
    raw=(self.command+' '+target+' HTTP/1.0\r\n'+''.join(k+': '+v+'\r\n' for k,v in headers.items())+'\r\n').encode()+body
    proc=subprocess.Popen(['docker','exec','-i',db,'bash','-c',f'exec 3<>/dev/tcp/127.0.0.1/{port}; cat >&3; cat <&3'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
    try:
     proc.stdin.write(raw); proc.stdin.close()
     self.close_connection=True
     while True:
      data=os.read(proc.stdout.fileno(),65536)
      if not data: break
      self.connection.sendall(data)
    except (BrokenPipeError,ConnectionResetError): pass
    finally: proc.terminate(); proc.wait()
    return
   if path=='/__sdk.js': data=sdk.read_bytes(); typ='application/javascript'
   elif path=='/__login':
    data=b'<script src="/__sdk.js"></script><p>Local test login</p>'; typ='text/html'
   elif path=='/js/supabase.js':
    data=("export const supabase=window.supabase.createClient(location.origin,"+json.dumps(anon)+",{auth:{persistSession:true,autoRefreshToken:true}}); export function toMalaysianE164(){throw Error('unused in fixture')}").encode(); typ='application/javascript'
   else:
    f=(root/('index.html' if path=='/' else path.lstrip('/'))).resolve()
    if not f.is_relative_to(root) or not f.is_file() or any(part.startswith('.') for part in f.relative_to(root).parts) or path.startswith('/supabase/'): self.send_error(404); return
    data=f.read_bytes(); typ='text/html' if f.suffix=='.html' else 'application/javascript' if f.suffix in ('.js','.mjs') else 'text/css' if f.suffix=='.css' else 'application/octet-stream'
    if path=='/': data=data.replace(b'<head>',b'<head><script src="/__sdk.js"></script>',1)
   self.send_response(200); self.send_header('Content-Type',typ); self.send_header('Content-Length',str(len(data))); self.end_headers()
   try: self.wfile.write(data)
   except (BrokenPipeError,ConnectionResetError): pass
 server=ThreadingHTTPServer(('127.0.0.1',18743),Handler)
 # The synthetic login is passed only to the local browser child environment.
 childenv=dict(os.environ,FURGO_LOCAL_PASSWORD=password,FURGO_LOCAL_URL='http://127.0.0.1:18743',
  FURGO_PLAYWRIGHT_PATH=os.environ['FURGO_PLAYWRIGHT_PATH'])
 print('Connected local server ready',flush=True)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 while True:
  time.sleep(1)
  flag=tmp/'run-browser'
  if flag.exists():
   flag.unlink()
   r=subprocess.run(['node',str(root/'supabase/tests/furgo_ai_connected_browser.cjs')],env=childenv)
   print('Browser exit',r.returncode,flush=True)
except KeyboardInterrupt: pass
finally:
 for n in [edge,rest,auth,db]: docker('rm','-fv',n,check=False)
 docker('network','rm',net,check=False)
