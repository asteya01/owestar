"""Server side of the growth features: RevenueCat store purchases, voice (Deepgram) and sharper receipts (Modal GPU),
all against fake services. Checks auth, ordering, quotas, refunds of failed uses, and that nothing a model says is trusted."""
import json, time, hmac, hashlib, secrets, urllib.request, urllib.error
B='http://localhost:8787'; MOCK='http://127.0.0.1:8815'; R=[]; RUN=secrets.token_hex(4); LOG='/tmp/t/growth/calls.jsonl'
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
def raw(path, data=None, headers=None, method=None, base=B):
    d=None if data is None else (data if isinstance(data,bytes) else json.dumps(data).encode())
    h=headers if headers is not None else {'content-type':'application/json'}
    r=urllib.request.Request(base+path, data=d, headers=h, method=method or ('POST' if d is not None else 'GET'))
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b'{}')
    except urllib.error.HTTPError as e:
        b=e.read(); 
        try: return e.code, json.loads(b or b'{}')
        except Exception: return e.code, {'raw': b.decode()[:80]}
def calls(): return [json.loads(l) for l in open(LOG).read().strip().split('\n') if l]
AUTH={'content-type':'application/json','authorization':'rcauth_local'}
def rc(ev, auth=AUTH): return raw('/pro/rc/webhook', {'api_version':'1.0','event':ev}, auth)
now=int(time.time()*1000); H=86400000
def evt(acct, typ, n=[0], **k):
    n[0]+=1; e={'id':f'rc_{RUN}_{n[0]}','type':typ,'app_user_id':acct,'original_app_user_id':acct,'aliases':[acct],'product_id':'owestar_pro_yearly','entitlement_ids':['pro'],'period_type':'NORMAL','store':'APP_STORE','event_timestamp_ms':now+n[0]*1000,'expiration_at_ms':now+365*H}; e.update(k); return e
def status(a): return raw(f'/pro/status?id={a}')[1]
def stripe_hook(ev, secret='whsec_local'):
    body=json.dumps(ev).encode(); t=int(time.time()); sig=hmac.new(secret.encode(), f'{t}.'.encode()+body, hashlib.sha256).hexdigest()
    return raw('/pro/webhook', body, {'content-type':'application/json','stripe-signature':f't={t},v1={sig}'})

