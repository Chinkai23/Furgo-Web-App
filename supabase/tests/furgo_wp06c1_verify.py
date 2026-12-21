"""Independent native decode/pixel checks plus a separate JPEG marker inspection."""
import pathlib,json,hashlib,math,sys
D=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/furgo-wp06c1');P=pathlib.Path('/tmp')
inputs={x['file']:x for x in json.load(open(P/'wp06c1-input-inspection.json'))};manifest=json.load(open(D/'fixtures/manifest.json'));results=[]
def markers(b):
 assert b[:2]==b'\xff\xd8' and b[-2:]==b'\xff\xd9';p=2;out=[]
 while p<len(b):
  assert b[p]==255
  m=b[p+1];n=int.from_bytes(b[p+2:p+4],'big');assert n>=2 and p+2+n<=len(b);out.append(m)
  if m==218:break
  p+=2+n
 return out
for runtime in ['node','edge']:
 reported={x['name']:x for x in json.load(open(P/('wp06c1-'+runtime+'.json')))['rows']};native={x['file']:x for x in json.load(open(P/('wp06c1-'+runtime+'-inspection.json')))}
 for x in manifest:
  before=inputs[x['file']];after=native[x['name']+'.jpg'];r=reported[x['name']];b=(D/runtime/(x['name']+'.jpg')).read_bytes();w,h=x['width'],x['height']
  assert before['width']==w and before['height']==h
  if x['orientation']!=1:assert before['properties']['Orientation']==x['orientation']
  if x['orientation'] in [6,8]:w,h=h,w
  scale=min(1,1280/max(w,h));expected=[math.floor(w*scale+.5),math.floor(h*scale+.5)]
  assert [after['width'],after['height']]==expected==[r['outputWidth'],r['outputHeight']]
  assert max(expected)<=1280 and max(expected)<=max(w,h)
  assert abs(expected[0]-w*scale)<=.5 and abs(expected[1]-h*scale)<=.5
  assert after['type']=='public.jpeg' and r['contentType']=='image/jpeg' and len(b)==r['outputBytes']
  assert not any(k in after['properties'] for k in ['{Exif}','{GPS}','{TIFF}','{PNG}','{IPTC}','{XMP}','Orientation','HasAlpha'])
  ms=markers(b);assert not any(0xe1<=m<=0xef or m==0xfe for m in ms),ms
  assert b'SYNTHETIC_PRIVATE' not in b
  order={6:[2,0,3,1],8:[1,3,0,2]}.get(x['orientation'],[0,1,2,3]);expectedpx=[before['quadrantRGB'][i] for i in order]
  assert all(abs(a-b)<=4 for p,q in zip(after['quadrantRGB'],expectedpx) for a,b in zip(p,q)),(runtime,x['name'],after['quadrantRGB'],expectedpx)
  results.append({'runtime':runtime,'fixture':x['name'],'independentDecode':True,'orientationPixelsVerified':True,'dimensionAndAspectVerified':True,'noEnlargement':True,'metadataMarkersRemoved':True,'outputBytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'nativeQuadrantRGB':after['quadrantRGB'],'jpegMarkers':[hex(m) for m in ms]})
for name in ['orientation6.jpg','orientation8.jpg','gps_exif_xmp.jpg']:
 assert inputs[name]['properties']['{GPS}'] and inputs[name]['properties']['{Exif}']
assert b'SYNTHETIC_PRIVATE_XMP' in (D/'fixtures/gps_exif_xmp.jpg').read_bytes()
assert b'SYNTHETIC_PRIVATE_COMMENT' in (D/'fixtures/png_metadata.png').read_bytes()
assert b'SYNTHETIC_PRIVATE_XMP' in (D/'fixtures/png_metadata.png').read_bytes()
assert inputs['transparent.png']['properties']['HasAlpha'] is True
for x in manifest:assert (D/'node'/(x['name']+'.jpg')).read_bytes()==(D/'edge'/(x['name']+'.jpg')).read_bytes()
out={'passed':True,'fixtureCount':10,'actualProcessingCases':20,'nodeEdgeEncodedBytesIdentical':True,'independentInspector':'macOS ImageIO/CoreGraphics native decoder plus Python JPEG-marker parser; no Magick inspection used','results':results};(P/'wp06c1-independent.json').write_text(json.dumps(out,indent=2)+'\n');print('PASS: 20 independently decoded/inspected outputs; orientation landmarks, metadata, alpha, dimensions, bytes; Node/Edge byte-identical')
