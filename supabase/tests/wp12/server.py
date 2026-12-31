"""WP12 localhost-only UI preview. Synthetic SDK;CSP denies all external connections."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT),**kw)
 def do_GET(self):
  path=self.path.split('?')[0]
  replacements={
   '/js/supabase.js':"export {sdk as supabase} from '/supabase/tests/wp11/mock.mjs';",
   '/js/app-data-sync.js':"import {q} from '/supabase/tests/wp11/mock.mjs';export function captureCloudSession(){const owner=q.owner;return()=>q.owner===owner;}export function readSharedAppData(){return null;}",
   '/js/coin-wallet.js':"export const cachedFurgoCoinBalance=()=>1;export const applyFurgoCoinBalance=()=>{};",
   '/js/pages/home.js':"import{pet}from'/supabase/tests/wp11/mock.mjs';export const defaultPetAvatarPath='/Image/Pet%20Assistant%20Library/Furgo%20Assistant%20Cat.png';export const loadPetProfiles=()=>[{id:pet,name:'Coal',species:'Cat',avatar:defaultPetAvatarPath}];export const petAvatarUrl=p=>p.avatar;export const selectedPetAssistantId=()=>pet;export const saveSelectedPetAssistantId=async()=>{};"
  }
  if path in replacements:
   body=replacements[path].encode();self.send_response(200);self.send_header('Content-Type','application/javascript');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body);return
  if path.startswith('/.')or path.startswith('/supabase/.temp'):self.send_error(404);return
  super().do_GET()
ThreadingHTTPServer(('127.0.0.1',19016),Handler).serve_forever()
