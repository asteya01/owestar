import json
from wm import outline
F={'yellowtail':'node_modules/@fontsource/yellowtail/files/yellowtail-latin-400-normal.woff2','playball':'node_modules/@fontsource/playball/files/playball-latin-400-normal.woff2','norican':'node_modules/@fontsource/norican/files/norican-latin-400-normal.woff2'}
def spark(cx,cy,r,k=0.18):
    i=r*k
    return f"M{cx},{cy-r} C{cx+i},{cy-i} {cx+i},{cy-i} {cx+r},{cy} C{cx+i},{cy+i} {cx+i},{cy+i} {cx},{cy+r} C{cx-i},{cy+i} {cx-i},{cy+i} {cx-r},{cy} C{cx-i},{cy-i} {cx-i},{cy-i} {cx},{cy-r}Z"
def make(key, swash=True):
    d,(x0,y0,x1,y1),upm=outline(F[key],'Owestar'); w=x1-x0; h=y1-y0
    s=h/1480  # scale flourish to cap height
    parts=[d]
    if swash:
        a=x0+0.06*w; b=x1+0.02*w; yb=y1+0.10*h
        t=0.075*h
        parts.append(f"M{a},{yb} C{a+0.35*w},{yb+0.16*h} {a+0.75*w},{yb+0.10*h} {b},{yb-0.30*h} C{a+0.75*w},{yb+0.10*h+t*1.4} {a+0.35*w},{yb+0.16*h+t*1.6} {a},{yb}Z")
        parts.append(spark(b+0.045*w, yb-0.42*h, 0.17*h))
        parts.append(spark(b+0.105*w, yb-0.62*h, 0.07*h))
    else:
        parts.append(spark(x1+0.05*w, y0+0.2*h, 0.18*h))
    vx0=x0-0.02*w; vx1=x1+0.16*w; vy0=y0-0.06*h; vy1=y1+0.36*h
    return ' '.join(parts),(vx0,vy0,vx1-vx0,vy1-vy0)
out={}
for k in F:
    for sw in (True,False):
        d,vb=make(k,sw); out[f'{k}-{"swash" if sw else "plain"}']=(d,vb)
json.dump(out,open('wm.json','w'))
cards=''
for n,(d,vb) in out.items():
    v=' '.join(f'{x:.0f}' for x in vb)
    svg=lambda fill,bg: f'<div style="background:{bg};padding:18px;border-radius:14px"><svg viewBox="{v}" height="70"><defs><linearGradient id="g{n}" x1="0" x2="1"><stop offset="0" stop-color="#40A6FF"/><stop offset=".5" stop-color="#2F6BFF"/><stop offset="1" stop-color="#7B48F0"/></linearGradient></defs><path d="{d}" fill="{fill}"/></svg></div>'
    cards+=f'<div style="display:flex;gap:10px;align-items:center;margin:8px">{svg("url(#g"+n+")","#fff")}{svg("#fff","#0b0d11")}{svg("#101828","#f4f5f7")}<span style="font:12px sans-serif;color:#888">{n}</span></div>'
open('wm.html','w').write(f'<html><body style="margin:0;background:#e9ebf0">{cards}</body></html>')
