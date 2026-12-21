"""Bounded offline probes; results persist in the integration worktree after each case."""
import subprocess,json,pathlib,time,threading
R=pathlib.Path(__file__).resolve().parents[2];D=pathlib.Path('/tmp/furgo-wp06c2');OUT=R/'supabase/WP06C2_EDGE_RESULTS.json'
CODE="""const fs=require('node:fs');let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',async()=>{const x=JSON.parse(s);const t=performance.now();try{const headers={'x-c2-worker':x.tag||'warm','content-type':x.mime||'image/jpeg'};if(x.length!==undefined)headers['content-length']=x.length;let body=x.fixture?fs.readFileSync('/qa/fixtures/'+x.fixture):undefined;if(x.chunked&&body){const b=body;let p=0;body=new ReadableStream({async pull(c){if(p>=b.length){c.close();return}await new Promise(r=>setTimeout(r,5));const n=Math.min(p+65536,b.length);c.enqueue(b.subarray(p,n));p=n}})}const r=await fetch('http://127.0.0.1:9100'+x.path,{method:body?'POST':'GET',headers,body,duplex:body?'half':undefined,signal:AbortSignal.timeout(20000)});const text=await r.text();let data;try{data=JSON.parse(text)}catch{data={nonJson:true}}console.log(JSON.stringify({status:r.status,data,elapsedMs:performance.now()-t}));}catch(e){console.log(JSON.stringify({transportError:e.message,elapsedMs:performance.now()-t}));}});"""
def probe(x):
 p=subprocess.run(['docker','exec','-i','furgo-wp06c2-probe','node','-e',CODE],input=json.dumps(x),text=True,capture_output=True,timeout=25)
 if p.returncode:return {'execExit':p.returncode,'stderr':p.stderr[-300:]}
 return json.loads(p.stdout)
def metrics():
 x=probe({'path':'/metrics'});return x.get('data',x)
report={'runtime':'edge-runtime:v1.80.0','limits':{'workerMemoryMb':256,'workerCpuMs':2000,'workerWallMs':150000,'containerMemoryMiB':768,'containerCpus':2,'allocationCheckMs':100},'validation':[],'resources':[],'repeated':[],'concurrency':[]};save=lambda:OUT.write_text(json.dumps(report,indent=2)+'\n')
# Read-only startup check before creating a user worker.
report['health']=probe({'path':'/health'});save()
manifest=json.loads((D/'fixtures/manifest.json').read_text())
for x in manifest['malformed']:
 y=probe({'path':'/process','fixture':x['file'],'tag':'warm','mime':'image/heic' if x['name']=='mime_spoof_valid_png' else 'image/jpeg'});report['validation'].append({**x,**y,'metricsAfter':metrics()});save();print('validation',x['name'],y.get('status'),flush=True)
report['validationWorkerAfter']=metrics();report['validationCleanup']=probe({'path':'/cleanup'});save()
for x in manifest['resources']:
 y=probe({'path':'/process','fixture':x['file'],'tag':'cold0'});report['resources'].append({**x,**y,'metricsAfter':metrics()});save();print('resource',x['name'],y.get('status'),flush=True);probe({'path':'/cleanup'})
for n in range(5):
 y=probe({'path':'/process','fixture':manifest['resources'][0]['file'],'tag':'warm'});report['repeated'].append({'iteration':n+1,**y,'metricsAfter':metrics()});save();print('repeat',n+1,y.get('status'),flush=True)
# Preparation of three already processed images, with the same warm-worker WASM state.
report['triple']=probe({'path':'/process?kind=triple','tag':'warm'});report['triple']['metricsAfter']=metrics();save();probe({'path':'/cleanup'})
# Delayed transfer keeps the production admission slot held while a second upload arrives.
def concurrent(requests):
 results=[None]*len(requests);threads=[]
 for i,x in enumerate(requests):
  thread=threading.Thread(target=lambda i=i,x=x:results.__setitem__(i,probe(x)));threads.append(thread);thread.start()
 for thread in threads:thread.join(26)
 return results
report['concurrency'].append({'case':'same_worker_two_uploads','results':concurrent([{'path':'/process?hold=1','fixture':'small.png','tag':'pair1','chunked':True}]*2),'metricsAfter':metrics()});save();probe({'path':'/cleanup'})
report['concurrency'].append({'case':'two_bounded_workers','results':concurrent([{'path':'/process','fixture':manifest['resources'][0]['file'],'tag':'pair1'},{'path':'/process','fixture':manifest['resources'][0]['file'],'tag':'pair2'}]),'metricsAfter':metrics()});save();probe({'path':'/cleanup'})
report['memoryFence64']=probe({'path':'/process','fixture':'small.png','tag':'fence'});report['memoryFence64']['metricsAfter']=metrics();save();probe({'path':'/cleanup'})
report['wallFence1500']=probe({'path':'/process?kind=delay','tag':'wall'});save();probe({'path':'/cleanup'})
report['complete']=True;save();print('Completed actual isolated user-worker probes',flush=True)
