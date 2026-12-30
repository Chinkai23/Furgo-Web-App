"""127.0.0.1-only WP11 fixture;CSP blocks all outbound connections. No hosted credentials."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**k):super().__init__(*a,directory=str(ROOT),**k)
 def do_GET(self):
  if self.path.split('?')[0]=='/js/supabase.js':
   body=b"export {sdk as supabase} from '/supabase/tests/wp11/mock.mjs';";self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(body);return
  if self.path.split('?')[0]=='/js/app-data-sync.js':
   body=b"import {q} from '/supabase/tests/wp11/mock.mjs';export function captureCloudSession(){const owner=q.owner;return()=>q.owner===owner;}export function readSharedAppData(){return null;}";self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(body);return
  if self.path.startswith('/supabase/.temp')or self.path.startswith('/.'):self.send_error(404);return
  return super().do_GET()
ThreadingHTTPServer(('127.0.0.1',19015),Handler).serve_forever()
