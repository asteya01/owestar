import os as _os
import subprocess as _sp, sys as _sys, os as _os
_sp.run([_sys.executable, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'tools', 'sync_permissions.py')], check=False, stdout=_sp.DEVNULL)
ROOT = _os.environ.get('OWESTAR_ROOT') or _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
OUT = _os.environ.get('OWESTAR_OUT') or _os.path.join(ROOT, 'out'); _os.makedirs(OUT, exist_ok=True)
"""Two self-contained phone builds of the full app: iOS and Android.

The app runs inside a real phone-sized window (an iframe built from the same file), so every layout rule,
media query and window size is exactly what a phone sees, in every browser. Around it: a device frame with a
live status bar, a Rotate button and a notification simulator. On a real phone the app fills the screen."""
import re, base64, json
d = ROOT + '/desk/app/'
b64 = lambda p, mime: f'data:{mime};base64,' + base64.b64encode(open(d + p, 'rb').read()).decode()

def app_html(plat):
    html = open(d + 'index.html').read()
    html = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '', html)
    html = re.sub(r'<link rel="manifest"[^>]*>', '', html)
    css = open(d + 'styles.css').read()
    css = re.sub(r'url\((["\']?)(fonts/[a-z]+\.woff2)\1\)', lambda m: 'url(' + b64(m.group(2), 'font/woff2') + ')', css)
    html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>')
    def inl(m):
        src = m.group(1)
        if src.startswith('vendor/tesseract'): return '<!-- the receipt reading engine ships with the installed app -->'
        return '<script>\n' + open(d + src).read().replace('</script', '<\\/script') + '\n</script>'
    html = re.sub(r'<script src="([^"]+)"></script>', inl, html)
    html = re.sub(r'(src|href)="(logo\.png|icon-192\.png|icon-512\.png)"', lambda m: f'{m.group(1)}="{b64(m.group(2), "image/png")}"', html)
    pre = f"<script>window.__PRO_PREVIEW=true;window.__PLAT='{plat}';window.__FRAMED=window.parent!==window;document.documentElement.classList.add('plat-{plat}');</script>"
    html = html.replace('</head>', '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' + pre + '</head>', 1)
    post = ("<script>\nif(S.settings.platV!==3){S.settings.style='quiet';S.settings.accent=6;S.settings.platV=3;save();render();}\n</script>"
            '<script>' + open(ROOT + '/desk/web/phone_notes.js').read().replace('%ICON_URI%', 'data:image/png;base64,' + __import__('base64').b64encode(open(ROOT + '/desk/app/icon-192.png','rb').read()).decode()) + '</script>')
    a, s, z = html.rpartition('</body>')
    return a + post + s + z if s else html + post

PLAT = {
 'ios': dict(title='owestar for iPhone', out='owestar-ios.html', pill='iOS',
   vars='--page:radial-gradient(120% 90% at 30% 0%,#ECE7F7,#FAFAF8 55%,#F3F1F7);--rad:55px;--bezel:#1b1a1f;--rim:#4a4752;--sb:50px;--hb:#1d1b22;--capc:#5D5A62;--sidet:#141317;--landl:48px',
   island='<span class="isl" style="position:absolute;left:50%;top:11px;width:124px;height:36px;margin-left:-62px;border-radius:20px;background:#000"></span>',
   bar='Liquid Glass tab bar'),
 'android': dict(title='owestar for Android', out='owestar-android.html', pill='Android',
   vars='--page:radial-gradient(120% 90% at 70% 0%,#E7EDE8,#FAFAF8 55%,#F1F4F1);--rad:38px;--bezel:#202124;--rim:#5f6368;--sb:40px;--hb:#3c3c40;--capc:#5D5A62;--sidet:#141317;--landl:34px',
   island='<span class="isl" style="position:absolute;left:50%;top:12px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#000;box-shadow:0 0 0 2px #1a1a1a"></span>',
   bar='Material 3 navigation bar'),
}
ICONS = '<span class="ic"><svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg><svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.3 6.8a6.6 6.6 0 0 1 9.4 0l-1.5 1.5a4.5 4.5 0 0 0-6.4 0zM1 4.5a9.9 9.9 0 0 1 14 0l-1.5 1.5a7.8 7.8 0 0 0-11 0z" fill="currentColor"/></svg><svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2.5" y="2.5" width="17" height="8" rx="2" fill="currentColor"/><rect x="25" y="4.5" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".5"/></svg></span>'
_mk = open(ROOT + '/brand/mark.svg').read() if 'ROOT' in globals() else open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', '..', 'brand', 'mark.svg')).read()
_wd = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', '..', 'brand', 'word.svg')).read().replace('fill="#fff"', 'fill="#141317"')
_n = [0]
def _star():
    _n[0] += 1; k = 'ows%d' % _n[0]
    return _mk.replace('id="g"', 'id="%s"' % k).replace('url(#g)', 'url(#%s)' % k).replace('<svg ', '<svg aria-hidden="true" ', 1)
class _S:
    def __format__(self, spec): return _star()
    def __str__(self): return _star()
