"""Serves desk/app for the tests with the production server address blanked out, so the tests can use their own local server."""
import http.server, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def do_GET(self):
        if self.path.split('?')[0].endswith('/config.js'):
            t = re.sub(r"const OWESTAR_SERVER = '[^']*';", "const OWESTAR_SERVER = '';", open(os.path.join(ROOT, 'config.js')).read()).encode()
            self.send_response(200); self.send_header('Content-Type', 'text/javascript'); self.send_header('Content-Length', str(len(t))); self.end_headers(); self.wfile.write(t); return
        return super().do_GET()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('', int(sys.argv[1]) if len(sys.argv) > 1 else 8765), H).serve_forever()
