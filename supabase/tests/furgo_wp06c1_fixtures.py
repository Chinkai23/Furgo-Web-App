import pathlib,struct,zlib,subprocess,json,hashlib,sys
D=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/furgo-wp06c1')/'fixtures';D.mkdir(parents=True,exist_ok=True)
def chunk(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
def png(w,h,alpha=False,metadata=False):
 colors=[(230,30,30),(30,200,40),(30,60,230),(240,200,30)];rows=[]
 for y in range(h):
  row=bytearray([0])
  for x in range(w):
   q=(2 if y>=h//2 else 0)+(1 if x>=w//2 else 0);c=colors[q]
   row.extend(c)
   if alpha:row.append([0,128,255,255][q])
  rows.append(row)
 b=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6 if alpha else 2,0,0,0))
 if metadata:b+=chunk(b'tEXt',b'Comment\0SYNTHETIC_PRIVATE_COMMENT')+chunk(b'iTXt',b'XML:com.adobe.xmp\0\0\0\0\0<x:xmpmeta>SYNTHETIC_PRIVATE_XMP</x:xmpmeta>')
 return b+chunk(b'IDAT',zlib.compress(b''.join(rows),6))+chunk(b'IEND',b'')
def exif(orientation):
 # Valid little-endian TIFF with IFD0 orientation/description, Exif date and GPS latitude.
 desc=b'SYNTHETIC_PRIVATE_EXIF\0';date=b'2026:01:02 03:04:05\0';n=4;tail=8+2+12*n+4
 exifoff=tail+len(desc);gpsoff=exifoff+2+12+4+len(date);ratoff=gpsoff+2+24+4
 ent=lambda tag,typ,cnt,v:struct.pack('<HHI',tag,typ,cnt)+(struct.pack('<H',v)+b'\0\0' if typ==3 else struct.pack('<I',v))
 b=b'II*\0'+struct.pack('<I',8)+struct.pack('<H',n)+ent(0x112,3,1,orientation)+ent(0x10e,2,len(desc),tail)+ent(0x8769,4,1,exifoff)+ent(0x8825,4,1,gpsoff)+b'\0'*4+desc
 b+=struct.pack('<H',1)+ent(0x9003,2,len(date),exifoff+18)+b'\0'*4+date
 b+=struct.pack('<H',2)+struct.pack('<HHI',1,2,2)+b'N\0\0\0'+ent(2,5,3,ratoff)+b'\0'*4+struct.pack('<IIIIII',1,1,2,1,3,1)
 return b'Exif\0\0'+b
def segment(marker,data):return b'\xff'+bytes([marker])+struct.pack('>H',len(data)+2)+data
specs=[('landscape',2048,1024,'jpeg',1),('portrait',1024,2048,'jpeg',1),('square',1600,1600,'png',1),('small',320,200,'jpeg',1),('large',3000,2000,'png',1),('orientation6',1800,1200,'jpeg',6),('orientation8',1800,1200,'jpeg',8),('gps_exif_xmp',800,600,'jpeg',1),('transparent',600,400,'png',1),('png_metadata',900,600,'png',1)]
results=[]
for name,w,h,fmt,orient in specs:
 p=D/(name+'.png');p.write_bytes(png(w,h,name=='transparent',name=='png_metadata'))
 if fmt=='jpeg':
  j=D/(name+'.jpg');subprocess.run(['/usr/bin/sips','-s','format','jpeg',str(p),'--out',str(j)],check=True,capture_output=True);p.unlink();p=j
  if orient!=1 or name=='gps_exif_xmp':
   b=p.read_bytes();pos=2;clean=b[:2]
   while pos<len(b):
    marker=b[pos+1];size=int.from_bytes(b[pos+2:pos+4],'big')
    if marker==0xda:clean+=b[pos:];break
    part=b[pos:pos+2+size]
    if not(marker==0xe1 and part[4:].startswith(b'Exif')):clean+=part
    pos+=2+size
   b=clean;extra=segment(0xe1,exif(orient))
   if name=='gps_exif_xmp':extra+=segment(0xe1,b'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>SYNTHETIC_PRIVATE_XMP</x:xmpmeta>')+segment(0xfe,b'SYNTHETIC_PRIVATE_COMMENT')
   p.write_bytes(b[:2]+extra+b[2:])
 raw=p.read_bytes();results.append({'name':name,'file':p.name,'width':w,'height':h,'orientation':orient,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'format':fmt})
(D/'manifest.json').write_text(json.dumps(results,indent=2)+'\n');print('Generated',len(results),'synthetic fixtures')
