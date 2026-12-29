"""Loopback-only, in-memory UI-02 fixture. CSP denies all hosted/provider connections."""
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit,unquote
ROOT=Path(__file__).resolve().parents[3];HERE=Path(__file__).resolve().parent;BEFORE=Path('/private/tmp/ui02-before')
STUBS={
'js/app-data-sync.js':"export const captureCloudSession=()=>{const n=window.__qa.epoch;return()=>n===window.__qa.epoch;};",
'js/shared.js':"export const escapeHTML=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\\\"','&quot;');",
'js/coin-wallet.js':"export const cachedFurgoCoinBalance=()=>1;export const applyFurgoCoinBalance=()=>{};",
'js/pages/home.js':"export const loadPetProfiles=()=>[{id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',name:'Milo',breed:'Shih Tzu'}];export const selectedPetAssistantId=()=> 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';export const defaultPetAvatarPath='/Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Dog.png';export const petAvatarUrl=()=>defaultPetAvatarPath;export const saveSelectedPetAssistantId=async()=>{};"
}
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  name=unquote(urlsplit(self.path).path).lstrip('/');before=name.startswith('before/');name=name.removeprefix('before/')
  if not name or name=='run':p=HERE/'fixture.html'
  elif name in STUBS:return self.reply(STUBS[name].encode(),'text/javascript')
  elif name in ['mock.mjs','interaction-tests.mjs','review.html']:p=HERE/name
  elif name.startswith('screenshots/')and name.endswith('.jpg'):p=(HERE/name).resolve()
  elif before and name in ['js/furgo-ai-chat.js','js/furgo-ai-client.js','styles.css']:
   if not(BEFORE/name).is_file():return self.send_error(404)
   p=BEFORE/name
  elif name=='styles.css'or name.startswith(('js/','Image/')):p=(ROOT/name).resolve()
  else:return self.send_error(404)
  if not p.is_file()or '..'in name:return self.send_error(404)
  kind='text/javascript'if p.suffix in ['.js','.mjs']else'text/css'if p.suffix=='.css'else'text/html'if p.suffix=='.html'else'image/png'if p.suffix=='.png'else'image/svg+xml'if p.suffix=='.svg'else'application/octet-stream'
  self.reply(p.read_bytes(),kind)
 def reply(self,data,kind):
  self.send_response(200);self.send_header('Content-Type',kind+';charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Security-Policy',"default-src 'self';script-src 'self' 'unsafe-inline';style-src 'self' 'unsafe-inline';connect-src 'none';img-src 'self' data: blob:;font-src 'self' data:");self.end_headers();self.wfile.write(data)
ThreadingHTTPServer(('127.0.0.1',19002),Handler).serve_forever()
