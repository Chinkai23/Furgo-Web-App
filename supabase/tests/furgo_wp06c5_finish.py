"""Finalize C5 independent inspection and audit; never settles database records."""
import pathlib,json,hashlib,math,subprocess,tarfile,io,re
R=pathlib.Path(__file__).resolve().parents[2];S=R/'supabase';D=pathlib.Path('/tmp/furgo-wp06c5')
def digest(b):return hashlib.sha256(b).hexdigest()
def save(name,value):(S/('WP06C5_'+name+'.json')).write_text(json.dumps(value,indent=2)+'\n')
inputs=json.loads((D/'input-inspection.json').read_text());outputs=json.loads((D/'output-inspection.json').read_text());manifest=json.loads((D/'fixtures/manifest.json').read_text());rows=[]
def markers(b):
 assert b[:2]==b'\xff\xd8' and b[-2:]==b'\xff\xd9';p=2;out=[]
 while p<len(b):
  assert b[p]==255;m=b[p+1];n=int.from_bytes(b[p+2:p+4],'big');assert n>=2 and p+2+n<=len(b);out.append(m)
  if m==218:break
  p+=2+n
 return out
state=json.loads((D/'state.json').read_text())
for x,y,m in zip(inputs,outputs,manifest):
 original=(D/'fixtures'/x['file']).read_bytes();b=(D/'processed'/y['file']).read_bytes();assert digest(original)==m['sha256'];w,h=x['width'],x['height'];orientation=x['properties'].get('Orientation',1)
 if orientation==6:w,h=h,w
 scale=min(1,1280/max(w,h));expected=[math.floor(w*scale+.5),math.floor(h*scale+.5)];assert [y['width'],y['height']]==expected
 assert y['type']=='public.jpeg';assert not any(k in y['properties']for k in ['{Exif}','{GPS}','{TIFF}','{PNG}','{IPTC}','{XMP}','Orientation','HasAlpha'])
 ms=markers(b);assert not any(0xe1<=v<=0xef or v==0xfe for v in ms);assert b'SYNTHETIC_PRIVATE' not in b
 order=[2,0,3,1]if orientation==6 else[0,1,2,3];assert all(abs(a-b)<=4 for i,j in enumerate(order)for a,b in zip(y['quadrantRGB'][i],x['quadrantRGB'][j]))
 img=state['images'][y['file'][:-4]]
 # Stored trusted metadata is independent of the native decoder and actual retrieved bytes.
 q="select json_build_object('bytes',bytes,'sha256',sha256)from furgo_ai.image_writers where attachment_id='"+img['id']+"'"
 writer=json.loads(subprocess.check_output(['docker','exec','furgo-wp069-accept-c5-db','psql','-XAtq','-U','supabase_admin','-d','postgres','-c',q],text=True));assert writer['bytes']==len(b)==img['reserved_bytes'];assert writer['sha256']==digest(b)
 code="import{readFileSync}from'node:fs';import{inspectImage}from'./supabase/functions/_shared/furgo-ai-image-processing.ts';import{validateProcessedMetadata}from'./supabase/functions/_shared/furgo-ai-image-tokens.ts';const x=inspectImage(readFileSync(process.argv[1]));validateProcessedMetadata({width:x.width,height:x.height,contentType:x.kind==='jpeg'?'image/jpeg':'invalid'});console.log(JSON.stringify(x));"
 reported=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,str(D/'processed'/y['file'])],cwd=R,text=True));assert [reported['width'],reported['height']]==expected
 rows.append({'input':x['file'],'output':y['file'],'inputDimensions':[x['width'],x['height']],'outputDimensions':expected,'inputBytes':len(original),'outputBytes':len(b),'outputSha256':digest(b),'orientation':orientation,'nativeDecode':True,'orientationPixelsVerified':True,'metadataRemoved':True,'alphaWhiteCompositeVerified':x['file']=='transparent.png','trustedMetadataMatches':True,'jpegMarkers':[hex(v)for v in ms]})
assert inputs[0]['properties']['{GPS}'] and inputs[0]['properties']['{Exif}'];assert inputs[1]['properties']['HasAlpha'];assert b'SYNTHETIC_PRIVATE_XMP'in(D/'fixtures/png_metadata.png').read_bytes()
save('INDEPENDENT_PROCESSING',{'inspector':'Accepted macOS ImageIO/CoreGraphics native decoder plus independent JPEG marker parser','rows':rows})
save('INPUT_INSPECTION',inputs);save('OUTPUT_INSPECTION',outputs)
raw=subprocess.check_output(['docker','cp','furgo-wp069-accept-c5-storage:/tmp/furgo-storage-test','-']);backend=[]
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:*')as t:
 for item in t.getmembers():
  if item.isfile():b=t.extractfile(item).read();backend.append({'file':item.name,'bytes':len(b),'sha256':digest(b)})
assert not backend;save('BACKEND_MANIFEST',backend)
secrets=list(json.loads((D/'private.json').read_text()).values())
for actor in state['actors'].values():
 for k,v in actor.items():
  if any(t in k.lower()for t in ['token','password','secret'])and isinstance(v,str):secrets.append(v)
logs={}
for name in ['furgo-wp06c5-edge','furgo-wp06c5-exec-edge','furgo-wp06c5-interrupt-edge']:
 p=subprocess.run(['docker','logs',name],capture_output=True,text=True);value=p.stdout+p.stderr
 for secret in secrets:
  if len(secret)>8:value=value.replace(secret,'[REDACTED]')
 value=re.sub(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+','[REDACTED_JWT]',value)
 value=re.sub(r'https?://[^\s"<>]+','[REDACTED_URL]',value)
 assert 'data:image/'not in value
 logs[name]=value
assert 'memory limit reached'in logs['furgo-wp06c5-interrupt-edge'];save('RUNTIME_LOGS',logs)
print(json.dumps({'independentCases':len(rows),'backendFiles':len(backend),'logsCaptured':len(logs)}))
