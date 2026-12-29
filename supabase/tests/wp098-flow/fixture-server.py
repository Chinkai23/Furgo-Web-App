# Offline-only UI fixture. CSP blocks every provider/hosted connection.
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[3];HERE=Path(__file__).resolve().parent
STUBS={
'/js/app-data-sync.js':"export const captureCloudSession=()=>()=>true;",
'/js/shared.js':"export const escapeHTML=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\\\"','&quot;');",
'/js/furgo-ai-history.js':"export const createAiHistoryClient=()=>({page:async()=>window.__qa.scenario.startsWith('user-only')?[{id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',role:'user',content:'Saved user message without assistant response',sequence:'1'}]:[],clear:async()=>{}});",
'/js/furgo-ai-client.js':'''export const createAiClient=()=>({owner:async()=> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',isOwner:async()=>true,saved:async()=>null,forget:async()=>{},status:async()=>({state:'settled',outcome:'completed'}),send:async(input,emit)=>{const q=window.__qa;q.sends++;q.pet=input.petId||null;q.mode=input.mode;q.conversation='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';q.confirmed=input.petId||null;q.render();await emit({type:'request',id:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',conversationId:q.conversation});await emit({type:'text',text:'Synthetic local response'});await emit({type:'state',state:'completed'});return{state:'completed'};}});'''
}
class Fixture(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=urlsplit(self.path).path
  if path=='/':data=(HERE/'pet-bootstrap-fixture.html').read_bytes();kind='text/html'
  elif path=='/js/furgo-ai-chat.js':data=(ROOT/'js/furgo-ai-chat.js').read_bytes();kind='text/javascript'
  elif path in STUBS:data=STUBS[path].encode();kind='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',kind+'; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('Content-Security-Policy',"default-src 'self';script-src 'self' 'unsafe-inline';style-src 'self' 'unsafe-inline';connect-src 'none';img-src data:");self.end_headers();self.wfile.write(data)
ThreadingHTTPServer(('127.0.0.1',18998),Fixture).serve_forever()
