#!/usr/bin/env python3
"""Pinned offline main-service diagnostic, not production packaging. init|run|stop."""
import subprocess,pathlib,json,base64,sys,shutil
ROOT=pathlib.Path(__file__).resolve().parents[2];stage=pathlib.Path('/tmp/furgo-wp06c1/runtime')
IMAGE='public.ecr.aws/supabase/edge-runtime:v1.80.0';EDGE='furgo-wp06c1-edge';PROBE='furgo-wp06c1-probe';NETWORK='furgo-wp06c1-internal'
def call(args):return subprocess.check_output(args,text=True).strip()
op=sys.argv[1] if len(sys.argv)==2 else ''
if op=='init':
 assert call(['docker','image','inspect','--format','{{.Id}}',IMAGE])=='sha256:67d7012508f07b252223480ab6b32586a320b29fa92cf8f814b0a85e247f504e'
 for name in [EDGE,PROBE]:assert not call(['docker','ps','-a','--filter','name=^/'+name+'$','--format','{{.Names}}']),'Will not replace existing diagnostic'
 stage.mkdir(parents=True,exist_ok=True);cache=ROOT/'supabase/tests/wp043b/image-deps/magick-wasm-0.0.47/dist'
 shutil.copy2(cache/'index.js',stage/'magick.js');shutil.copy2(cache/'x86/magick.wasm',stage/'magick.wasm');shutil.copy2(ROOT/'supabase/functions/_shared/furgo-ai-image-processing.ts',stage/'processor.ts')
 source=(ROOT/'supabase/tests/furgo_wp06c1_edge.ts').read_text().replace("'npm:@imagemagick/magick-wasm@0.0.47'","'./magick.js'").replace("'../functions/_shared/furgo-ai-image-processing.ts'","'./processor.ts'")
 (stage/'index.ts').write_text(source)
 call(['docker','network','create','--internal',NETWORK]);call(['docker','run','-d','--pull=never','--network',NETWORK,'--name',EDGE,'-v',str(stage)+':/main:ro',IMAGE,'start','--main-service','/main','--ip','0.0.0.0','--port','9100'])
 call(['docker','run','-d','--pull=never','--network','container:'+EDGE,'--name',PROBE,'--entrypoint','node','public.ecr.aws/supabase/storage-api:v1.103.0','-e','setInterval(()=>{},10000)']);print('Started isolated cached runtime and loopback probe')
elif op=='stop':
 call(['docker','stop',PROBE,EDGE]);print('Stopped diagnostic with data retained')
elif op=='run':
 D=pathlib.Path('/tmp/furgo-wp06c1');rows=[]
 code="""let s='';process.stdin.on('data',b=>s+=b);process.stdin.on('end',async()=>{try{const r=await fetch('http://127.0.0.1:9100',{method:'POST',body:Buffer.from(s,'base64'),signal:AbortSignal.timeout(45000)});console.log(JSON.stringify({status:r.status,contentType:r.headers.get('content-type'),measurement:r.headers.get('x-measurement'),body:Buffer.from(await r.arrayBuffer()).toString('base64')}));}catch(e){console.log(JSON.stringify({error:e.message}));}});"""
 for x in json.loads((D/'fixtures/manifest.json').read_text()):
  p=subprocess.run(['docker','exec','-i','furgo-wp06c1-probe','node','-e',code],input=base64.b64encode((D/'fixtures'/x['file']).read_bytes()).decode(),text=True,capture_output=True);assert p.returncode==0,p.stderr
  r=json.loads(p.stdout)
  if r.get('status')!=200:raise RuntimeError(str(r))
  assert r['contentType']=='image/jpeg';measurement=json.loads(r['measurement']);b=base64.b64decode(r['body']);(D/'edge'/(x['name']+'.jpg')).write_bytes(b);rows.append({**x,**measurement,'outputWidth':measurement['width'],'outputHeight':measurement['height'],'outputBytes':len(b),'contentType':r['contentType']});print(x['name'],measurement['width'],measurement['height'],len(b),flush=True)
 pathlib.Path('/tmp/wp06c1-edge.json').write_text(json.dumps({'runtime':'supabase/edge-runtime:v1.80.0','initialization':'actual Deno.readFile from read-only local diagnostic mount; not static deployment packaging','rows':rows},indent=2)+'\n')
else:raise SystemExit('init|run|stop')