# ---------- RevenueCat webhook ----------
A=secrets.token_hex(16)
s,j=raw('/pro/rc/webhook',{'event':evt(A,'INITIAL_PURCHASE')},{'content-type':'application/json'}); ok(s==401,'RevenueCat webhook without the secret header is refused')
s,j=rc(evt(A,'INITIAL_PURCHASE'),{'content-type':'application/json','authorization':'nope'}); ok(s==401,'RevenueCat webhook with the wrong secret is refused')
s,j=raw('/pro/rc/webhook',b'not json',AUTH); ok(s==400,'garbage is refused')
e1=evt(A,'INITIAL_PURCHASE',period_type='TRIAL',expiration_at_ms=now+7*H)
s,j=rc(e1); ok(s==200 and j.get('applied'),'store trial purchase is applied')
st=status(A); ok(st['pro'] and st['status']=='trialing' and st['plan']=='pro' and st['tier']=='pro' and st['trialUsed'] and st['license'].startswith('OWE-'),'App Store trial = Pro (trial), with a license key')
lic=st['license']
s,j=rc(e1); ok(j.get('duplicate'),'RevenueCat retries are applied once')
s,j=rc(evt(A,'RENEWAL',product_id='owestar_max_yearly',entitlement_ids=['max'])); st=status(A)
ok(st['status']=='active' and st['plan']=='max' and st['max'] and st['tier']=='max' and not st['cancelAtEnd'],'a Max renewal makes them Max, active')
stale=evt(A,'EXPIRATION',expiration_at_ms=now-H); stale['event_timestamp_ms']=now-5*H
s,j=rc(stale); ok(j.get('stale') and status(A)['pro'],'an old event arriving late does not undo a newer one')
rc(evt(A,'CANCELLATION',cancel_reason='UNSUBSCRIBE')); st=status(A); ok(st['pro'] and st['cancelAtEnd'] and not st['renews'],'turning off renewal keeps access until the end and says so')
rc(evt(A,'UNCANCELLATION')); ok(not status(A)['cancelAtEnd'],'turning renewal back on is noticed')
rc(evt(A,'BILLING_ISSUE')); st=status(A); ok(st['status']=='past_due' and st['pro'],'a failed renewal keeps Pro through the grace week')
rc(evt(A,'EXPIRATION',expiration_at_ms=now-H)); st=status(A); ok(not st['pro'] and st['status']=='canceled','expiry ends Pro')
s,j=raw('/pro/redeem',{'license':lic}); ok(s==200 and j['id']==A,'the license key of a store buyer restores their account on any device')
R1=secrets.token_hex(16); rc(evt(R1,'INITIAL_PURCHASE')); ok(status(R1)['pro'],'second buyer is Pro')
rc(evt(R1,'CANCELLATION',cancel_reason='CUSTOMER_SUPPORT',price=-15)); ok(not status(R1)['pro'] and status(R1)['status']=='refunded','a store refund ends Pro at once')
AN=secrets.token_hex(16); s,j=rc(evt('$RCAnonymousID:abc','INITIAL_PURCHASE',original_app_user_id='$RCAnonymousID:abc',aliases=['$RCAnonymousID:abc',AN]))
ok(j.get('applied') and status(AN)['pro'],'an anonymous store user who later signed in with a Pro ID is matched through the alias')
s,j=rc(evt('$RCAnonymousID:zzz','INITIAL_PURCHASE',original_app_user_id='$RCAnonymousID:zzz',aliases=['$RCAnonymousID:zzz'])); ok(s==200 and j.get('ignored')=='no_pro_id','a purely anonymous buyer is ignored politely (200, so RevenueCat stops retrying)')
s,j=rc(evt(A,'TEST')); ok(s==200 and j.get('ignored')=='TEST','the Test button in RevenueCat answers OK')
S1=secrets.token_hex(16); rc(evt(S1,'INITIAL_PURCHASE'))
stripe_hook({'id':'evt_s_'+RUN,'type':'customer.subscription.deleted','data':{'object':{'id':'sub_x','customer':'cus_x','metadata':{'acct':S1},'status':'canceled','ended_at':int(time.time())-10}}})
ok(status(S1)['pro'],'a stale Stripe cancellation does not switch off a running App Store subscription')
stripe_hook({'id':'evt_s2_'+RUN,'type':'checkout.session.completed','data':{'object':{'client_reference_id':S1,'customer':'cus_y','subscription':'sub_y','payment_status':'paid','metadata':{'acct':S1,'plan':'max'}}}})
ok(status(S1)['plan']=='max','a new Stripe purchase takes over from the store one')
ntf=[c for c in calls() if c['k']=='ntfy']; ok(any('subscriber' in c['body'].get('title','').lower() for c in ntf) and any('refund' in c['body'].get('title','').lower() for c in ntf),'you get a phone buzz for new subscribers and refunds')

