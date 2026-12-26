#!/usr/bin/env python3
"""Fake Deepgram, RevenueCat REST, Modal and ntfy on :8815 for the server tests. Calls are logged to /tmp/t/growth/calls.jsonl."""
import json, os, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
os.makedirs('/tmp/t/growth', exist_ok=True); LOG = '/tmp/t/growth/calls.jsonl'; SUBS = {}
def log(o): open(LOG, 'a').write(json.dumps(o) + '\n')
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, obj):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header('content-type', 'application/json'); self.send_header('access-control-allow-origin', '*'); self.send_header('content-length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def body(self): n = int(self.headers.get('content-length') or 0); return self.rfile.read(n) if n else b''
    def do_OPTIONS(self):
        self.send_response(204); self.send_header('access-control-allow-origin', '*'); self.send_header('access-control-allow-headers', '*'); self.send_header('access-control-allow-methods', '*'); self.end_headers()
    def do_GET(self):
        u = urlparse(self.path)
        if u.path.startswith('/v1/subscribers/'):
            i = u.path.rsplit('/', 1)[1]; log({'k': 'rc_get', 'id': i, 'auth': self.headers.get('authorization')})
            if self.headers.get('authorization') != 'Bearer sk_rc_local': return self.send(401, {'message': 'bad key'})
            return self.send(200, {'subscriber': SUBS.get(i, {'entitlements': {}, 'subscriptions': {}})})
        self.send(404, {})
    def do_POST(self):
        u = urlparse(self.path); b = self.body(); q = parse_qs(u.query)
        if u.path.startswith('/__set/'): SUBS[u.path.rsplit('/', 1)[1]] = json.loads(b); return self.send(200, {'ok': True})
        if u.path == '/v1/listen':
            log({'k': 'dg', 'q': {k: v for k, v in q.items()}, 'auth': self.headers.get('authorization'), 'type': self.headers.get('content-type'), 'n': len(b)})
            if b.startswith(b'BOOM'): return self.send(500, {'err': 'boom'})
            if b.startswith(b'REJECT') and 'keyterm' in q: return self.send(400, {'err': 'keyterm not supported'})
            t = '' if b.startswith(b'SILENCE') else (b[4:].split(b'\0')[0].decode() if b.startswith(b'SAY:') else 'dinner forty five dollars with sam')
            return self.send(200, {'results': {'channels': [{'alternatives': [{'transcript': t, 'confidence': 0.97}]}]}})
        if u.path == '/modal/receipt':
            log({'k': 'modal', 'key': self.headers.get('modal-key'), 'secret': self.headers.get('modal-secret'), 'type': self.headers.get('content-type'), 'n': len(b)})
            m = b[2:12]
            if m.startswith(b'MODE:500'): return self.send(500, {})
            if m.startswith(b'MODE:none'): return self.send(200, {'items': [], 'total': 0})
            if m.startswith(b'MODE:dirty'):
                return self.send(200, {'merchant': '<b>Joe\u2019s</b> Diner' + 'x' * 80, 'kind': 'weird', 'currency': 'usd', 'tax': '$3.10', 'tip': -5, 'fees': 'abc', 'discount': 1e12, 'total': '45.60',
                    'items': [{'name': '<script>alert(1)</script>Burger', 'price': '$12.50'}, {'name': '', 'price': 4}, {'name': 'Free', 'price': 0}, {'name': 'Neg', 'price': -3}] + [{'name': 'x%d' % i, 'price': 1} for i in range(120)]})
            return self.send(200, {'merchant': 'Corner Cafe', 'kind': 'receipt', 'currency': 'USD', 'tax': 1.2, 'tip': 3, 'fees': 0, 'discount': 0, 'total': 23.7, 'items': [{'name': 'Latte', 'price': 5.5}, {'name': 'Bagel', 'price': 14}]})
        if u.path == '/batch/':
            try: log({'k': 'ph', 'body': json.loads(b)})
            except Exception: log({'k': 'ph', 'body': None})
            return self.send(200, {'status': 1})
        if u.path == '/ntfy':
            log({'k': 'ntfy', 'body': json.loads(b or b'{}')}); return self.send(200, {'ok': True})
        self.send(404, {})
ThreadingHTTPServer(('127.0.0.1', 8815), H).serve_forever()
