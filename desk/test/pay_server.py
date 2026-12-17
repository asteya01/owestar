"""Owestar Pro server test: checkout, signed webhooks, trial, renewals, grace, cancel, refund, license restore."""
import json, time, hmac, hashlib, secrets, urllib.request
B='http://localhost:8787'; SEC='whsec_local'; R=[]; import secrets as _s; RUN=_s.token_hex(4)
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
def req(path, data=None, headers=None, method=None):
    d=None if data is None else (data if isinstance(data,bytes) else json.dumps(data).encode())
    r=urllib.request.Request(B+path, data=d, headers=headers or {'content-type':'application/json'}, method=method or ('POST' if d else 'GET'))
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b'{}')
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}')
def hook(ev, t=None, secret=SEC):
    body=json.dumps(ev).encode(); t=t or int(time.time())
    sig=hmac.new(secret.encode(), f'{t}.'.encode()+body, hashlib.sha256).hexdigest()
    return req('/pro/webhook', body, {'content-type':'application/json','stripe-signature':f't={t},v1={sig}'})
A=secrets.token_hex(16); Bid=secrets.token_hex(16); now=int(time.time())
s,j=req(f'/pro/status?id={A}'); ok(s==200 and j['pro'] is False,'new buyer is not Pro')
s,j=req('/pro/status?id=nope'); ok(s==400,'bad ids are rejected')
s,j=req('/pro/checkout',{'id':A,'plan':'pro'}); ok(s==200 and j['url'].startswith('https://checkout.stripe.test'),'checkout returns a Stripe Checkout link')
call=json.loads(open('/tmp/t/stripe/calls.jsonl').read().strip().split('\n')[-1])
f=call['form']; ok(f.get('client_reference_id')==A and f.get('line_items[0][price]')=='price_pro' and f.get('subscription_data[trial_period_days]')=='7' and f.get('mode')=='subscription' and call['auth']=='Bearer sk_test_local','checkout asks Stripe for the Pro price ($15/yr), a 7-day trial and our Pro ID')
s,j=req('/pro/webhook',json.dumps({'id':'evt_x_'+RUN,'type':'checkout.session.completed'}).encode(),{'content-type':'application/json','stripe-signature':'t=1,v1=deadbeef'}); ok(s==400,'unsigned or forged webhooks are refused')
s,j=hook({'id':'evt_old_'+RUN,'type':'checkout.session.completed','data':{'object':{'client_reference_id':A}}}, t=now-3600); ok(s==400,'replayed (old) webhooks are refused')
s,j=hook({'id':'evt_wrong_'+RUN,'type':'checkout.session.completed','data':{'object':{'client_reference_id':A}}}, secret='whsec_other'); ok(s==400,'webhooks signed with another secret are refused')
ev={'id':'evt_1_'+RUN,'type':'checkout.session.completed','data':{'object':{'client_reference_id':A,'customer':'cus_A'+RUN,'subscription':'sub_A'+RUN,'payment_status':'no_payment_required','metadata':{'acct':A,'plan':'pro'}}}}
s,j=hook(ev); ok(s==200 and j.get('applied'),'checkout completion is applied')
s,j=req(f'/pro/status?id={A}'); ok(j['pro'] and j['status']=='trialing' and j['license'].startswith('OWE-'),'buyer is Pro (trial) and has a license key'); lic=j['license']
s,j=hook(ev); ok(j.get('duplicate'),'Stripe retries are applied only once')
s,j=hook({'id':'evt_2_'+RUN,'type':'customer.subscription.updated','data':{'object':{'id':'sub_A'+RUN,'customer':'cus_A'+RUN,'status':'active','current_period_end':now+365*86400,'cancel_at_period_end':False,'metadata':{'acct':A},'items':{'data':[{'price':{'id':'price_pro'}}]}}}})
s,j=req(f'/pro/status?id={A}'); ok(j['pro'] and j['status']=='active' and j['plan']=='pro' and j['tier']=='pro' and not j['max'] and abs(j['until']/1000-(now+365*86400))<5,'trial converts to an active Pro plan with the right renewal date')
s,j=req('/pro/redeem',{'license':lic.lower()}); ok(s==200 and j['id']==A and j['pro'],'license key restores Pro on another device (any case)')
s,j=req('/pro/redeem',{'license':'OWE-AAAA-BBBB-CCCC'}); ok(s==404,'unknown license keys are refused')
s,j=req('/pro/checkout',{'id':A,'plan':'max'}); ok(s==409,'an active buyer is not charged twice')
s,j=req('/pro/portal',{'id':A}); ok(s==200 and 'billing.stripe.test' in j['url'],'manage/cancel opens the Stripe customer portal')
s,j=hook({'id':'evt_3_'+RUN,'type':'invoice.payment_failed','data':{'object':{'customer':'cus_A'+RUN,'subscription':'sub_A'+RUN}}})
s,j=req(f'/pro/status?id={A}'); ok(j['status']=='past_due' and j['pro'],'a failed renewal keeps Pro during the grace week')
s,j=hook({'id':'evt_4_'+RUN,'type':'invoice.paid','data':{'object':{'customer':'cus_A'+RUN,'subscription':'sub_A'+RUN,'lines':{'data':[{'period':{'end':now+400*86400}}]}}}})
s,j=req(f'/pro/status?id={A}'); ok(j['status']=='active' and j['pro'],'paying the retried invoice restores active')
s,j=hook({'id':'evt_5_'+RUN,'type':'customer.subscription.updated','data':{'object':{'id':'sub_A'+RUN,'customer':'cus_A'+RUN,'status':'active','current_period_end':now+30*86400,'cancel_at_period_end':True,'metadata':{'acct':A}}}})
s,j=req(f'/pro/status?id={A}'); ok(j['pro'] and j['cancelAtEnd'],'cancelling keeps Pro until the end of the paid period')
s,j=hook({'id':'evt_6_'+RUN,'type':'customer.subscription.deleted','data':{'object':{'id':'sub_A'+RUN,'customer':'cus_A'+RUN,'status':'canceled','ended_at':now-10,'metadata':{'acct':A}}}})
s,j=req(f'/pro/status?id={A}'); ok(not j['pro'] and j['status']=='canceled','after the period ends, Pro switches off')
s,j=req('/pro/checkout',{'id':A,'plan':'max'}); call=json.loads(open('/tmp/t/stripe/calls.jsonl').read().strip().split('\n')[-1])['form']
ok(s==200 and 'subscription_data[trial_period_days]' not in call and call.get('customer')=='cus_A'+RUN and call.get('line_items[0][price]')=='price_max','coming back: no second free trial, same Stripe customer, Max price')
hook({'id':'evt_7_'+RUN,'type':'checkout.session.completed','data':{'object':{'client_reference_id':Bid,'customer':'cus_B'+RUN,'subscription':'sub_B'+RUN,'payment_status':'paid','metadata':{'acct':Bid,'plan':'max'}}}})
s,j=req(f'/pro/status?id={Bid}'); ok(j['pro'] and j['status']=='active','paying without a trial makes Pro active at once')
hook({'id':'evt_8_'+RUN,'type':'charge.refunded','data':{'object':{'customer':'cus_B'+RUN}}})
s,j=req(f'/pro/status?id={Bid}'); ok(not j['pro'] and j['status']=='refunded','a refund switches Pro off right away')
# Pro -> Max upgrade on the same subscription
C=secrets.token_hex(16)
hook({'id':'evt_u1_'+RUN,'type':'checkout.session.completed','data':{'object':{'client_reference_id':C,'customer':'cus_C'+RUN,'subscription':'sub_C'+RUN,'payment_status':'paid','metadata':{'acct':C,'plan':'pro'}}}})
s,j=req('/pro/upgrade',{'id':C}); last=[json.loads(l) for l in open('/tmp/t/stripe/calls.jsonl').read().strip().split('\n')][-1]
ok(s==200 and j['max'] and j['tier']=='max' and last['path']=='/v1/subscriptions/sub_C'+RUN and last['form'].get('items[0][price]')=='price_max' and last['form'].get('items[0][id]')=='si_1','upgrade switches the same subscription to the Max price')
s,j=req(f'/pro/status?id={C}'); ok(j['max'] and j['pro'],'status says Max after upgrading')
hook({'id':'evt_u2_'+RUN,'type':'customer.subscription.updated','data':{'object':{'id':'sub_C'+RUN,'customer':'cus_C'+RUN,'status':'active','current_period_end':now+365*86400,'metadata':{'acct':C},'items':{'data':[{'price':{'id':'price_max'}}]}}}})
s,j=req(f'/pro/status?id={C}'); ok(j['plan']=='max','Stripe confirming the Max price keeps Max')
s,j=req('/pro/upgrade',{'id':secrets.token_hex(16)}); ok(s==404,'no upgrade without a subscription')
# in-app checkout (no redirect): config, intent, and the subscription that the webhook later activates
s,j=req('/pro/config'); ok(s==200 and j['publishableKey']=='pk_test_local' and j['ready'],'public key is served for the in-app card form')
D=secrets.token_hex(16)
s,j=req('/pro/intent',{'id':'bad'}); ok(s==400,'intent rejects bad ids')
s,j=req('/pro/intent',{'id':D,'plan':'max'}); ok(s==200 and j['clientSecret'] and j['subscription']=='sub_test_1' and j['plan']=='max' and j['trialDays']==7,'intent creates an incomplete subscription with a client secret and a 7-day trial')
calls=[json.loads(l) for l in open('/tmp/t/stripe/calls.jsonl').read().strip().split('\n')]
sc=[c for c in calls if c['path']=='/v1/subscriptions'][-1]['form']
ok(sc.get('payment_behavior')=='default_incomplete' and sc.get('items[0][price]')=='price_max' and sc.get('metadata[acct]')==D and sc.get('metadata[plan]')=='max','subscription uses the Max price and carries the account in metadata')
hook({'id':'evt_in1_'+RUN,'type':'customer.subscription.updated','data':{'object':{'id':'sub_test_1','customer':'cus_test_1','status':'trialing','trial_end':now+7*86400,'metadata':{'acct':D},'items':{'data':[{'price':{'id':'price_max'}}]}}}})
s,j=req(f'/pro/status?id={D}'); ok(j['pro'] and j['max'] and j['status']=='trialing','the webhook activates the in-app purchase as Max (trial)')
s,j=req('/pro/intent',{'id':D,'plan':'pro'}); ok(s==409,'an active member is not asked to pay again')
print(f'{sum(R)}/{len(R)} passed')