# ---------- RevenueCat sync (pull) ----------
C=secrets.token_hex(16); iso=lambda ms: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(ms/1000))
def setsub(i, sub): raw(f'/__set/{i}', sub, base=MOCK)
setsub(C,{'entitlements':{'pro':{'expires_date':iso(now+300*H),'product_identifier':'owestar_pro_yearly'}},'subscriptions':{'owestar_pro_yearly':{'period_type':'normal','store':'app_store'}}})
s,j=raw('/pro/rc/sync',{'id':C}); ok(s==200 and j['pro'] and j['plan']=='pro','sync pulls an App Store purchase from RevenueCat right after buying')
ok(any(c['k']=='rc_get' and c['id']==C and c['auth']=='Bearer sk_rc_local' for c in calls()),'sync uses the RevenueCat secret key, server side only')
s,j=raw('/pro/rc/sync',{'id':C}); ok(j.get('throttled'),'asking again within seconds does not hit RevenueCat again')
s,j=raw('/pro/rc/sync',{'id':'nope'}); ok(s==400,'sync rejects bad ids')
D=secrets.token_hex(16); setsub(D,{'entitlements':{'max':{'expires_date':iso(now+300*H),'product_identifier':'owestar_max_yearly'},'pro':{'expires_date':iso(now+300*H),'product_identifier':'owestar_pro_yearly'}},'subscriptions':{'owestar_max_yearly':{'period_type':'trial','unsubscribe_detected_at':iso(now)}}})
s,j=raw('/pro/rc/sync',{'id':D}); ok(j['max'] and j['status']=='trialing' and j['cancelAtEnd'],'sync reads Max, trial and "renewal turned off"')
E2=secrets.token_hex(16); setsub(E2,{'entitlements':{'pro':{'expires_date':iso(now-2*H),'product_identifier':'owestar_pro_yearly'}},'subscriptions':{}})
s,j=raw('/pro/rc/sync',{'id':E2}); ok(s==200 and not j['pro'],'an ended store subscription does not unlock anything')
N=secrets.token_hex(16); s,j=raw('/pro/rc/sync',{'id':N}); ok(s==200 and not j['pro'],'sync for someone with no purchase is simply "not Pro"')

# ---------- Voice ----------
def audio(txt=b'SAY:coffee twelve fifty with Dana', size=3000): return (txt+b'\0'*size)[:max(size,len(txt))]
def stt(i, data=None, lang='en', terms='', ip=None, typ='audio/webm'):
    h={'content-type':typ}; 
    if ip: h['cf-connecting-ip']=ip
    q=f'/stt?id={i}&lang={lang}'+(f'&terms={terms}' if terms else '')
    return raw(q, audio() if data is None else data, h)
V=secrets.token_hex(16); ipv=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.1'
s,j=stt(V,ip=ipv); ok(s==200 and j['text']=='coffee twelve fifty with Dana' and j['tier']=='free' and j['limit']==3 and j['left']==2,'voice: words come back, free plan shows 2 of 3 left')
dg=[c for c in calls() if c['k']=='dg'][-1]
ok(dg['auth']=='Token dg_local' and dg['q']['model']==['nova-3'] and dg['q']['mip_opt_out']==['true'] and dg['q']['language']==['en'],'Deepgram gets the server key, Nova-3, and is told not to keep the audio')
s,j=stt(V,lang='es',terms='Priya,Dana%3Cscript%3E',ip=ipv); dg=[c for c in calls() if c['k']=='dg'][-1]
ok(dg['q']['language']==['es'] and dg['q']['keyterm']==['Priya','Danascript'],'language is passed on and friend names become clean key terms')
s,j=stt(V,b'SILENCE'+b'\0'*3000,ip=ipv); ok(j.get('empty') is True and j['text']=='' and j['left']==1,'hearing nothing is reported as empty, with the credit still there')
s,j2=stt(V,ip=ipv); ok(j2['left']==0,'hearing nothing did not use up a credit (1 left before, 0 after the next real one)')
s,j=stt(V,ip=ipv); ok(s==429 and j['error']=='quota' and j['limit']==3,'the 4th free voice add this month is refused with the plan limit')
W=secrets.token_hex(16); ipw=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.2'
s,j=stt(W,b'BOOM'+b'\0'*3000,ip=ipw); ok(s==502 and j['error']=='voice_unavailable','a Deepgram outage is reported, not hidden')
s,j=stt(W,ip=ipw); ok(s==200 and j['left']==2,'...and the failed try did not use a credit')
s,j=stt(W,b'REJECT'+b'\0'*3000,terms='Zed',ip=ipw); ok(s==200 and j['text'] and not any(True for c in [calls()[-1]] if 'keyterm' in c.get('q',{})),'if Deepgram rejects an optional setting we retry once with the plain request')
s,j=stt('nope',ip=ipw); ok(s==400,'voice needs a valid id')
s,j=stt(W,b'x'*100,ip=ipw); ok(s==400 and j['error']=='too_short','voice: tiny clips are refused')
s,j=stt(W,b'x'*1_600_000,ip=ipw); ok(s==413,'voice: huge uploads are refused')
s,j=stt(W,typ='text/plain',ip=ipw); ok(s==415,'voice: only audio is accepted')
s,j=raw('/stt?id='+W,None,{'content-type':'audio/webm'},method='OPTIONS'); ok(s==204,'voice answers CORS preflight')
P=secrets.token_hex(16); rc(evt(P,'INITIAL_PURCHASE')); ipp=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.3'
s,j=stt(P,ip=ipp); ok(j['tier']=='pro' and j['limit']==5,'a Pro buyer (bought in the store) gets the Pro voice allowance')
M=secrets.token_hex(16); rc(evt(M,'INITIAL_PURCHASE',product_id='owestar_max_yearly',entitlement_ids=['max'])); ipm=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.4'
s,j=stt(M,ip=ipm); ok(j['tier']=='max' and j['limit']==7,'a Max buyer gets the Max voice allowance')
ipc=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.5'; codes=[stt(secrets.token_hex(16),ip=ipc)[0] for _ in range(7)]
ok(codes[:6]==[200]*6 and codes[6]==429,'one network cannot make endless free accounts: its daily cap stops it')

