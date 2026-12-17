// Owestar desktop app (Electron main process).
const { app, BrowserWindow, protocol, net, session, ipcMain, clipboard, dialog, shell, systemPreferences, Menu, nativeTheme, Notification, Tray, nativeImage, globalShortcut, screen } = require('electron');

// What the laptop looks like: GNOME accent colour and interface font (Match device uses these).
const GNOME_ACCENTS = { blue: '#3584e4', teal: '#2190a4', green: '#3a944a', yellow: '#c88800', orange: '#ed5b00', red: '#e62d42', pink: '#d56199', purple: '#9141ac', slate: '#6f8396' };
function deviceLook() {
  const out = { platform: process.platform, dark: nativeTheme.shouldUseDarkColors, accent: '', font: '' };
  try {
    const { execFileSync } = require('child_process');
    const g = k => execFileSync('gsettings', ['get', 'org.gnome.desktop.interface', k], { timeout: 800 }).toString().trim().replace(/^'|'$/g, '');
    if (process.platform === 'linux') {
      try { out.accent = GNOME_ACCENTS[g('accent-color')] || ''; } catch (e) { /* older GNOME has no accent */ }
      try { out.font = g('font-name').replace(/\s+\d+(\.\d+)?$/, ''); } catch (e) { /* ignore */ }
    }
  } catch (e) { /* no gsettings */ }
  try { if (process.platform !== 'linux') { const c = systemPreferences.getAccentColor(); if (c) out.accent = '#' + c.slice(0, 6); } } catch (e) { /* ignore */ }
  return out;
}
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, 'app');
protocol.registerSchemesAsPrivileged([{ scheme: 'owestar', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// One window only; a second launch focuses the first.
if (!app.requestSingleInstanceLock()) app.quit();
let win = null, tray = null, keepInBackground = true, quitting = false, pendingLink = null;
const startHidden = process.argv.includes('--hidden');
const startAction = ['--quick-add', '--scan', '--settle', '--new-group'].find(a => process.argv.includes(a)) || null;
const linkArg = argv => argv.find(a => /^owestar:\/\//.test(a));
function showWin() { if (!win) return createWindow(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function sendLink(url) { if (!url) return; if (win && !win.webContents.isLoading()) { win.webContents.send('open-link', url); showWin(); } else pendingLink = url; }
const ACTIONS = { '--quick-add': 'mini', '--scan': 'scan', '--settle': 'settle', '--new-group': 'group' };
function runAction(argv) { const a = Object.keys(ACTIONS).find(k => argv.includes(k)); if (!a) return false; doAction(ACTIONS[a]); return true; }
const imageArg = argv => argv.slice(1).find(a => /\.(png|jpe?g|webp|heic|gif)$/i.test(a) && fs.existsSync(a));
app.on('second-instance', (e, argv) => { if (runAction(argv)) return; const img = imageArg(argv); if (img) return app.emit('open-file', { preventDefault() {} }, img); showWin(); sendLink(linkArg(argv)); });
app.on('open-url', (e, url) => { e.preventDefault(); sendLink(url); });   // macOS
app.setAsDefaultProtocolClient('owestar');
pendingLink = linkArg(process.argv) || null;
app.on('before-quit', () => { quitting = true; });

// Linux: an AppImage or tar.gz isn't "installed", so the desktop has no icon for it and Wayland shows a
// blank one. On first launch Owestar adds itself to the app menu (~/.local/share) with its icon.
// The .deb package installs its own menu entry, so this is skipped there.
function linuxIntegrate() {
  if (process.platform !== 'linux' || !app.isPackaged) return;
  const appimage = process.env.APPIMAGE, exe = appimage || process.execPath;
  if (!appimage && (/^\/(usr|opt)\//.test(exe) || /^\/tmp\//.test(exe))) return;
  try {
    const share = process.env.XDG_DATA_HOME || path.join(app.getPath('home'), '.local', 'share');
    const fuse = ['/usr/lib/libfuse.so.2', '/usr/lib64/libfuse.so.2', '/lib64/libfuse.so.2', '/usr/lib/aarch64-linux-gnu/libfuse.so.2', '/lib/aarch64-linux-gnu/libfuse.so.2', '/usr/lib/x86_64-linux-gnu/libfuse.so.2', '/lib/x86_64-linux-gnu/libfuse.so.2'].some(f => fs.existsSync(f));
    const execLine = `"${exe}"${appimage && !fuse ? ' --appimage-extract-and-run' : ''} %u`;
    let changed = false;
    for (const sz of [16, 24, 32, 48, 64, 128, 256, 512]) {
      const src = path.join(__dirname, 'build', 'icons', `${sz}x${sz}.png`), dir = path.join(share, 'icons', 'hicolor', `${sz}x${sz}`, 'apps'), dst = path.join(dir, 'owestar.png');
      const data = fs.readFileSync(src);
      if (!fs.existsSync(dst) || !fs.readFileSync(dst).equals(data)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dst, data); changed = true; }
    }
    const desktop = ['[Desktop Entry]', 'Type=Application', 'Name=Owestar', 'GenericName=Bill splitter', 'Comment=Split bills, rent and subscriptions with friends', `Exec=${execLine}`, 'Icon=owestar', 'Terminal=false', 'Categories=Office;Finance;', 'Keywords=split;bills;expenses;rent;receipt;friends;pay;', 'StartupWMClass=owestar', 'StartupNotify=true', 'MimeType=x-scheme-handler/owestar;image/jpeg;image/png;image/webp;', 'Actions=quick-add;scan;settle;', '',
      '[Desktop Action quick-add]', 'Name=Quick add', `Exec="${exe}"${appimage && !fuse ? ' --appimage-extract-and-run' : ''} --quick-add`, '',
      '[Desktop Action scan]', 'Name=Scan a receipt', `Exec="${exe}"${appimage && !fuse ? ' --appimage-extract-and-run' : ''} --scan`, '',
      '[Desktop Action settle]', 'Name=Settle up', `Exec="${exe}"${appimage && !fuse ? ' --appimage-extract-and-run' : ''} --settle`, ''].join('\n');
    const dfile = path.join(share, 'applications', 'owestar.desktop');
    if (!fs.existsSync(dfile) || fs.readFileSync(dfile, 'utf8') !== desktop) { fs.mkdirSync(path.dirname(dfile), { recursive: true }); fs.writeFileSync(dfile, desktop); changed = true; }
    if (changed) {
      const { spawn } = require('child_process'), quiet = { stdio: 'ignore', detached: true };
      for (const [cmd, args] of [['update-desktop-database', [path.join(share, 'applications')]], ['xdg-mime', ['default', 'owestar.desktop', 'x-scheme-handler/owestar']], ['gtk-update-icon-cache', ['-f', '-t', path.join(share, 'icons', 'hicolor')]], ['kbuildsycoca6', []], ['kbuildsycoca5', []]]) {
        try { const c = spawn(cmd, args, quiet); c.on('error', () => {}); c.unref(); } catch (e) { /* tool not installed */ }
      }
    }
  } catch (e) { console.error('Could not add Owestar to the app menu:', e.message); }
}

// Pin to the dock: makes sure Owestar has its launcher entry, then adds it to the GNOME dock favourites.
function pinDock() {
  if (process.platform !== 'linux') return { ok: false, reason: 'not-linux' };
  try { linuxIntegrate(); } catch (e) { /* the .deb already has its own entry */ }
  try {
    const { execFileSync } = require('child_process'), opt = { timeout: 2000 };
    const cur = execFileSync('gsettings', ['get', 'org.gnome.shell', 'favorite-apps'], opt).toString().trim();
    if (/'owestar\.desktop'/.test(cur)) return { ok: true, already: true };
    const list = (cur.match(/'([^']+)'/g) || []).map(x => x.slice(1, -1));
    list.push('owestar.desktop');
    execFileSync('gsettings', ['set', 'org.gnome.shell', 'favorite-apps', '[' + list.map(x => `'${x}'`).join(', ') + ']'], opt);
    return { ok: true };
  } catch (e) { return { ok: false, reason: 'no-gnome' }; }
}

// ---------- the menu bar / tray: your balance, who owes what, what's due ----------
let SUM = null, menubarOn = true;
function trayIcon() {
  const mac = process.platform === 'darwin';
  const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icons', mac ? '16x16.png' : '32x32.png'));
  return mac ? img.resize({ width: 16, height: 16 }) : img;
}
function trayMenu() {
  const s = SUM, send = cmd => () => { showWin(); win && win.webContents.send('menu', cmd); };
  const items = [];
  if (s) {
    items.push({ label: s.headline, enabled: false });
    if (s.owed.length) { items.push({ type: 'separator' }, { label: 'Owed to you', enabled: false }); s.owed.slice(0, 5).forEach(p => items.push({ label: `${p.name}    ${p.amt}`, click: send('friend:' + p.id) })); }
    if (s.owe.length) { items.push({ type: 'separator' }, { label: 'You owe', enabled: false }); s.owe.slice(0, 5).forEach(p => items.push({ label: `${p.name}    ${p.amt}`, click: send('friend:' + p.id) })); }
    if (s.bills.length) { items.push({ type: 'separator' }, { label: 'Coming up', enabled: false }); s.bills.slice(0, 4).forEach(b => items.push({ label: `${b.label} · ${b.when}`, click: send('nav:rent') })); }
    items.push({ type: 'separator' });
  }
  items.push(
    { label: 'Quick add…', accelerator: QUICK_KEY, click: () => doAction('mini') },
    { label: 'Scan a receipt…', click: () => doAction('scan') },
    { label: 'Settle up', click: () => doAction('settle') },
    { type: 'separator' },
    { label: 'Open Owestar', click: showWin },
    { label: 'Quit Owestar', click: () => { quitting = true; app.quit(); } });
  return Menu.buildFromTemplate(items);
}
function makeTray() {
  try {
    if (!tray) { tray = new Tray(trayIcon()); tray.on('click', () => { if (process.platform === 'darwin') tray.popUpContextMenu(trayMenu()); else showWin(); }); }
    tray.setToolTip(SUM ? `Owestar · ${SUM.headline}` : 'Owestar');
    tray.setContextMenu(trayMenu());
    if (process.platform === 'darwin') tray.setTitle(SUM && SUM.short ? ' ' + SUM.short : '', { fontType: 'monospacedDigit' });
  } catch (e) { /* no tray on this desktop; reopen from the app menu instead */ }
}
function dropTray() { if (tray) { tray.destroy(); tray = null; } }
function refreshTray() { if (menubarOn || (win && !win.isVisible())) makeTray(); else dropTray(); }

// ---------- Quick add from anywhere: a small floating bar, like a launcher ----------
const QUICK_KEY = process.platform === 'darwin' ? 'Alt+Command+O' : 'Control+Alt+O';
let mini = null, miniPending = new Map(), miniSeq = 0, quickKeyOn = true;
function createMini() {
  const mac = process.platform === 'darwin';
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  mini = new BrowserWindow({
    width: 640, height: 196, x: Math.round(d.x + (d.width - 640) / 2), y: Math.round(d.y + d.height * .22),
    frame: false, resizable: false, movable: true, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, show: false,
    transparent: mac, vibrancy: mac ? 'hud' : undefined, visualEffectState: 'active', roundedCorners: true, hasShadow: true,
    backgroundColor: mac ? '#00000000' : (nativeTheme.shouldUseDarkColors ? '#1b1920' : '#ffffff'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  if (mac) mini.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mini.loadURL('owestar://app/mini.html');
  mini.on('blur', () => { if (mini && !mini.webContents.isDevToolsOpened()) mini.hide(); });
  mini.on('closed', () => { mini = null; });
}
function showMini() {
  if (!win) createWindow();
  if (!mini) createMini();
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  mini.setPosition(Math.round(d.x + (d.width - 640) / 2), Math.round(d.y + d.height * .22));
  const go = () => { mini.show(); mini.focus(); mini.webContents.send('mini-open'); };
  if (mini.webContents.isLoading()) mini.webContents.once('did-finish-load', go); else go();
}
// The floating bar asks the main window (which owns your data) to read and add the expense, so nothing is ever saved twice.
function askMain(kind, data) {
  return new Promise(res => {
    if (!win) return res({ error: 'Owestar isn’t open.' });
    const id = ++miniSeq; miniPending.set(id, res);
    const send = () => win.webContents.send('mini-ask', { id, kind, data });
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', send); else send();
    setTimeout(() => { if (miniPending.has(id)) { miniPending.delete(id); res({ error: 'Owestar didn’t answer. Try again.' }); } }, 4000);
  });
}
function setQuickKey(on) {
  quickKeyOn = on; try { globalShortcut.unregister(QUICK_KEY); } catch (e) {}
  if (on) { try { return globalShortcut.register(QUICK_KEY, showMini); } catch (e) { return false; } }
  return true;
}
function doAction(a) {
  if (a === 'mini') return showMini();
  showWin(); const cmd = { scan: 'scan', settle: 'nav:owe', group: 'group' }[a] || a;
  const send = () => win && win.webContents.send('menu', cmd);
  if (win && win.webContents.isLoading()) win.webContents.once('did-finish-load', send); else send();
}
// Right-click the Dock icon (macOS), the taskbar icon (Windows) or the launcher icon (Linux).
function jumpLists() {
  const acts = [['Quick add', '--quick-add', 'mini'], ['Scan a receipt', '--scan', 'scan'], ['Settle up', '--settle', 'settle'], ['New group', '--new-group', 'group']];
  if (process.platform === 'darwin' && app.dock) app.dock.setMenu(Menu.buildFromTemplate(acts.map(([label, , a]) => ({ label, click: () => doAction(a) }))));
  if (process.platform === 'win32') app.setUserTasks(acts.map(([title, arg]) => ({ program: process.execPath, arguments: arg, iconPath: process.execPath, iconIndex: 0, title, description: title })));
}
// Remember where the window was.
const BOUNDS = () => path.join(app.getPath('userData'), 'window.json');
function savedBounds() { try { const b = JSON.parse(fs.readFileSync(BOUNDS(), 'utf8')); const on = screen.getAllDisplays().some(d => b.x >= d.bounds.x - 40 && b.y >= d.bounds.y - 40 && b.x < d.bounds.x + d.bounds.width - 100 && b.y < d.bounds.y + d.bounds.height - 100); return on ? b : { width: b.width, height: b.height }; } catch (e) { return {}; } }
function keepBounds(w) { let t; const save = () => { clearTimeout(t); t = setTimeout(() => { try { if (!w.isDestroyed() && !w.isMinimized() && !w.isFullScreen()) fs.writeFileSync(BOUNDS(), JSON.stringify({ ...w.getNormalBounds(), max: w.isMaximized(), top: w.isAlwaysOnTop() })); } catch (e) {} }, 400); }; ['resize', 'move', 'maximize', 'unmaximize', 'always-on-top-changed'].forEach(ev => w.on(ev, save)); }

function setLoginItem(on) {
  if (process.platform === 'linux') {
    const dir = path.join(app.getPath('home'), '.config', 'autostart'), f = path.join(dir, 'owestar.desktop');
    if (!on) { try { fs.unlinkSync(f); } catch (e) { /* not there */ } return; }
    const exe = process.env.APPIMAGE || process.execPath;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(f, ['[Desktop Entry]', 'Type=Application', 'Name=Owestar', `Exec="${exe}" --hidden`, 'Icon=owestar', 'X-GNOME-Autostart-enabled=true', ''].join('\n'));
  } else app.setLoginItemSettings({ openAtLogin: on, openAsHidden: true, args: ['--hidden'] });
}

function createWindow() {
  const mac = process.platform === 'darwin';
  const B = savedBounds();
  win = new BrowserWindow({
    width: B.width || 1180, height: B.height || 820, x: B.x, y: B.y, minWidth: 380, minHeight: 560, alwaysOnTop: !!B.top,
    title: 'Owestar',
    icon: path.join(__dirname, 'build', 'icons', '512x512.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#111318' : '#f7f9ff',
    titleBarStyle: mac ? 'hiddenInset' : 'default',
    vibrancy: mac ? 'under-window' : undefined,
    autoHideMenuBar: !mac,
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => { if (B.max) win.maximize(); if (!startHidden && !startAction) win.show(); });
  keepBounds(win);
  win.webContents.on('did-finish-load', () => { if (pendingLink) { win.webContents.send('open-link', pendingLink); pendingLink = null; } if (typeof pendingScan === 'function') { const f = pendingScan; pendingScan = null; setTimeout(f, 600); } });
  // Closing the window keeps Owestar running (so messages and reminders still notify), unless turned off.
  win.on('close', e => { if (keepInBackground && !quitting) { e.preventDefault(); win.hide(); makeTray(); } });
  win.on('hide', () => mini && mini.isVisible() || null);
  win.on('closed', () => { win = null; });
  guard(win);
  win.loadURL('owestar://app/index.html');
  // Links open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('owestar://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
}

function menu() {
  const mac = process.platform === 'darwin';
  const send = cmd => () => win && win.webContents.send('menu', cmd);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu', submenu: [{ role: 'about' }, { type: 'separator' }, { label: 'Settings…', accelerator: 'Cmd+,', click: send('settings') }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { label: 'Quit Owestar', accelerator: 'Cmd+Q', click: () => { quitting = true; app.quit(); } }] }] : []),
    { label: 'File', submenu: [{ label: 'New expense', accelerator: 'CmdOrCtrl+N', click: send('new') }, { label: 'Quick add', accelerator: 'CmdOrCtrl+K', click: send('quick') }, { label: 'Add friend', accelerator: 'CmdOrCtrl+D', click: send('friend') }, { label: 'Scan a bill', accelerator: 'CmdOrCtrl+S', click: send('scan') }, ...(mac ? [] : [{ type: 'separator' }, { label: 'Settings', accelerator: 'Ctrl+,', click: send('settings') }, { label: 'Quit Owestar', accelerator: 'Ctrl+Q', click: () => { quitting = true; app.quit(); } }])] },
    { role: 'editMenu' },
    { label: 'Go', submenu: [['Overview', 'home'], ['My groups', 'groups'], ['Friends', 'friends'], ['Messages', 'chat'], ['Rent & subscriptions', 'rent'], ['Owe & pay', 'owe'], ['Insights', 'total']].map(([label, v], i) => ({ label, accelerator: 'CmdOrCtrl+' + (i + 1), click: send('nav:' + v) }))
      .concat([{ type: 'separator' }, { label: 'Quick add from anywhere', accelerator: QUICK_KEY, click: () => showMini() }, { label: 'Add bills to Calendar…', click: send('ics') }]) },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { label: 'Keep window on top', type: 'checkbox', accelerator: 'CmdOrCtrl+Shift+T', checked: !!(win && win.isAlwaysOnTop()), click: m => { if (win) win.setAlwaysOnTop(m.checked, 'floating'); } }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }])] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'Owestar website', click: () => shell.openExternal('https://owestar.asteya.workers.dev') }, { type: 'separator' }, { label: 'Clear cache and restart', click: async () => { await clearCaches().catch(() => {}); if (win) win.webContents.reloadIgnoringCache(); } }, { label: 'Turn off graphics acceleration (restart)', type: 'checkbox', checked: (() => { try { return fs.existsSync(GPU_OFF()); } catch (e) { return false; } })(), click: m => { try { if (m.checked) fs.writeFileSync(GPU_OFF(), '1'); else fs.unlinkSync(GPU_OFF()); } catch (e) { /* ignore */ } quitting = true; app.relaunch(); app.quit(); } }] },
  ]));
}

// ---------- staying healthy ----------
// If the graphics driver keeps crashing (common on new or unusual Linux GPUs), the next launch runs without GPU acceleration.
const GPU_OFF = () => path.join(app.getPath('userData'), 'gpu-off');
try { if (fs.existsSync(GPU_OFF()) || process.argv.includes('--disable-gpu')) app.disableHardwareAcceleration(); } catch (e) { /* first run */ }
let gpuCrashes = 0;
app.on('child-process-gone', (e, d) => { if (d.type === 'GPU' && d.reason !== 'clean-exit' && ++gpuCrashes >= 2) { try { fs.writeFileSync(GPU_OFF(), String(Date.now())); } catch (x) { /* read-only */ } } });
async function clearCaches() {
  const s = session.defaultSession;
  await s.clearCache();
  await s.clearStorageData({ storages: ['cachestorage', 'shadercache', 'serviceworkers'] });
  try { await s.clearCodeCaches({}); } catch (e) { /* older Electron */ }
  try { fs.rmSync(path.join(app.getPath('userData'), 'GPUCache'), { recursive: true, force: true }); } catch (e) { /* in use */ }
}
let crashTimes = [];
function guard(w) {
  // A crashed or blank page reloads itself; repeated crashes clear the cache first.
  w.webContents.on('render-process-gone', async (e, d) => {
    if (d.reason === 'clean-exit') return;
    crashTimes = crashTimes.filter(t => Date.now() - t < 6e4).concat(Date.now());
    if (crashTimes.length >= 2) await clearCaches().catch(() => {});
    setTimeout(() => { if (!w.isDestroyed()) w.loadURL('owestar://app/index.html'); }, 800);
  });
  w.webContents.on('did-fail-load', (e, code, desc, url, main) => { if (main && code !== -3) setTimeout(() => { if (!w.isDestroyed()) w.loadURL('owestar://app/index.html'); }, 1500); });
  w.on('unresponsive', async () => {
    const r = await dialog.showMessageBox(w, { type: 'warning', buttons: ['Wait', 'Reload Owestar'], defaultId: 0, message: 'Owestar isn\u2019t responding', detail: 'You can wait, or reload it. Your data is saved.' });
    if (r.response === 1 && !w.isDestroyed()) w.webContents.forcefullyCrashRenderer();
  });
}

app.whenReady().then(async () => {
  if (process.argv.includes('--clear-cache')) await clearCaches().catch(() => {});
  // Serve the app folder on owestar:// so the text reader's worker and wasm load normally.
  protocol.handle('owestar', req => {
    const u = new URL(req.url);
    const file = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
    if (!file.startsWith(ROOT)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  // Camera: allowed only for our own pages, only for video, and only after the user taps "Allow camera".
  const ours = url => String(url || '').startsWith('owestar://');
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    if (permission === 'media') return cb(ours(details.requestingUrl) && (details.mediaTypes || []).every(t => t === 'video' || t === 'audio'));
    if (permission === 'clipboard-sanitized-write') return cb(true);
    cb(false);
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => (permission === 'media' || permission === 'clipboard-sanitized-write') && ours(origin));

  ipcMain.on('version', e => { e.returnValue = app.getVersion(); });
  // Trip reports: render the report off-screen and save a real PDF where the person chooses.
  ipcMain.handle('device-look', () => deviceLook());
  ipcMain.handle('pin-dock', () => pinDock());
  ipcMain.handle('save-pdf', async (e, { html, name }) => {
    const pw = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } });
    try {
      await pw.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(String(html)));
      const pdf = await pw.webContents.printToPDF({ pageSize: 'Letter', printBackground: true, margins: { marginType: 'none' } });
      const safe = String(name || 'Owestar report').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120);
      const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), safe + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
      if (r.canceled || !r.filePath) return null;
      fs.writeFileSync(r.filePath, pdf); shell.showItemInFolder(r.filePath); return r.filePath;
    } finally { pw.destroy(); }
  });
  ipcMain.handle('ask-mic', async () => process.platform === 'darwin' ? systemPreferences.askForMediaAccess('microphone') : true);
  ipcMain.handle('clear-cache', async () => { await clearCaches().catch(() => {}); if (win) win.webContents.reloadIgnoringCache(); return true; });
  ipcMain.handle('notify', (e, { title, body, tag }) => {
    if (!Notification.isSupported()) return false;
    const n = new Notification({ title: String(title).slice(0, 120), body: String(body || '').slice(0, 300), icon: nativeImage.createFromPath(path.join(__dirname, 'build', 'icons', '256x256.png')), silent: false });
    n.on('click', () => { showWin(); if (win) win.webContents.send('notify-click', tag); });
    n.show(); return true;
  });
  ipcMain.on('badge', (e, n) => { try { app.setBadgeCount(Math.max(0, n | 0)); } catch (x) { /* unsupported */ } if (tray) tray.setToolTip(n ? `Owestar · ${n} unread` : 'Owestar'); if (win && process.platform !== 'darwin') win.flashFrame(n > 0 && !win.isFocused()); });
  ipcMain.on('set-background', (e, on) => { keepInBackground = !!on; if (on && win && !win.isVisible()) makeTray(); });
  ipcMain.on('summary', (e, s) => { if (e.sender !== (win && win.webContents)) return; SUM = s && typeof s === 'object' ? s : null; refreshTray(); if (mini && mini.isVisible()) mini.webContents.send('mini-groups', SUM && SUM.groups); });
  ipcMain.on('set-menubar', (e, on) => { menubarOn = !!on; refreshTray(); });
  ipcMain.handle('set-quickkey', (e, on) => setQuickKey(!!on));
  ipcMain.handle('quick-key', () => ({ key: QUICK_KEY, on: quickKeyOn, registered: quickKeyOn && globalShortcut.isRegistered(QUICK_KEY) }));
  ipcMain.handle('mini-groups', () => (SUM && SUM.groups) || []);
  ipcMain.handle('mini-ask', (e, kind, data) => askMain(kind, data));
  ipcMain.on('mini-reply', (e, id, res) => { const r = miniPending.get(id); if (r) { miniPending.delete(id); r(res); } });
  ipcMain.on('mini-hide', () => { if (mini) mini.hide(); });
  ipcMain.on('mini-open-app', (e, v) => { if (mini) mini.hide(); showWin(); if (v) win.webContents.send('menu', 'nav:' + v); });
  ipcMain.handle('open-ics', async (e, name, text) => {
    const f = path.join(app.getPath('temp'), String(name).replace(/[^\w. -]/g, '_'));
    fs.writeFileSync(f, String(text)); const err = await shell.openPath(f);
    if (err) { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), path.basename(f)), filters: [{ name: 'Calendar', extensions: ['ics'] }] }); if (!r.canceled && r.filePath) fs.copyFileSync(f, r.filePath); return r.canceled ? 'cancelled' : 'saved'; }
    return 'opened';
  });
  ipcMain.handle('touchid-can', () => { try { return process.platform === 'darwin' && systemPreferences.canPromptTouchID(); } catch (e) { return false; } });
  ipcMain.handle('touchid', async () => { try { await systemPreferences.promptTouchID('unlock Owestar'); return true; } catch (e) { return false; } });
  ipcMain.on('set-login', (e, on) => { try { setLoginItem(!!on); } catch (x) { /* ignore */ } });
  ipcMain.handle('camera-status', () => (process.platform === 'darwin' || process.platform === 'win32') ? systemPreferences.getMediaAccessStatus('camera') : 'unknown');
  ipcMain.handle('ask-camera', async () => process.platform === 'darwin' ? systemPreferences.askForMediaAccess('camera') : true);
  ipcMain.handle('open-camera-settings', () => {
    if (process.platform === 'darwin') return shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Camera');
    if (process.platform === 'win32') return shell.openExternal('ms-settings:privacy-webcam');
  });
  // Payment apps: only web links and the UPI payment scheme are opened, always in the user's own browser or app.
  ipcMain.handle('open-external', (e, url) => { const u = String(url); if (/^https:\/\//.test(u) || /^upi:\/\/pay\?/.test(u)) return shell.openExternal(u); return false; });
  // Exchange rates for expenses paid in another currency (European Central Bank rates via frankfurter.app).
  ipcMain.handle('fx', async (e, from, to) => {
    const ok = c => /^[A-Z]{3}$/.test(String(c));
    if (!ok(from) || !ok(to)) throw new Error('bad currency');
    const r = await net.fetch(`https://api.frankfurter.app/latest?from=${from}&to=${to}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); return j.rates[to];
  });
  ipcMain.handle('copy', (e, text) => { clipboard.writeText(String(text)); return true; });
  ipcMain.handle('save-file', async (e, name, text) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), String(name).replace(/[\\/:*?"<>|]/g, '-')) });
    if (r.canceled || !r.filePath) return null;
    fs.writeFileSync(r.filePath, String(text)); return r.filePath;
  });
  // Optional Claude AI reading, with the user's own API key. Runs here so the key never touches a web page.
  ipcMain.handle('claude', async (e, { key, model, image, prompt }) => {
    const content = [];
    if (image) { const m = String(image).match(/^data:(image\/[a-z]+);base64,(.+)$/); if (m) content.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } }); }
    content.push({ type: 'text', text: String(prompt) });
    const res = await net.fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': String(key), 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: model || 'claude-sonnet-5-5', max_tokens: 2000, messages: [{ role: 'user', content }] }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data.error && data.error.message) || 'HTTP ' + res.status);
    return (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
  });

  menu();
  linuxIntegrate();
  createWindow();
  if (startHidden) makeTray();
  menubarOn = process.platform !== 'linux' || !!process.env.XDG_CURRENT_DESKTOP;   // tray icons need a desktop that shows them
  refreshTray(); setQuickKey(true); jumpLists();
  if (startAction) doAction(ACTIONS[startAction]);
  { const img = imageArg(process.argv); if (img) app.emit('open-file', { preventDefault() {} }, img); }
  app.on('activate', showWin);
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) {} });
app.on('activate', () => showWin());
// Drop a receipt photo on the Dock icon, or "Open with Owestar": it goes straight to the scanner.
let pendingScan = null;
app.on('open-file', (e, file) => {
  e.preventDefault();
  if (!/\.(png|jpe?g|heic|webp|gif)$/i.test(file)) return;
  try { const ext = path.extname(file).slice(1).toLowerCase().replace('jpg', 'jpeg'); const url = `data:image/${ext};base64,` + fs.readFileSync(file).toString('base64');
    const send = () => { showWin(); win.webContents.send('scan-image', url); };
    if (win && !win.webContents.isLoading()) send(); else pendingScan = send; } catch (err) { /* unreadable */ }
});
