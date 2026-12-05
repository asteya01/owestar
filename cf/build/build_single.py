import os as _os
ROOT = _os.environ.get('OWESTAR_ROOT') or _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
OUT = _os.environ.get('OWESTAR_OUT') or _os.path.join(ROOT, 'out'); _os.makedirs(OUT, exist_ok=True)
"""One self-contained HTML file of the website (images, people and fonts built in)."""
import re, base64, os
d = ROOT + '/cf/owestar-site/'
html = open(d + 'index.html').read()
mime = {'png': 'image/png', 'webp': 'image/webp', 'svg': 'image/svg+xml', 'woff2': 'font/woff2'}
b64 = lambda p: f'data:{mime[p.rsplit(".", 1)[1]]};base64,' + base64.b64encode(open(d + p, 'rb').read()).decode()
fonts = open(d + 'fonts/fonts.css').read()
fonts = re.sub(r'url\(([^)]+\.woff2)\)', lambda m: 'url(' + b64('fonts/' + m.group(1)) + ')', fonts)
html = re.sub(r'<link rel="preload"[^>]*>', '', html)
html = html.replace('<link rel="stylesheet" href="fonts/fonts.css">', '<style>' + fonts + '</style>')
html = re.sub(r'url\((fonts/[a-z]+\.woff2)\)', lambda m: 'url(' + b64(m.group(1)) + ')', html)
html = re.sub(r'(src|href)="((?:img/[^"]+|icon-\d+\.png|favicon[^"]*|apple-touch-icon\.png))"', lambda m: f'{m.group(1)}="{b64(m.group(2))}"' if os.path.exists(d + m.group(2)) else m.group(0), html)
html = html.replace('<img src="img/people/p${PICS[i]}.webp"', '<img src="${PEOPLE_IMG[PICS[i]]}"')
people = 'const PEOPLE_IMG = [' + ','.join('"' + b64(f'img/people/p{i}.webp') + '"' for i in range(9)) + '];'
html = html.replace('const PEOPLE = [', people + '\nconst PEOPLE = [', 1)
open(OUT + '/owestar-website.html', 'w').write(html)
print(len(html) // 1024, 'KB')
