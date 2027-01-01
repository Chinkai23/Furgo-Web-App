"""Synthetic local preview of the real app; no Supabase network calls or hosted writes.
Run: python3 tools/service-availability/preview-server.py --port 43178
State lives only in this server process and starts with all services OFF.
"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Lock
import argparse
import json
import uuid
ROOT = Path(__file__).resolve().parents[2]
STATE = dict(grooming=False, hotel=False, daycare=False, revision=str(uuid.uuid4()))
LOCK = Lock()
class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs): super().__init__(*args, directory=str(ROOT), **kwargs)
    def log_message(self, *args): pass
    def json(self, status, value):
        body = json.dumps(value).encode()
        self.send_response(status); self.send_header('Content-Type', 'application/json'); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/__availability-state':
            with LOCK: return self.json(200, STATE)
        if path == '/js/supabase.js':
            self.path = '/supabase/tests/service-availability/browser-client.js'
        elif path.startswith('/__fixture'):
            return self.json(200, [])
        elif path == '/service-worker.js':
            return self.json(404, {})  # Keep the fixture out of the PWA cache.
        elif path == '/__preview':
            self.send_response(302); self.send_header('Location','/#admin-outlets'); self.end_headers(); return
        if self.path.split('?')[0] in ('/', '/index.html'):
            html = (ROOT/'index.html').read_text()
            banner = '<aside style="position:relative;z-index:9999;background:#23363b;color:white;padding:10px 16px;font:13px system-ui">LOCAL PREVIEW · Synthetic data · No hosted writes <button onclick="sessionStorage.setItem(\'availability-preview-role\',\'customer\');location.href=\'/#home\';location.reload()">Customer view</button> <button onclick="sessionStorage.setItem(\'availability-preview-role\',\'director\');location.href=\'/#admin-outlets\';location.reload()">Director view</button></aside>'
            html = html.replace('<body>', '<body>'+banner)
            self.send_response(200); self.send_header('Content-Type','text/html'); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(html.encode()); return
        super().do_GET()
    def do_POST(self):
        if self.path != '/__availability-state': return self.json(403, {'message':'Local preview business writes disabled.'})
        if self.headers.get('X-Preview-Role') != 'director': return self.json(403, {'message':'Only Directors can change service availability.'})
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))))
        with LOCK:
            if body.get('p_expected_revision') != STATE['revision']: return self.json(409, {'message':'Service availability changed. Reload and retry.'})
            settings = body.get('p_settings',{})
            if set(settings) != {'grooming','hotel','daycare'} or any(type(x) is not bool for x in settings.values()): return self.json(400,{'message':'Invalid service settings.'})
            STATE.update(settings, revision=str(uuid.uuid4()))
            self.json(200, STATE)
if __name__ == '__main__':
    parser = argparse.ArgumentParser(); parser.add_argument('--port',type=int,default=43178); args = parser.parse_args()
    print(f'Synthetic local preview: http://127.0.0.1:{args.port}/__preview (no hosted writes)', flush=True)
    ThreadingHTTPServer(('127.0.0.1',args.port),Preview).serve_forever()