STAR = _S()
WORD = _wd.replace('<svg ', '<svg aria-hidden="true" class="bw" ', 1)
CSS = '''
@font-face{font-family:"DM Sans";src:url(%FONT%) format("woff2");font-weight:100 1000}
*{box-sizing:border-box}
html,body{margin:0;height:100%;font-family:"DM Sans",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
body{background:#FAFAF8}
#appframe{position:fixed;inset:0;width:100%;height:100%;border:0;display:block;background:#FAFAF8}
.dev-side,.dev-cap,.sbar,.homebar,.isl2{display:none}
@media (min-width:700px) and (min-height:600px){
 body{background:var(--page);display:flex;align-items:center;justify-content:center;gap:64px;min-height:100vh;padding:28px;overflow:auto}
 .dev{display:flex;flex-direction:column;align-items:center;gap:18px}
 .dev-screen{position:relative;width:393px;height:852px;border-radius:var(--rad);overflow:hidden;background:#FAFAF8;
   box-shadow:0 0 0 11px var(--bezel),0 0 0 13px var(--rim),0 40px 90px -20px rgba(40,20,70,.4),0 18px 40px -18px rgba(0,0,0,.35);
   transition:width .55s cubic-bezier(.22,1.2,.36,1),height .55s cubic-bezier(.22,1.2,.36,1)}
 #appframe{position:absolute;inset:var(--sb) 0 0 0;width:100%;height:calc(100% - var(--sb));border-radius:0 0 var(--rad) var(--rad)}
 .sbar{display:flex;position:absolute;top:0;left:0;right:0;height:var(--sb);align-items:center;justify-content:space-between;padding:0 30px 0 36px;font:600 15px/1 "DM Sans",system-ui;color:#141317;z-index:2;transition:background .3s,color .3s}
 .sbar .ic{display:flex;gap:6px;align-items:center}
 .homebar{display:block;position:absolute;bottom:8px;left:50%;width:134px;height:5px;margin-left:-67px;border-radius:9px;background:var(--hb);z-index:3;pointer-events:none;transition:background .3s}
 .dev-cap{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--capc)}
 .dev-cap button{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 14px;border-radius:12px;border:1px solid #E4E1DC;background:#fff;color:#141317;font:500 13px "DM Sans",system-ui;cursor:pointer;transition:transform .35s cubic-bezier(.22,1.28,.36,1),border-color .15s}
 .dev-cap button:hover{border-color:#CFCBC4}.dev-cap button:active{transform:scale(.97)}
 .dev-cap svg{width:15px;height:15px}
 .dev-side{display:flex;flex-direction:column;gap:16px;width:300px;color:var(--capc)}
 .dev-side .brand{display:flex;align-items:center;gap:8px;font:700 36px/1 "DM Sans";letter-spacing:-.05em;color:var(--sidet)}
 .dev-side .brand svg{width:auto;height:40px}.dev-side .brand svg.bw{height:26px}
 .dev-side .tag{align-self:flex-start;padding:4px 10px;border-radius:12px;border:1px solid #E4E1DC;font:500 12px "DM Sans";color:#5D5A62}
 .dev-side p{margin:0;font-size:15px;line-height:1.55}
 .dev-side ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.4}
 .dev-side li{display:flex;gap:10px}.dev-side li svg{flex:none;width:18px;height:auto;margin-top:3px}
 .land .dev-screen{width:852px;height:393px}
 .land .sbar{display:none}
 .land #appframe{inset:0 0 0 var(--landl);width:calc(100% - var(--landl));height:100%;border-radius:0}
 .land .isl{display:none}
 .land .isl2{display:block;position:absolute;left:12px;top:50%;width:36px;height:124px;margin-top:-62px;border-radius:20px;background:#000;z-index:3}
 .land .homebar{width:180px;margin-left:-90px}
}
@media (min-width:700px) and (max-width:1060px){.dev-side{display:none}}
@media (min-width:700px) and (min-height:600px) and (max-height:940px){.dev{zoom:.86}}
'''
for k, P in PLAT.items():
    inner = app_html(k).replace('</script', '%%END_SCRIPT%%').replace('<!--', '%%LT_BANG%%')
    css = CSS.replace('%FONT%', b64('fonts/dmsans.woff2', 'font/woff2'))
    side = (f'<div class="dev-side"><div class="brand">{STAR}{WORD}</div><span class="tag">{P["pill"]} · everything here works</span>'
            '<p>Everyone square, every time. Add an expense, scan, chat, settle up. This is the real app.</p><ul>'
            + ''.join(f'<li>{STAR}<span>{x}</span></li>' for x in [
                f'Calm, structured design with a {P["bar"]}',
                'Leave a box blank and it shares what’s left of the bill',
                'Settle a debt and watch the square draw itself',
                'Tap Simulate to see Owestar’s notifications',
                'Night screen: Settings › Screen saver, or the moon on Home',
                '26 languages, light and dark, and sideways too']) + '</ul></div>')
    rot = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M16.5 3.5 18 2v5h-5l1.8-1.8A7.5 7.5 0 0 0 4.6 9.7l-1.9-.6A9.5 9.5 0 0 1 16.5 3.5zM7.5 20.5 6 22v-5h5l-1.8 1.8a7.5 7.5 0 0 0 10.2-4.5l1.9.6a9.5 9.5 0 0 1-13.8 6.6z"/></svg>'
    bell = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1z"/></svg>'
    restart = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>'
    page = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{P["title"]}</title><style>:root{{{P["vars"]}}}{css}</style></head><body>
{side}<div class="dev"><div class="dev-screen"><div class="sbar"><span id="sbt">9:41</span>{P["island"]}{ICONS}</div><iframe id="appframe" title="{P["title"]}" allow="clipboard-read; clipboard-write; camera; microphone"></iframe><div class="homebar"></div><span class="isl2"></span></div>
<div class="dev-cap"><button id="rot" aria-label="Rotate the phone">{rot} Rotate</button><button id="sim" aria-label="Simulate notifications">{bell} Simulate notifications</button><button id="fresh" aria-label="Start over from the welcome screen">{restart} Start over</button></div></div>
<script type="text/plain" id="appsrc">{inner}</script>
<script>
(function(){{
  var f=document.getElementById('appframe'), src=document.getElementById('appsrc').textContent.split('%%END_SCRIPT%%').join('</'+'script').split('%%LT_BANG%%').join('<'+'!--');
  f.srcdoc=src;
  var W=function(){{try{{return f.contentWindow}}catch(e){{return null}}}};
  document.getElementById('rot').onclick=function(){{document.body.classList.toggle('land');}};
  document.getElementById('sim').onclick=function(){{var w=W();if(w&&w.simulateNotes)w.simulateNotes();}};
  document.getElementById('fresh').onclick=function(){{var w=W();if(!w)return;var b=this;if(b.dataset.sure!=='1'){{b.dataset.sure='1';b.lastChild.textContent=' Tap again to erase this preview';setTimeout(function(){{b.dataset.sure='';b.lastChild.textContent=' Start over';}},3000);return;}}
    try{{var ls=w.localStorage,ks=[];for(var i=0;i<ls.length;i++){{var k=ls.key(i);if(/^(owestar|splitbird)/.test(k))ks.push(k);}}ks.forEach(function(k){{ls.removeItem(k);}});try{{w.sessionStorage.clear();}}catch(e){{}}}}catch(e){{}}b.dataset.sure='';b.lastChild.textContent=' Start over';w.location.reload();}};
  var ios={json.dumps(k=='ios')};
  (function clock(){{var d=new Date(),h=d.getHours(),m=String(d.getMinutes()).padStart(2,'0'),e=document.getElementById('sbt');if(e)e.textContent=ios?((h%12)||12)+':'+m:String(h).padStart(2,'0')+':'+m;setTimeout(clock,10000);}})();
  (function sb(){{
    try{{var w=W(),doc=w&&w.document,a=doc&&doc.getElementById('app'),s=document.querySelector('.dev-screen'),b=document.querySelector('.sbar'),hb=document.querySelector('.homebar');
      if(a&&s){{var dark=!!(doc.getElementById('saver')||doc.getElementById('square')&&0),cs=w.getComputedStyle(a),bg=cs.backgroundColor;
        if(!bg||/, 0\\)$/.test(bg)){{var c=doc.createElement('i');c.style.color=cs.getPropertyValue('--bg').trim()||'#FAFAF8';a.appendChild(c);bg=w.getComputedStyle(c).color;c.remove();}}
        var n=(bg.match(/[0-9.]+/g)||[250,250,248]).map(Number),lum=n[0]*.3+n[1]*.59+n[2]*.11;if(dark){{bg='#000';lum=0;}}
        s.style.background=bg;b.style.color=lum<128?'#fff':'#141317';hb.style.background=lum<128?'rgba(255,255,255,.75)':'var(--hb)';}}}}catch(e){{}}
    setTimeout(sb,350);}})();
}})();
</script></body></html>'''
    open(OUT + '/' + P['out'], 'w').write(page)
    # artifact version: the same shell, with the app as its own normal page next to it
    import os
    os.makedirs(f'{ROOT}/desk/pub/{k}', exist_ok=True)
    shell = page.replace(f'<script type="text/plain" id="appsrc">{inner}</script>', '')
    shell = shell.replace("var f=document.getElementById('appframe'), src=document.getElementById('appsrc').textContent.split('%%END_SCRIPT%%').join('</'+'script').split('%%LT_BANG%%').join('<'+'!--');\n  f.srcdoc=src;", "var f=document.getElementById('appframe');\n  f.src='app.html';")
    assert "f.src='app.html'" in shell and 'appsrc' not in shell, 'shell rewrite failed'
    open(f'{ROOT}/desk/pub/{k}/index.html', 'w').write(shell)
    open(f'{ROOT}/desk/pub/{k}/app.html', 'w').write(app_html(k))
    print(P['out'], len(page) // 1024, 'KB')
