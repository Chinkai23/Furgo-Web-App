from pathlib import Path
import subprocess,os
from PIL import Image,ImageOps,ImageDraw
from pypdf import PdfReader
D=Path('/tmp/furgo-wp083');E=D/'evidence';cache=D/'font-cache';cache.mkdir(exist_ok=True)
(D/'fonts.conf').write_text('<fontconfig><dir>/System/Library/Fonts</dir><cachedir>'+str(cache)+'</cachedir></fontconfig>')
env=dict(os.environ,FONTCONFIG_FILE=str(D/'fonts.conf'),FONTCONFIG_PATH=str(D))
images=[]
for kind in ['coins','energy','api','rewards']:
 pages=len(PdfReader(E/f'exports/{kind}.pdf').pages)
 for number in sorted({1,pages,max(1,pages//2)}):
  prefix=E/f'pdf-{kind}-{number}'
  z=subprocess.run(['pdftoppm','-f',str(number),'-l',str(number),'-singlefile','-scale-to','1000','-png',str(E/f'exports/{kind}.pdf'),str(prefix)],env=env,capture_output=True,text=True,timeout=30)
  assert z.returncode==0,z.stderr[-500:]
  im=Image.open(str(prefix)+'.png').convert('RGB');im.thumbnail((600,460));canvas=Image.new('RGB',(620,480),'white');canvas.paste(im,((620-im.width)//2,20));ImageDraw.Draw(canvas).text((10,2),f'{kind} - page {number} / {pages}',fill='black');images.append(canvas)
contact=Image.new('RGB',(620*2,480*((len(images)+1)//2)),'#ddd')
for n,im in enumerate(images):contact.paste(im,((n%2)*620,(n//2)*480))
contact.save(E/'pdf-contact-sheet.png')
print('Rendered',len(images),'representative first/middle/last PDF pages with temporary writable font cache')
