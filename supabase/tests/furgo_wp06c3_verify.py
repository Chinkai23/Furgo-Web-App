"""Reuse C1 native/pixel acceptance for actual CLI-produced JPEG outputs."""
import pathlib,json,hashlib,math
D=pathlib.Path('/tmp/furgo-wp06c3');inputs={x['file']:x for x in json.loads((D/'input-inspection.json').read_text())};native={x['file']:x for x in json.loads((D/'output-inspection.json').read_text())};rows=json.loads((D/'cli-results.json').read_text())['rows'];out=[]
for r in rows:
 assert r['status']==200;rbytes=(D/'cli-output'/(r['name']+'.jpg')).read_bytes();before=inputs[r['file']];after=native[r['name']+'.jpg'];w,h=r['width'],r['height']
 if r['orientation'] in [6,8]:w,h=h,w
 scale=min(1,1280/max(w,h));dims=[max(1,math.floor(w*scale+.5)),max(1,math.floor(h*scale+.5))]
 assert [after['width'],after['height']]==dims==[int(r['headers']['x-width']),int(r['headers']['x-height'])]
 assert max(dims)<=1280 and max(dims)<=max(w,h)
 assert r['headers']['content-type']=='image/jpeg' and after['type']=='public.jpeg' and len(rbytes)==r['outputBytes']
 assert hashlib.sha256(rbytes).hexdigest()==r['headers']['x-sha256']
 assert not any(k in after['properties'] for k in ['{Exif}','{GPS}','{TIFF}','{PNG}','{IPTC}','{XMP}','Orientation','HasAlpha'])
 assert rbytes[:2]==b'\xff\xd8' and rbytes[-2:]==b'\xff\xd9';p=2;markers=[]
 while p<len(rbytes):
  assert rbytes[p]==255;m=rbytes[p+1];size=int.from_bytes(rbytes[p+2:p+4],'big');assert size>=2 and p+2+size<=len(rbytes);markers.append(m)
  if m==218:break
  p+=2+size
 assert not any(0xe1<=m<=0xef or m==0xfe for m in markers)
 assert b'SYNTHETIC_PRIVATE' not in rbytes
 order={6:[2,0,3,1],8:[1,3,0,2]}.get(r['orientation'],[0,1,2,3]);expected=[before['quadrantRGB'][i] for i in order]
 assert all(abs(a-b)<=4 for p,q in zip(after['quadrantRGB'],expected) for a,b in zip(p,q)),r['name']
 out.append({'fixture':r['name'],'dimensions':dims,'outputBytes':len(rbytes),'sha256':hashlib.sha256(rbytes).hexdigest(),'orientationAndPixelsVerified':True,'nativeDecodingVerified':True,'metadataRemoved':True,'jpegMarkers':[hex(m)for m in markers]})
for name in ['orientation6.jpg','orientation8.jpg','gps_exif_xmp.jpg']:assert inputs[name]['properties']['{GPS}'] and inputs[name]['properties']['{Exif}']
assert inputs['transparent.png']['properties']['HasAlpha'] is True
assert b'SYNTHETIC_PRIVATE_XMP' in (D/'fixtures/gps_exif_xmp.jpg').read_bytes()
assert b'SYNTHETIC_PRIVATE_COMMENT' in (D/'fixtures/png_metadata.png').read_bytes()
(D/'independent-verification.json').write_text(json.dumps({'passed':True,'fixtureCount':len(out),'results':out},indent=2)+'\n');print('PASS: ten actual CLI outputs independently verified')
