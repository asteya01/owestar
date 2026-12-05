import http.server, json, base64, urllib.parse
def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        n=int(self.headers.get('content-length',0)); q=dict(urllib.parse.parse_qsl(self.rfile.read(n).decode()))
        sub=q['code'].split(':')[0]
        apple=q.get('client_id')=='com.owestar.web'
        if apple and q.get('client_secret','').count('.')!=2: self.send_response(400); self.end_headers(); return
        if not apple and (q.get('client_secret')!='gs' or q.get('client_id')!='gid'): self.send_response(400); self.end_headers(); return
        tok=b64({'alg':'none'})+'.'+b64({'iss':'https://appleid.apple.com' if apple else 'https://accounts.google.com','aud':q['client_id'],'sub':sub,'email':'jamie@privaterelay.appleid.com' if apple else 'jamie@example.com','exp':9999999999})+'.x'
        b=json.dumps({'id_token':tok,'access_token':'a'}).encode(); self.send_response(200); self.send_header('content-type','application/json'); self.end_headers(); self.wfile.write(b)
    def log_message(self,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',8813),H).serve_forever()
