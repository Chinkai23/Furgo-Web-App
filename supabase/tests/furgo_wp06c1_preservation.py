import subprocess,pathlib,json,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
def run(args,stdin=None):
 p=subprocess.run(args,input=stdin,text=True,capture_output=True)
 if p.returncode:raise RuntimeError(p.stderr[-1800:])
 return p.stdout.strip()
def sql(db,q):return run(['docker','exec','-i',db,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],q)
base=json.load(open('/private/tmp/wp06_final_before.json'))['quarantines'];expected=json.load(open(ROOT/'supabase/WP06B_FINAL_QUARANTINE_PRESERVATION.json'))
q="""begin read only;select jsonb_build_object('capacity',(select to_jsonb(c) from furgo_ai.image_capacity c),'attempts',(select jsonb_agg(to_jsonb(t) order by attachment_id) from furgo_ai.image_upload_attempts t),'cleanup',(select jsonb_agg(to_jsonb(t) order by attachment_id) from furgo_ai.image_cleanup_queue t),'objects',(select jsonb_agg(to_jsonb(o) order by name) from storage.objects o where bucket_id='furgo-ai-images'));commit;"""
manifest=pathlib.Path('/private/tmp/wp069_hash.cjs').read_text();out={}
for key,db,st in [('A','furgo-wp01-db-b1430001','furgo-b143-storage'),('B2','furgo-wp068b1-db-repro','furgo-wp068b2-storage'),('C','furgo-wp068c-db','furgo-wp068c-storage'),('A9','furgo-wp069-db','furgo-wp069-storage')]:
 d=sql(db,q);b=run(['docker','exec',st,'node','-e',manifest]);assert d==base[key]['database'];assert b==base[key]['backend'];n=json.loads(d)['capacity']['reserved_bytes'];assert n==expected[key]['reserved_bytes']
 out[key]={'reserved_bytes':n,'byte_identical':True,'database_snapshot_sha256':hashlib.sha256(d.encode()).hexdigest(),'backend_manifest_sha256':hashlib.sha256(b.encode()).hexdigest()}
 assert out[key]==expected[key]
pathlib.Path('/tmp/wp06c1-quarantines.json').write_text(json.dumps(out,indent=2)+'\n');print('All four quarantine lifecycle snapshots and backend manifests match byte-identically.')
