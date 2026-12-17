import os as _os
import subprocess as _sp, sys as _sys, os as _os
_sp.run([_sys.executable, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'tools', 'sync_permissions.py')], check=False, stdout=_sp.DEVNULL)
ROOT = _os.environ.get('OWESTAR_ROOT') or _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
OUT = _os.environ.get('OWESTAR_OUT') or _os.path.join(ROOT, 'out'); _os.makedirs(OUT, exist_ok=True)
"""One self-contained HTML file of the whole app (for Figma Make, sharing, or opening from disk)."""
import re, base64
d = ROOT + '/desk/app/'
html = open(d + 'index.html').read()
html = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '', html)
html = re.sub(r'<link rel="manifest"[^>]*>', '', html)
b64 = lambda p, mime: f'data:{mime};base64,' + base64.b64encode(open(d + p, 'rb').read()).decode()
css = open(d + 'styles.css').read()
css = re.sub(r'url\((["\']?)(fonts/[a-z]+\.woff2)\1\)', lambda m: 'url(' + b64(m.group(2), 'font/woff2') + ')', css)
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + css + '\n</style>')
def inl(m):
    src = m.group(1)
    if src.startswith('vendor/tesseract'): return '<!-- receipt scanner engine is loaded by the full app -->'
    return '<script>\n' + open(d + src).read().replace('</script', '<\\/script') + '\n</script>'
html = re.sub(r'<script src="([^"]+)"></script>', inl, html)
html = re.sub(r'(src|href)="(logo\.png|icon-192\.png|icon-512\.png)"', lambda m: f'{m.group(1)}="{b64(m.group(2), "image/png")}"', html)
open(OUT + '/owestar-app.html', 'w').write(html)
print(len(html) // 1024, 'KB')
