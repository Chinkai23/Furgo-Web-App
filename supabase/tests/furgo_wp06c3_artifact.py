"""Source-free ESZIP user-worker acceptance. Run after furgo_wp06c3_packaging.py.
A diagnostic main worker is only the supervisor; production code lives in ESZIP.
"""
import pathlib,subprocess,json,shutil
R=pathlib.Path(__file__).resolve().parents[2];D=pathlib.Path('/tmp/furgo-wp06c3');stage=D/'artifact-reproduction';assert not stage.exists(),'Preserve previous audit results'
(stage/'artifacts').mkdir(parents=True);(stage/'main').mkdir();shutil.copyfile(R/'supabase/tests/furgo_wp06c3_bundle_main.mjs',stage/'main/index.ts')
for k in ['clean-a','missing','invalid']:shutil.copyfile(D/k/'artifacts/packaging-acceptance.eszip',stage/'artifacts'/(k+'.eszip'))
shutil.copyfile(D/'clean-a/artifacts/furgo-ai-image.eszip',stage/'artifacts/production.eszip')
def run(a):return subprocess.check_output(a,text=True,timeout=30).strip()
name='furgo-wp06c3-artifact-reproduction';probe=name+'-probe'
run(['docker','run','-d','--pull=never','--name',name,'--network','none','--memory','512m','--memory-swap','512m','--cpus','2','-v',str(stage/'artifacts')+':/artifacts:ro','-v',str(stage/'main')+':/main:ro','public.ecr.aws/supabase/edge-runtime:v1.80.0','start','--main-service','/main','--port','9100'])
try:
 run(['docker','run','-d','--pull=never','--name',probe,'--network','container:'+name,'--memory','128m','--cpus','1','-v',str(D/'fixtures')+':/fixtures:ro','--entrypoint','node','public.ecr.aws/supabase/storage-api:v1.103.0','-e','setInterval(()=>{},10000)'])
 code="""const fs=require('fs');(async()=>{const rows=[];for(const kind of ['clean-a','missing','invalid'])for(let i=0;i<2;i++){const r=await fetch('http://127.0.0.1:9100/'+kind,{method:'POST',body:fs.readFileSync('/fixtures/small.jpg')});rows.push({kind,status:r.status,headers:Object.fromEntries(r.headers),bytes:(await r.arrayBuffer()).byteLength});}console.log(JSON.stringify(rows))})()"""
 rows=json.loads(run(['docker','exec',probe,'node','-e',code]));assert all(r['status']==(200 if r['kind']=='clean-a' else 400)for r in rows);(stage/'results.json').write_text(json.dumps(rows,indent=2)+'\n')
finally:
 for n in [probe,name]:subprocess.run(['docker','stop',n],capture_output=True,timeout=25,check=True)
