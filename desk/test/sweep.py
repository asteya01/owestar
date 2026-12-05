"""Bug sweep: every screen x phone/laptop x every style x light/dark. Flags crashes, console errors and sideways overflow."""
import asyncio, json
from playwright.async_api import async_playwright
ROUTES=["{v:'home'}","{v:'groups'}","{v:'friends'}","{v:'owe'}","{v:'total'}","{v:'rent'}","{v:'settings'}","{v:'chat'}","{v:'pro'}",
        "{v:'group',g:'lake'}","{v:'settle',g:'lake'}","{v:'friend',f:S.friends[0].id}","ADD","SCAN","QUICK","GMENU","SAVER","TRASH","KEYS"]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=(__import__('os').environ.get('CHROME') or ('/usr/bin/google-chrome' if __import__('os').path.exists('/usr/bin/google-chrome') else None))); problems=[]
    for vp in [(1280,820),(393,852),(852,393)]:
      for style in ['quiet','soft','glass','material']:
        for mode in ['light','dark']:
          A=await b.new_page(viewport={'width':vp[0],'height':vp[1]}); errs=[]
          A.on('pageerror',lambda e:errs.append('pageerror: '+str(e)[:160]))
          A.on('console',lambda m: m.type=='error' and 'favicon' not in m.text and 'ERR_CONNECTION' not in m.text and errs.append('console: '+m.text[:160]))
          await A.goto('http://localhost:8765/index.html'); await A.evaluate("localStorage.clear()"); await A.reload(); await A.click('[data-a=startempty]')
          await A.evaluate(f"S.settings.notify.asked=true;S.settings.style='{style}';S.settings.mode='{mode}';save();modal=null;render()")
          for r in ROUTES:
            try:
              js={"ADD":"openAdd(S.groups[0])","SCAN":"startScan()","QUICK":"modal={kind:'quick',text:''};render()","GMENU":"go({v:'group',g:'lake'});document.querySelector('[data-a=gmenu]').click()",
                  "SAVER":"startSaver()","TRASH":"trashModal()","KEYS":"shortcutsModal()"}.get(r, f"modal=null;sheet=null;go({r})")
              await A.evaluate(js); await A.wait_for_timeout(380)
              ov=await A.evaluate("""(()=>{const W=innerWidth;const bad=[];document.querySelectorAll('#app *').forEach(el=>{const r=el.getBoundingClientRect();if(r.width&&r.right>W+2&&getComputedStyle(el).position!=='fixed'){let p=el.parentElement,clip=false;while(p&&p!==document.body){const o=getComputedStyle(p);if(/(hidden|auto|scroll|clip)/.test(o.overflowX)){const pr=p.getBoundingClientRect();if(pr.right<=W+2){clip=true;break}}p=p.parentElement}if(!clip)bad.push((el.className&&el.className.baseVal===undefined?el.className:el.tagName)+'@'+Math.round(r.right))}});return bad.slice(0,3)})()""")
              if ov: problems.append(f'{vp} {style}/{mode} {r}: overflow {ov}')
              await A.evaluate("typeof stopSaver==='function'&&SAVER&&stopSaver(); modal=null; sheet=null; render()"); await A.wait_for_timeout(120)
            except Exception as e: problems.append(f'{vp} {style}/{mode} {r}: {str(e)[:150]}')
          for e in errs: problems.append(f'{vp} {style}/{mode}: {e}')
          await A.close()
    seen=set()
    for x in problems:
        k=x.split(': ',1)[-1]
        if k in seen: continue
        seen.add(k); print('-',x)
    print('unique problems:',len(seen)); await b.close()
asyncio.run(main())
