"""Max extras: family, budgets, subscription check-up, pay in parts, yearly statement, and the paywalls for Pro users."""
import asyncio, json, secrets, urllib.request
from playwright.async_api import async_playwright
R=[]; SRV='http://localhost:8787'
def ok(c,m): R.append(bool(c)); print(('PASS ' if c else 'FAIL ')+m)
def post(path, body):
    q=urllib.request.Request(SRV+path,data=json.dumps(body).encode(),headers={'content-type':'application/json'},method='POST')
    try: r=urllib.request.urlopen(q); return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}')
def hook(ev):
    import hmac, hashlib, time
    body=json.dumps(ev).encode(); ts=str(int(time.time())); sig=hmac.new(b'whsec_local',(ts+'.').encode()+body,hashlib.sha256).hexdigest()
    q=urllib.request.Request(SRV+'/pro/webhook',data=body,headers={'stripe-signature':f't={ts},v1={sig}','content-type':'application/json'},method='POST'); urllib.request.urlopen(q).read()
async def main():
  RUN=secrets.token_hex(3)
  # --- server: Max Family
  owner=secrets.token_hex(16); kid=secrets.token_hex(16); kid2=secrets.token_hex(16)
  s,j=post('/pro/family/invite',{'id':owner}); ok(s==403,'only Max members can invite a family')
  hook({'id':'evt_f1_'+RUN,'type':'checkout.session.completed','data':{'object':{'client_reference_id':owner,'customer':'cus_F'+RUN,'subscription':'sub_F'+RUN,'payment_status':'paid','metadata':{'acct':owner,'plan':'max'}}}})
  s,j=post('/pro/family/invite',{'id':owner}); code=j['members'][0]['code'] if s==200 else ''
  ok(s==200 and code.startswith('FAM-') and j['max']==5,'a Max owner gets a one-time family invite code')
  s,j=post('/pro/family/join',{'id':kid,'code':code,'name':'Priya'}); ok(s==200 and j['max'] and j['family'],'joining with the code gives Max')
  st=json.loads(urllib.request.urlopen(SRV+'/pro/status?id='+kid).read()); ok(st['max'] and st['family'],'and the status check keeps saying Max for the family member')
  s,j=post('/pro/family/join',{'id':kid2,'code':code}); ok(s==409,'an invite works for one person only')
  for _ in range(4): post('/pro/family/invite',{'id':owner})
  s,j=post('/pro/family/invite',{'id':owner}); ok(s==409,'a family holds 5 people')
  s,j=post('/pro/family/list',{'id':owner}); ok(any(m['joined'] and m['name']=='Priya' for m in j['members']),'the owner sees who joined')
  hook({'id':'evt_f2_'+RUN,'type':'customer.subscription.deleted','data':{'object':{'id':'sub_F'+RUN,'customer':'cus_F'+RUN,'status':'canceled','current_period_end':1,'metadata':{'acct':owner}}}})
  st=json.loads(urllib.request.urlopen(SRV+'/pro/status?id='+kid).read()); ok(not st['pro'],'when the owner’s Max ends, the family’s does too')
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); errs=[]
    A=await b.new_page(viewport={'width':1280,'height':860}); A.on('pageerror',lambda e:errs.append(str(e)))
    await A.add_init_script("window.__PRO_PREVIEW=true")
    await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload(); await A.wait_for_timeout(400)
    await A.click('[data-a=startempty]'); await A.evaluate("S.settings.notify.asked=true;S.settings.chatServer='"+SRV+"';save()")
    # Pro preview: Max extras ask for Max
    await A.evaluate("S.settings.previewTier='pro';save();go({v:'total'})"); await A.wait_for_timeout(300)
    await A.click('.budgets [data-a=budgetedit]'); await A.wait_for_timeout(200); ok(await A.locator('.paywall.max').count()==1 and 'Upgrade to Max' in await A.text_content('.paywall'),'budgets ask a Pro member to upgrade to Max')
    await A.evaluate("modal=null;render()"); await A.click('[data-a=stmtpdf]'); await A.wait_for_timeout(200); ok(await A.locator('.paywall.max').count()==1,'the yearly statement asks for Max')
    await A.evaluate("modal=null;S.settings.previewTier='max';save();go({v:'pro'})"); await A.wait_for_timeout(300)
    ok('Max Family' in await A.text_content('.body') and 'Pay in parts' in await A.text_content('.body'),'the Premium screen lists the new Max features'); await A.screenshot(path='/tmp/t/max-pro.png', full_page=True)
    # budgets
    await A.evaluate("go({v:'total'})"); await A.wait_for_timeout(300); await A.click('.budgets [data-a=budgetedit]'); await A.wait_for_timeout(200)
    await A.select_option('#bg-cat','food'); await A.fill('#bg-amt','100'); await A.click('[data-a=budgetsave]'); await A.wait_for_timeout(300)
    ok(await A.evaluate("S.budgets.food===10000") and await A.locator('.bgrow').count()==1,'a monthly food budget can be set')
    await A.evaluate("const g=S.groups[0];g.expenses.push({id:uid(),desc:'Big dinner',amount:27000,payers:{you:27000},type:'equal',values:Object.fromEntries(g.members.map(m=>[m.id,1])),date:Date.now(),cat:'food',notes:''});save();render()")
    await A.wait_for_timeout(1200); ok('over' in (await A.text_content('.toast') or '') or await A.evaluate("Object.keys(S.fired||{}).some(k=>k.startsWith('budget:food'))"),'going over the budget gives a heads-up'); await A.screenshot(path='/tmp/t/max-insights.png', full_page=True)
    # subscription check-up
    await A.evaluate("toast=null;go({v:'rent'})"); await A.wait_for_timeout(300); await A.click('[data-a=subcheck]'); await A.wait_for_timeout(300)
    t=await A.text_content('.subcheck'); ok('Your share, a year' in t and 'ChatGPT Plus' in t,'the subscription check-up shows yearly costs'); await A.screenshot(path='/tmp/t/max-subs.png')
    # pay in parts
    await A.evaluate("modal=null;go({v:'owe'})"); await A.wait_for_timeout(300); await A.locator('[data-a=payplan]').first.click(); await A.wait_for_timeout(300)
    await A.click('[data-a=planset][data-n="4"]'); await A.click('[data-a=planset][data-e=month]'); await A.wait_for_timeout(200); await A.screenshot(path='/tmp/t/max-plan.png')
    n0=await A.evaluate("(S.reminders||[]).length"); await A.click('[data-a=plansave]'); await A.wait_for_timeout(300)
    ok(await A.evaluate("(S.reminders||[]).length")==n0+4,'pay in parts sets up 4 monthly reminders')
    # statement CSV
    async with A.expect_download() as d: await A.evaluate("go({v:'total'})"); await A.wait_for_timeout(200); await A.click('[data-a=stmtcsv]')
    dl=await d.value; path=await dl.path(); csv=open(path).read(); ok(csv.startswith('Date,Group,Description') and 'Big dinner' in csv,'the yearly statement spreadsheet has every expense')
    ok(not errs,'no page errors '+str(errs[:3]))
    await b.close()
  print(f'{sum(R)}/{len(R)} passed')
asyncio.run(main())
