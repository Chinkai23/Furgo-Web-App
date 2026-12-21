"""Offline ESZIP reproducibility/asset acceptance using the CLI's versioned Docker build command.
This is not a hosted deploy or a replacement for actual CLI local-serve acceptance.
"""
import pathlib,subprocess,shutil,json,hashlib,gzip,time
R=pathlib.Path(__file__).resolve().parents[2]
D=pathlib.Path('/tmp/furgo-wp06c3');IMAGE='public.ecr.aws/supabase/edge-runtime:v1.80.0'
def sha(b):return hashlib.sha256(b).hexdigest()
rows=[]
for name in ['clean-a','clean-b','missing','invalid']:
 root=D/name;assert not root.exists(), 'Do not overwrite prior evidence'
 f=root/'supabase/functions';f.mkdir(parents=True)
 for n in ['_shared','furgo-ai-image']:shutil.copytree(R/'supabase/functions'/n,f/n)
 (f/'packaging-acceptance').mkdir();(f/'packaging-acceptance/index.ts').write_text((R/'supabase/tests/furgo_wp06c3_acceptance.ts').read_text().replace("'../functions/","'../"))
 if name=='missing':(f/'furgo-ai-image/magick.wasm').unlink()
 if name=='invalid':(f/'furgo-ai-image/magick.wasm').write_bytes(b'INVALID WASM')
 out=root/'artifacts';out.mkdir()
 for target in (['furgo-ai-image','packaging-acceptance'] if name in ['clean-a','clean-b'] else ['packaging-acceptance']):
  cmd=['docker','run','--rm','--pull=never','--network','none','--memory','512m','--memory-swap','512m','--cpus','2','-v',str(f)+':/home/deno/functions:ro','-v',str(out)+':/out','-w','/home/deno',IMAGE,'bundle','--entrypoint','/home/deno/functions/'+target+'/index.ts','--output','/out/'+target+'.eszip','--static','/home/deno/functions/furgo-ai-image/magick.wasm','--disable-module-cache','--checksum','sha256','--timeout','30']
  t=time.monotonic();p=subprocess.run(cmd,capture_output=True,text=True,timeout=45);row={'build':name,'target':target,'exit':p.returncode,'durationSeconds':time.monotonic()-t,'stdout':p.stdout,'stderr':p.stderr,'command':cmd}
  file=out/(target+'.eszip')
  if file.exists():
   b=file.read_bytes();z=gzip.compress(b,mtime=0);(out/(target+'.eszip.gz')).write_bytes(z);asset=(f/'furgo-ai-image/magick.wasm');raw=asset.read_bytes() if asset.exists() else None
   row.update({'bytes':len(b),'sha256':sha(b),'gzipBytes':len(z),'gzipSha256':sha(z),'assetBytes':len(raw) if raw else 0,'assetSha256':sha(raw) if raw else None,'exactAssetOccurrences':b.count(raw) if raw else 0})
  rows.append(row);(D/'bundle-results.json').write_text(json.dumps({'rows':rows},indent=2)+'\n')
  assert p.returncode==0 or name=='missing',p.stderr
for target in ['furgo-ai-image','packaging-acceptance']:
 a=(D/'clean-a/artifacts'/ (target+'.eszip')).read_bytes();b=(D/'clean-b/artifacts'/ (target+'.eszip')).read_bytes();assert a==b,'Build not byte reproducible'
print(json.dumps([{k:r.get(k) for k in ['build','target','exit','bytes','gzipBytes','exactAssetOccurrences']}for r in rows],indent=2))
