import json, subprocess, os
P=json.load(open('paths.json'))
NAVY='#050611'; C1='#8A55FC'; C2='#4DA8FE'
G=lambda i: f'<linearGradient id="{i}" gradientUnits="userSpaceOnUse" x1="510" y1="156" x2="1041" y2="555"><stop offset=".12" stop-color="{C1}"/><stop offset=".9" stop-color="{C2}"/></linearGradient>'
MARK_VB="498 144 555 423"           # star+ring
CX,CY=775,356                        # star centre
def mark_group(g,cls=''):
    return f'<g class="bs {cls}"><path fill="url(#{g})" d="{P["star"]}"/></g><g class="br {cls}"><path fill="url(#{g})" d="{P["ring"]}"/></g>'
ANIM=f'''<style>.bs{{transform-box:view-box;transform-origin:{CX}px {CY}px;animation:bs 5s ease-in-out infinite}}.br{{transform-box:view-box;transform-origin:{CX}px {CY}px;animation:br 9s ease-in-out infinite}}@keyframes bs{{0%,100%{{transform:scale(1)}}50%{{transform:scale(1.045)}}}}@keyframes br{{0%,100%{{transform:rotate(-5deg)}}50%{{transform:rotate(7deg)}}}}@media(prefers-reduced-motion:reduce){{.bs,.br{{animation:none}}}}</style>'''
def w(n,s): open(n,'w').write(s)
# static marks
w('mark.svg',f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{MARK_VB}"><defs>{G("g")}</defs>{mark_group("g")}</svg>')
w('mark-live.svg',f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{MARK_VB}"><defs>{G("g")}</defs>{ANIM}{mark_group("g")}</svg>')
w('word.svg',f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="300 590 944 170"><path fill="#fff" fill-rule="evenodd" d="{P["word"]}"/></svg>')
w('logo.svg',f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="290 146 964 624"><defs>{G("g")}</defs>{mark_group("g")}<path fill="#fff" fill-rule="evenodd" d="{P["word"]}"/></svg>')
w('logo-on-navy.svg',f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 1024"><rect width="1536" height="1024" fill="{NAVY}"/><defs>{G("g")}</defs>{mark_group("g")}<path fill="#fff" fill-rule="evenodd" d="{P["word"]}"/></svg>')
def icon(size,scale,round_=0,live=False,bg=True):
    s=scale*size/555      # mark width fraction
    tx=size/2-(CX+0.0)*s; ty=size/2-(CY+4)*s
    rect=f'<rect width="{size}" height="{size}" rx="{round_}" fill="{NAVY}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}"><defs>{G("g")}</defs>{ANIM if live else ""}{rect}<g transform="translate({tx:.2f} {ty:.2f}) scale({s:.4f})">{mark_group("g")}</g></svg>'
w('icon-1024.svg',icon(1024,.60))                       # app icon (OS rounds it)
w('icon-round.svg',icon(1024,.60,230))                  # desktop icon with own corners
w('icon-maskable.svg',icon(1024,.46))                   # safe zone
w('favicon.svg',icon(64,.66,14,live=True))
w('favicon-static.svg',icon(64,.66,14))
def png(svg,out,px): subprocess.run(['rsvg-convert','-w',str(px),'-h',str(px),svg,'-o',out],check=True)
os.makedirs('out',exist_ok=True)
for px in (16,24,32,48,64,128,180,192,256,512,1024):
    png('icon-round.svg' if px not in (180,) else 'icon-1024.svg',f'out/icon-{px}.png',px)
png('icon-maskable.svg','out/icon-maskable-512.png',512)
png('icon-1024.svg','out/icon-1024-square.png',1024)
# og 1200x630
subprocess.run(['rsvg-convert','-w','1200','-h','630','-b',NAVY,'-a','logo-on-navy.svg','-o','out/og0.png'])
w('og.svg',f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="{NAVY}"/><defs>{G("g")}</defs><g transform="translate(600 315) scale(.82) translate(-772 -458)">{mark_group("g")}<path fill="#fff" fill-rule="evenodd" d="{P["word"]}"/></g></svg>')
subprocess.run(['rsvg-convert','-w','1200','-h','630','og.svg','-o','out/og.png'],check=True)
print('ok')
