"""Copies the installers electron-builder made (desk/dist) into ./release with names that never change,
so https://github.com/<repo>/releases/latest/download/<name> always points at the newest build.
Usage: python3 desk/tools/name_release.py <win|mac|linux> <x64|arm64|universal>"""
import sys, os, glob, shutil
os_name, arch = sys.argv[1], sys.argv[2]
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
dist, out = os.path.join(root, 'desk', 'dist'), os.path.join(root, 'release'); os.makedirs(out, exist_ok=True)
rules = {
    'win':   [('*.exe', 'Owestar-win-x64.exe'), ('*-win.zip', 'Owestar-win-x64.zip'), ('*.zip', 'Owestar-win-x64.zip')],
    'mac':   [('*.dmg', 'Owestar-mac.dmg'), ('*.zip', 'Owestar-mac.zip')],
    'linux': [('*.AppImage', f'Owestar-linux-{arch}.AppImage'), ('*.deb', f'Owestar-linux-{arch}.deb')],
}[os_name]
done = set()
for pat, name in rules:
    if name in done: continue
    hits = [f for f in glob.glob(os.path.join(dist, pat)) if not f.endswith('.blockmap') and 'unpacked' not in f]
    hits = [f for f in hits if 'Setup' in f or pat != '*.exe' or True]
    if hits:
        shutil.copy(hits[0], os.path.join(out, name)); done.add(name); print('->', name, '<-', os.path.basename(hits[0]))
if not done: sys.exit('No installers found in ' + dist)
