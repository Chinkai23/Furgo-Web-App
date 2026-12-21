"""Read-only preservation of the separate C4 interrupted registration and its backend."""
import pathlib,subprocess,json,hashlib,tarfile,io,time
R=pathlib.Path(__file__).resolve().parents[2];S=R/'supabase';db='furgo-wp069-accept-c4-db';storage='furgo-wp069-accept-c4-storage'
def run(a,**k):return subprocess.check_output(a,**k)
was=run(['docker','inspect','--format','{{.State.Running}}',db],text=True).strip()=='true'
try:
 if not was:run(['docker','start',db])
 q="begin read only;select jsonb_build_object('attachments',(select jsonb_agg(to_jsonb(a))from furgo_ai.image_attachments a join furgo_ai.image_upload_attempts u on u.attachment_id=a.id where u.state<>'settled'),'attempts',(select jsonb_agg(to_jsonb(u))from furgo_ai.image_upload_attempts u where u.state<>'settled'),'capacity',(select to_jsonb(c)from furgo_ai.image_capacity c));commit;"
 for i in range(30):
  p=subprocess.run(['docker','exec',db,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres','-c',q],capture_output=True,text=True)
  if not p.returncode:break
  time.sleep(.2)
 assert p.returncode==0,p.stderr;value=json.loads(p.stdout.strip());expected=json.loads((S/'WP06C4_UNRESOLVED_SNAPSHOT.json').read_text());assert value==expected;assert value['capacity']['reserved_bytes']==372
finally:
 if not was:run(['docker','stop',db])
raw=run(['docker','cp',storage+':/tmp/furgo-storage-test','-']);manifest=[]
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:*')as t:
 for x in t.getmembers():
  if x.isfile():b=t.extractfile(x).read();manifest.append({'file':x.name,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()})
manifest.sort(key=lambda x:x['file']);assert manifest==json.loads((S/'WP06C4_BACKEND_MANIFEST.json').read_text());out={'pendingReservedBytes':372,'snapshotMatchesC4':True,'backendManifestMatchesC4':True,'C4EvidenceFileSha256':hashlib.sha256((S/'WP06C4_UNRESOLVED_SNAPSHOT.json').read_bytes()).hexdigest(),'originalDatabaseRunningStateRestored':True,'storageNotStarted':True,'forceSettlementOrRelease':False};(S/'WP06C5_C4_PRESERVATION.json').write_text(json.dumps(out,indent=2)+'\n');print('C4 pending 372 bytes and empty backend preserved unchanged')
