import pathlib,json,hashlib,base64,tarfile
R=pathlib.Path(__file__).resolve().parents[2];root=pathlib.Path('/Users/CKdesign/.npm/_cacache')
idx=root/'index-v5/e7/a5/6bcb7b8edbe9283795879d8ee0d31d1573b02484164e773ba706dea0fc16'
x=json.loads(idx.read_text().strip().split('\t')[-1]);h=base64.b64decode(x['integrity'].split('-',1)[1]).hex();blob=root/'content-v2/sha512'/h[:2]/h[2:4]/h[4:];data=blob.read_bytes();assert 'sha512-'+base64.b64encode(hashlib.sha512(data).digest()).decode()==x['integrity']
pkg=json.loads(data)['versions']['0.0.47'];tgz=pathlib.Path('/private/tmp/furgo-wp06-magick/magick-wasm-0.0.47.tgz');b=tgz.read_bytes();sri='sha512-'+base64.b64encode(hashlib.sha512(b).digest()).decode();assert sri==pkg['dist']['integrity']=='sha512-RaFsyqRNx2o6RfLEVdYLoj9HbEG3vO0boZjQoVPBvk4O8rQPjXzeh54ttLDW8RfTj9WGYshtCccs0D+khPsYGQ==';assert hashlib.sha1(b).hexdigest()==pkg['dist']['shasum']
cache=R/'supabase/tests/wp043b/image-deps/magick-wasm-0.0.47';checked={}
with tarfile.open(tgz) as t:
 for item in t.getmembers():
  if item.isfile():
   rel=pathlib.Path(item.name).relative_to('package');raw=t.extractfile(item).read();assert (cache/rel).read_bytes()==raw,str(rel);checked[str(rel)]=hashlib.sha256(raw).hexdigest()
out={'package':pkg['name'],'version':pkg['version'],'tarball_integrity':sri,'tarball_sha1':hashlib.sha1(b).hexdigest(),'cached_registry_recorded_time':x['time'],'cached_registry_metadata_integrity':x['integrity'],'extracted_files_match_tarball':checked,'network_requests':0}
pathlib.Path('/tmp/wp06c1-integrity.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps(out,indent=2))
