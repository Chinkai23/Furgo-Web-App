"""Read-only logical snapshots; copy backend files without starting Storage services."""
import pathlib,subprocess,json,hashlib,tarfile,io,time
R=pathlib.Path(__file__).resolve().parents[2];expected=json.loads((R/'supabase/WP06C1_QUARANTINE_PRESERVATION.json').read_text());out={}
def run(args,**kw):return subprocess.run(args,capture_output=True,check=True,timeout=30,**kw)
query="""begin read only;select jsonb_build_object('capacity',(select to_jsonb(c) from furgo_ai.image_capacity c),'attempts',(select jsonb_agg(to_jsonb(t) order by attachment_id) from furgo_ai.image_upload_attempts t),'cleanup',(select jsonb_agg(to_jsonb(t) order by attachment_id) from furgo_ai.image_cleanup_queue t),'objects',(select jsonb_agg(to_jsonb(o) order by name) from storage.objects o where bucket_id='furgo-ai-images'));commit;"""
for key,db,storage in [('A','furgo-wp01-db-b1430001','furgo-b143-storage'),('B2','furgo-wp068b1-db-repro','furgo-wp068b2-storage'),('C','furgo-wp068c-db','furgo-wp068c-storage'),('A9','furgo-wp069-db','furgo-wp069-storage')]:
 was=run(['docker','inspect','--format','{{.State.Running}}',db],text=True).stdout.strip()=='true'
 try:
  if not was:run(['docker','start',db],text=True)
  for n in range(12):
   p=subprocess.run(['docker','exec','-i',db,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],input=query,text=True,capture_output=True,timeout=5)
   if p.returncode==0:break
   time.sleep(.5)
  assert p.returncode==0,p.stderr[-500:];snapshot=p.stdout.strip();assert hashlib.sha256(snapshot.encode()).hexdigest()==expected[key]['database_snapshot_sha256'],key+' logical snapshot changed';reserved=json.loads(snapshot)['capacity']['reserved_bytes'];assert reserved==expected[key]['reserved_bytes']
 finally:
  if not was:run(['docker','stop',db],text=True)
 archive=run(['docker','cp',storage+':/tmp/furgo-storage-test','-']).stdout;files=[]
 with tarfile.open(fileobj=io.BytesIO(archive),mode='r:*')as tar:
  for item in tar.getmembers():
   if item.isfile():
    rel=pathlib.PurePosixPath(item.name).relative_to('furgo-storage-test');b=tar.extractfile(item).read();files.append({'file':'/tmp/furgo-storage-test/'+str(rel),'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()})
 canonical=run(['node','-e',"let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',()=>console.log(JSON.stringify(JSON.parse(s).sort((a,b)=>a.file.localeCompare(b.file)))));"],input=json.dumps(files),text=True).stdout.strip();backendHash=hashlib.sha256(canonical.encode()).hexdigest();assert backendHash==expected[key]['backend_manifest_sha256'],key+' backend manifest changed'
 out[key]={**expected[key],'byte_identical':True,'database_original_running_state_restored':True,'storage_service_not_started':True};(R/'supabase/WP06C2_QUARANTINE_PRESERVATION.json').write_text(json.dumps(out,indent=2)+'\n');print(key,reserved,'byte-identical',flush=True)
