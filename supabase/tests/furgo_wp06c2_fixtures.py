"""Bounded synthetic fixtures only; originals stay in disposable /tmp QA."""
import pathlib,zlib,struct,json,subprocess,random,hashlib
D=pathlib.Path('/tmp/furgo-wp06c2/fixtures');D.mkdir(parents=True,exist_ok=True);cases=[];resources=[]
def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
def png(w,h,alpha=False,noise=False):
 rng=random.Random(60302);compress=zlib.compressobj(6);out=[]
 for y in range(h):
  row=rng.randbytes(w*(4 if alpha else 3)) if noise else (bytes([(y//8)%256,120,220,128 if y%2 else 255]) if alpha else bytes([(y//8)%256,120,220]))*w
  out.append(compress.compress(b'\0'+row))
 out.append(compress.flush());return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6 if alpha else 2,0,0,0))+chunk(b'IDAT',b''.join(out))+chunk(b'IEND',b'')
def store(name,b,expected):
 p=D/(name+'.bin');p.write_bytes(b);cases.append({'name':name,'file':p.name,'bytes':len(b),'expected':expected,'sha256':hashlib.sha256(b).hexdigest()})
small=png(64,48);(D/'small.png').write_bytes(small);subprocess.run(['sips','-s','format','jpeg',str(D/'small.png'),'--out',str(D/'small.jpg')],capture_output=True,check=True);jpeg=(D/'small.jpg').read_bytes()
for name,b in [('empty',b''),('truncated_png',small[:25]),('truncated_jpeg',jpeg[:-12]),('invalid_png_structure',small[:8]+chunk(b'IHDR',b'123')+small[-12:]),('invalid_jpeg_structure',b'\xff\xd8\xff\xc0\x00\x01\xff\xd9'),('fake_png_signature',b'\x89PNG\r\n\x1a\n'+b'X'*64),('heic',b'\0\0\0\x18ftypheic'+b'\0'*40),('gif',b'GIF89a'+b'\0'*40),('webp',b'RIFF'+b'\0'*4+b'WEBP'+b'\0'*40),('apng',small[:33]+chunk(b'acTL',struct.pack('>II',2,0))+small[33:])]:store(name,b,'reject')
for name,w,h in [('zero_width',0,48),('zero_height',64,0),('dimension_over',8193,1),('pixels_over',4001,3000),('oversize_header_claim',50000,50000),('mobile_4032x3024_header',4032,3024)]:store(name,small[:8]+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+small[33:],'reject')
store('compressed_oversized_15MP',png(5000,3000),'reject')
for name,b in [('bad_png_crc',small[:29]+b'\0'*4+small[33:]),('png_no_idat',small[:33]+small[-12:]),('png_duplicate_ihdr',small[:33]+small[8:33]+small[33:]),('png_trailing',small+b'<script>PRIVATE_SENTINEL</script>'),('jpeg_trailing_eoi',jpeg+b'PRIVATE_SENTINEL\xff\xd9'),('jpeg_concatenated',jpeg+jpeg),('png_bad_compression',small[:8]+chunk(b'IHDR',struct.pack('>IIBBBBB',64,48,8,2,1,0,0))+small[33:]),('png_bad_zlib',small[:33]+chunk(b'IDAT',b'garbage')+small[-12:]),('png_extra_critical',small[:33]+chunk(b'XXXX',b'ignored')+small[33:])]:store(name,b,'reject')
store('corrupt_exif_segment',jpeg[:2]+b'\xff\xe1\x00\x12Exif\0\0II*\0\xff\xff\xff\xff'+jpeg[2:],'reject')
payload=b'Exif\0\0II*\0\xff\xff\xff\xff';store('corrupt_exif_offset',jpeg[:2]+b'\xff\xe1'+struct.pack('>H',len(payload)+2)+payload+jpeg[2:],'sanitize_or_reject')
payload=b'<script>PRIVATE_SENTINEL</script>';store('jpeg_embedded_comment',jpeg[:2]+b'\xff\xfe'+struct.pack('>H',len(payload)+2)+payload+jpeg[2:],'sanitize');store('mime_spoof_valid_png',small,'sanitize')
limit=10*1024*1024
for delta,name in [(-1,'below_10MiB'),(0,'at_10MiB'),(1,'above_10MiB')]:
 desired=limit+delta;payload=b'Comment\0'+b'A'*(desired-len(small)-20);b=small[:33]+chunk(b'tEXt',payload)+small[33:];assert len(b)==desired;store(name,b,'sanitize' if delta<=0 else 'reject')
specs=[('mobile_3200x2400',3200,2400,'jpeg',False,False),('landscape_12MP',4000,3000,'jpeg',False,False),('portrait_12MP',3000,4000,'jpeg',False,True),('png_12MP',4000,3000,'png',False,False),('entropy_png',1800,1800,'png',False,True),('alpha_12MP',3000,4000,'png',True,False),('panorama_8192',8192,1,'png',False,False)]
for name,w,h,fmt,alpha,noise in specs:
 p=D/(name+'.png');p.write_bytes(png(w,h,alpha,noise))
 if fmt=='jpeg':
  j=D/(name+'.jpg');subprocess.run(['sips','-s','format','jpeg','-s','formatOptions','85',str(p),'--out',str(j)],capture_output=True,check=True);p.unlink();p=j
 b=p.read_bytes();resources.append({'name':name,'file':p.name,'bytes':len(b),'width':w,'height':h,'format':fmt,'sha256':hashlib.sha256(b).hexdigest()});print(name,len(b),flush=True)
p=D/'portrait_supported_12MP.jpg';subprocess.run(['sips','-s','formatOptions','60',str(D/'portrait_12MP.jpg'),'--out',str(p)],capture_output=True,check=True);b=p.read_bytes();resources.append({'name':'portrait_supported_12MP','file':p.name,'bytes':len(b),'width':3000,'height':4000,'format':'jpeg','sha256':hashlib.sha256(b).hexdigest()});
(D/'manifest.json').write_text(json.dumps({'malformed':cases,'resources':resources},indent=2)+'\n');print('Generated',len(cases),'validation cases and',len(resources),'resource cases')