# ---------- Sharper receipts ----------
def jpg(mode=b'MODE:ok', size=3000): return b'\xff\xd8'+mode+b'\0'*size
def ai(i, data=None, typ='image/jpeg', ip=None):
    h={'content-type':typ}
    if ip: h['cf-connecting-ip']=ip
    return raw(f'/ai/receipt?id={i}', jpg() if data is None else data, h)
F=secrets.token_hex(16); ipf=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.6'
s,j=ai(F,ip=ipf); r=j.get('receipt',{})
ok(s==200 and r['merchant']=='Corner Cafe' and r['total']==2370 and r['tax']==120 and r['tip']==300 and [i['price'] for i in r['items']]==[550,1400] and j['left']==1 and j['limit']==2,'receipt comes back in cents with the free allowance shown')
mc=[c for c in calls() if c['k']=='modal'][-1]; ok(mc['key']=='wk-test' and mc['secret']=='ws-test' and mc['type']=='image/jpeg','the GPU is called with the proxy-auth key and secret (server side)')
s,j=ai(F,jpg(b'MODE:dirty'),ip=ipf); r=j['receipt']
ok(s==200 and len(r['items'])<=80 and all(isinstance(i['price'],int) and i['price']>0 for i in r['items']) and '<' not in json.dumps(r) and r['kind']=='receipt' and r['currency']=='USD' and r['tax']==310 and r['tip']==0 and r['fees']==0 and r['discount']<=10**7 and r['total']==4560 and len(r['merchant'])<=40,'nothing a model says is trusted: text cleaned, numbers clamped, junk dropped')
s,j=ai(F,ip=ipf); ok(s==429 and j['error']=='quota' and j['limit']==2,'the 3rd free receipt this month is refused')
G=secrets.token_hex(16); ipg=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.7'
s,j=ai(G,jpg(b'MODE:500'),ip=ipg); ok(s==502,'a GPU failure is reported')
s,j=ai(G,jpg(b'MODE:none'),ip=ipg); ok(s==422 and j['error']=='nothing_found','a photo with nothing readable is reported')
s,j=ai(G,ip=ipg); ok(s==200 and j['left']==1,'...and neither failed try used a credit')
s,j=ai(G,b'x'*100,ip=ipg); ok(s==400,'receipt: tiny files refused')
s,j=ai(G,b'\xff\xd8'+b'x'*1_300_000,ip=ipg); ok(s==413,'receipt: huge files refused')
s,j=ai(G,typ='application/pdf',ip=ipg); ok(s==415,'receipt: only images accepted')
s,j=ai('bad',ip=ipg); ok(s==400,'receipt needs a valid id')
ip2=f'10.{secrets.randbelow(250)}.{secrets.randbelow(250)}.8'; cs=[ai(secrets.token_hex(16),ip=ip2)[0] for _ in range(6)]
ok(cs[:5]==[200]*5 and cs[5]==429,'receipts: one network has a daily cap too')
print(f'\n{sum(R)}/{len(R)} passed'); raise SystemExit(0 if all(R) else 1)
