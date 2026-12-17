import http.server, json, urllib.parse
LOG='/tmp/t/stripe/calls.jsonl'
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        n=int(self.headers.get('content-length',0)); body=self.rfile.read(n).decode()
        q=dict(urllib.parse.parse_qsl(body))
        open(LOG,'a').write(json.dumps({'path':self.path,'auth':self.headers.get('authorization'),'form':q})+'\n')
        if self.path=='/v1/customers': out={'id':'cus_test_1'}
        elif self.path=='/v1/subscriptions': out={'id':'sub_test_1','status':'incomplete','latest_invoice':{'payment_intent':{'client_secret':'pi_test_1_secret_x'}} if q.get('trial_period_days') is None else None,'pending_setup_intent':{'client_secret':'seti_test_1_secret_x'}}
        elif self.path=='/v1/checkout/sessions': out={'id':'cs_test_1','url':'https://checkout.stripe.test/c/cs_test_1'}
        elif self.path=='/v1/billing_portal/sessions': out={'id':'bps_1','url':'https://billing.stripe.test/p/bps_1'}
        elif self.path.startswith('/v1/subscriptions/'): out={'id':self.path.split('/')[-1],'status':'active','items':{'data':[{'id':'si_1','price':{'id':q.get('items[0][price]','price_pro')}}]}}
        else: self.send_response(404); self.end_headers(); return
        b=json.dumps(out).encode(); self.send_response(200); self.send_header('content-type','application/json'); self.send_header('content-length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        open(LOG,'a').write(json.dumps({'path':self.path,'method':'GET'})+'\n')
        if self.path.startswith('/v1/subscriptions/'): out={'id':self.path.split('/')[-1],'status':'active','items':{'data':[{'id':'si_1','price':{'id':'price_pro'}}]}}
        else: self.send_response(404); self.end_headers(); return
        b=json.dumps(out).encode(); self.send_response(200); self.send_header('content-type','application/json'); self.send_header('content-length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def log_message(self,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',8811),H).serve_forever()
