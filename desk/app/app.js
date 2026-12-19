/* Owestar: app shell, screens, friends and payments. Plain JS, no framework. */
const BRAND = 'Owestar', TAGLINE = 'Everyone square, every time.';
const app = document.getElementById('app');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ms = (n, size) => { const ic = ICONS[n] || ICONS[n.replace(/_o$/, '')] || ICONS.receipt_long; return `<span class="ms" aria-hidden="true"${size ? ` style="font-size:${size}px"` : ''}><svg viewBox="${ic[0]}" fill="currentColor">${ic[1]}</svg></span>`; };
const DESK = window.owestarDesktop || null;
const PLATFORM = DESK ? DESK.platform : (/Mac|iPhone|iPad|iPod/.test(navigator.userAgent) ? 'darwin' : /Win/.test(navigator.userAgent) ? 'win32' : (/Linux|X11/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)) ? 'linux' : 'other');
const ACCENTS = [
  ['Ocean', '#2F6BFF', '#40A6FF', '#7B48F0', '#5AC8FA', '#BF5AF2', '#30D158'],
  ['Sunset', '#E8562F', '#FF9A3D', '#FF4F7A', '#FFB86B', '#FF6FA3', '#FFD36B'],
  ['Forest', '#118A5C', '#2FBF85', '#0E7C75', '#7EE0B0', '#5AC8FA', '#C6F27A'],
  ['Grape', '#7C3AED', '#A66BFF', '#5B34E6', '#C8A2FF', '#FF8FD8', '#7AA8FF'],
  ['Rose', '#D6336C', '#FF6E9C', '#C92A62', '#FFB3C8', '#FFC48A', '#D9A8FF'],
  ['Graphite', '#3D4757', '#68748A', '#262B37', '#A7B0C4', '#8E9BB8', '#C9CED9'],
  ['Lilac', '#8C6BB1', '#A58BD1', '#7A5EAB', '#E2D8FF', '#F6D6DF', '#D7E7DB'],
  ['Gold', '#A87A12', '#E2B34A', '#7E5A08', '#F7D774', '#FFB86B', '#C9A0FF'],
  ['Aurora', '#0E8A8A', '#3FD3B8', '#5B4BE0', '#8CF2D8', '#9DA8FF', '#FF9AD5'],
  ['Midnight', '#3F49C4', '#4C56C8', '#141838', '#8E9BFF', '#C29BFF', '#6FE3FF']];
const GICONS = ['home', 'landscape', 'flight', 'restaurant', 'favorite', 'sports_soccer', 'work', 'celebration', 'beach_access', 'school', 'smart_toy', 'apartment'];
const GCOLORS = ['#2F7BFF', '#5E5CE6', '#1FAF6A', '#F08C00', '#A64DF0', '#F0436A', '#1AA6C9', '#6B7489'];
const AVC = ['#2F7BFF', '#A64DF0', '#1FAF6A', '#E8772E', '#E5476F', '#1AA6C9', '#5E5CE6', '#C08A00'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SUB_PRESETS = ['ChatGPT Plus', 'ChatGPT Pro', 'Claude Pro', 'Claude Max', 'Gemini', 'GitHub Copilot', 'Cursor Pro', 'Perplexity Pro', 'Midjourney', 'Netflix', 'Spotify Family', 'YouTube Premium', 'Disney+', 'Apple One', 'iCloud+', 'Google One', 'Microsoft 365', 'Adobe Creative Cloud', 'Xbox Game Pass', 'PlayStation Plus', 'Nintendo Switch Online', 'Amazon Prime', 'Costco membership', 'Gym membership'];
const LOGO = (s, live) => `<span class="flogo" aria-hidden="true" style="width:${s}px;height:${s}px;border-radius:${Math.round(s * .3)}px;background:#050611">${owMark(Math.round(s * .6), live !== false && s >= 48)}</span>`;

// Payment methods. Owestar never holds money: it opens the payment app with the amount filled in, then records the payment.
const enc = encodeURIComponent;
// People paste a profile link or a handle with spaces; keep just the name so the pay link always opens the right person.
const payHandle = (h, strip) => String(h || '').trim().replace(strip, '').split(/[?#\/]/)[0].trim();
const PAY = {
  venmo: { label: 'Venmo', color: '#008CFF', hint: '@username', link: (h, a, n) => `https://venmo.com/${enc(payHandle(h, /^https?:\/\/(www\.)?venmo\.com\/(u\/)?/i).replace(/^@/, ''))}?txn=pay&amount=${a}&note=${enc(n)}` },
  paypal: { label: 'PayPal', color: '#003087', hint: 'PayPal.Me name', link: (h, a) => `https://paypal.me/${enc(payHandle(h, /^(https?:\/\/)?(www\.)?paypal\.(me|com\/paypalme)\//i))}/${a}` },
  cashapp: { label: 'Cash App', color: '#00C244', hint: '$cashtag', link: (h, a) => `https://cash.app/$${enc(payHandle(h, /^(https?:\/\/)?cash\.app\//i).replace(/^\$/, ''))}/${a}` },
  revolut: { label: 'Revolut', color: '#191C1F', hint: 'revolut.me name', link: (h) => `https://revolut.me/${enc(h.replace(/^@/, ''))}` },
  monzo: { label: 'Monzo', color: '#FF4F40', hint: 'monzo.me name', link: (h, a, n) => `https://monzo.me/${enc(h)}/${a}?d=${enc(n)}` },
  upi: { label: 'UPI', color: '#5F259F', hint: 'name@bank', link: (h, a, n) => `upi://pay?pa=${enc(h)}&am=${a}&tn=${enc(n)}&cu=INR` },
  zelle: { label: 'Zelle', color: '#6D1ED4', hint: 'email or phone', link: null },
  bank: { label: 'Bank transfer', color: '#475467', hint: 'account details', link: null },
};
const PAYKEYS = Object.keys(PAY);
const METHODS = { ...Object.fromEntries(PAYKEYS.map(k => [k, PAY[k].label])), cash: 'Cash', other: 'Other' };

// ---------- data ----------
const day = 864e5, now = Date.now();
function demo() {
  const mk = (ids) => ([d, a, p, o, c]) => ({ id: uid(), desc: d, amount: a, payers: { [p]: a }, type: 'equal', values: Object.fromEntries(ids.map(i => [i, 1])), date: now - o * day, cat: c, notes: '' });
  const trip = ['you', 'sam', 'alex'], flat = ['you', 'priya', 'jordan'];
  return {
    v: 3, welcomed: false, customCats: [],
    me: { name: 'You', pay: {} },
    friends: [
      { id: 'f_sam', name: 'Sam', email: 'sam@example.com', phone: '', pay: { venmo: '@sam-rivera' } },
      { id: 'f_alex', name: 'Alex', email: '', phone: '', pay: { paypal: 'alexk', cashapp: '$alexk' } },
      { id: 'f_priya', name: 'Priya', email: '', phone: '', pay: {} },
      { id: 'f_jordan', name: 'Jordan', email: '', phone: '', pay: { revolut: 'jordanp' } }],
    groups: [
      { id: 'lake', name: 'Lake trip', cur: '$', icon: 1, color: 2, members: [{ id: 'you', name: 'You' }, { id: 'sam', name: 'Sam' }, { id: 'alex', name: 'Alex' }],
        expenses: [['Cabin', 42000, 'you', 6, 'hotel'], ['Groceries', 8650, 'sam', 5, 'groceries'], ['Gas', 5400, 'alex', 4, 'fuel'], ['Dinner at the dock', 13280, 'sam', 3, 'food'], ['Kayak rental', 6000, 'you', 2, 'activities'], ['Ice cream', 1890, 'alex', 34, 'snacks']].map(mk(trip)) },
      { id: 'flat', name: 'Flat 4B', cur: '$', icon: 0, color: 4, members: [{ id: 'you', name: 'You' }, { id: 'priya', name: 'Priya' }, { id: 'jordan', name: 'Jordan' }],
        expenses: [['Cleaning supplies', 3870, 'jordan', 9, 'cleaning'], ['Electricity', 11240, 'priya', 7, 'utilities'], ['Pizza night', 5460, 'you', 1, 'food']].map(mk(flat)) }],
    bills: [
      { id: uid(), kind: 'bill', g: 'flat', label: 'Rent', amount: 240000, paidBy: 'you', due: 1, period: 'monthly', who: [], logged: [] },
      { id: uid(), kind: 'bill', g: 'flat', label: 'Internet', amount: 6000, paidBy: 'priya', due: 15, period: 'monthly', who: [], logged: [] },
      { id: uid(), kind: 'sub', g: 'flat', label: 'ChatGPT Plus', amount: 2000, paidBy: 'you', due: 3, period: 'monthly', who: ['you', 'priya'], logged: [] }],
    settings: { style: 'soft', accent: 6, softV: 1, mode: 'auto', ai: 'device', aiKey: '', aiModel: 'claude-sonnet-5-5' }
  };
}
const KEY = 'owestar.app.v1', BAK = KEY + '.bak', CORRUPT = KEY + '.corrupt';
/* Saved data is checked every time the app starts. If the main copy is unreadable we fall back to the newest
   automatic backup (kept hourly, three deep), and anything still odd is repaired field by field. */
const isNum = x => typeof x === 'number' && isFinite(x);
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
function repairState(s) {
  let fixed = 0; const fix = () => fixed++;
  if (!Array.isArray(s.groups)) { s.groups = []; fix(); }
  ['bills', 'friends', 'customCats', 'chats'].forEach(k => { if (s[k] !== undefined && !Array.isArray(s[k])) { s[k] = []; fix(); } });
  if (!isObj(s.me)) { s.me = { name: 'You', pay: {} }; fix(); }
  if (!isObj(s.tomb)) s.tomb = {};
  s.groups = s.groups.filter(g => { if (!isObj(g)) { fix(); return false; } return true; });
  s.groups.forEach(g => {
    if (!g.id) { g.id = 'g' + uid(); fix(); }
    if (typeof g.name !== 'string') { g.name = 'Group'; fix(); }
    if (!Array.isArray(g.members) || !g.members.length) { g.members = [{ id: 'you', name: 'You' }]; fix(); }
    g.members = g.members.filter(m => isObj(m) && m.id || (fix(), false));
    if (!Array.isArray(g.expenses)) { g.expenses = []; fix(); }
    const ids = new Set();
    g.expenses = g.expenses.filter(e => {
      if (!isObj(e) || !isNum(e.amount) || e.amount <= 0) { fix(); return false; }
      if (!e.id || ids.has(e.id)) { e.id = uid(); fix(); } ids.add(e.id);
      e.amount = Math.round(e.amount);
      if (!isObj(e.payers) || !Object.values(e.payers).every(isNum)) { e.payers = { [g.members[0].id]: e.amount }; fix(); }
      if (!isObj(e.values) || !Object.keys(e.values).length) { e.type = 'equal'; e.values = Object.fromEntries(g.members.map(m => [m.id, 1])); fix(); }
      if (!isNum(e.date)) { e.date = Date.now(); fix(); }
      if (typeof e.desc !== 'string') { e.desc = 'Expense'; fix(); }
      return true;
    });
  });
  return fixed;
}
function readSaved() {
  const tries = [KEY, BAK + '0', BAK + '1', BAK + '2', 'splitbird.app.v2'];
  let broken = false;
  for (const k of tries) {
    const raw = localStorage.getItem(k); if (raw == null) continue;
    try { const s = JSON.parse(raw); if (isObj(s) && Array.isArray(s.groups)) return { s, from: k, broken }; throw 0; }
    catch (e) { if (k === KEY) { broken = true; try { localStorage.setItem(CORRUPT, raw); } catch (_) {} } }
  }
  return { s: null, from: null, broken };
}
let S, BOOT = { recovered: null, repaired: 0, lostAll: false };
try {
  const r = readSaved();
  S = r.s;
  if (r.broken && r.from && r.from !== KEY) BOOT.recovered = { from: r.from, at: (JSON.parse(localStorage.getItem(BAK + 'times') || '{}'))[r.from.slice(-1)] || null };
  if (r.broken && !S) BOOT.lostAll = true;
} catch (e) { S = null; }
// New installs start empty: the made-up friends and groups only appear inside the demo (demo.js).
// (Automated tests, which drive the app with WebDriver, still start from the sample data unless they ask not to.)
if (!S || !S.groups) { S = demo(); if (!(navigator.webdriver && !window.__REAL_START)) { S.groups = []; S.friends = []; S.bills = []; } }
S.settings = Object.assign(demo().settings, isObj(S.settings) ? S.settings : {});
BOOT.repaired = repairState(S);
// 1.2: the softer look (lilac, sage and peach) becomes the default. People who picked a style themselves keep it.
if (!S.settings.softV) { if (S.settings.style === 'auto') S.settings.style = 'soft'; if (!S.settings.accent) S.settings.accent = 6; S.settings.softV = 1; }
S.customCats = S.customCats || []; S.friends = S.friends || []; S.me = S.me || { name: 'You', pay: {} }; S.me.pay = S.me.pay || {};
function snapshot(json) {
  const times = JSON.parse(localStorage.getItem(BAK + 'times') || '{}');
  if (Date.now() - (times['0'] || 0) < 36e5) return;
  for (let i = 2; i > 0; i--) { const v = localStorage.getItem(BAK + (i - 1)); if (v != null) { localStorage.setItem(BAK + i, v); times[i] = times[i - 1]; } }
  localStorage.setItem(BAK + '0', json); times['0'] = Date.now(); localStorage.setItem(BAK + 'times', JSON.stringify(times));
}
let saveWarned = 0;
let save = () => {
  S.upd = Date.now();
  if (window.beforeSave) { try { beforeSave(); } catch (e) { /* tracking is best effort */ } }
  let json; try { json = JSON.stringify(S); } catch (e) { return say('Could not save that change. Please try again.'); }
  try { localStorage.setItem(KEY, json); }
  catch (e) {                                   // storage full: drop the oldest backups and try once more
    [BAK + '2', BAK + '1', CORRUPT].forEach(k => localStorage.removeItem(k));
    try { localStorage.setItem(KEY, json); } catch (e2) { if (Date.now() - saveWarned > 6e4) { saveWarned = Date.now(); say('Your device storage is full, so this change may not be kept. Free up space or export a backup in Settings.'); } return; }
  }
  try { snapshot(json); } catch (e) { /* backups are best effort */ }
  if (window.onSaved) window.onSaved();
};
// Everyone in a group (other than you) is also a friend.
function syncFriends() {
  S.groups.forEach(g => g.members.slice(1).forEach(m => { if (!friendByName(m.name)) S.friends.push({ id: 'f_' + uid(), name: m.name, email: '', phone: '', pay: {} }); }));
}
const friendByName = n => S.friends.find(f => f.name.trim().toLowerCase() === String(n).trim().toLowerCase());
syncFriends();

const IDB = {
  db: null, broken: false, mem: new Map(),
  // If the browser's database is damaged or blocked, receipts fall back to memory for this session instead of failing.
  open() {
    if (this.broken) return Promise.reject(new Error('idb unavailable'));
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      let r; try { r = indexedDB.open('owestar', 1); } catch (e) { this.broken = true; return rej(e); }
      const t = setTimeout(() => { this.broken = true; rej(new Error('idb timeout')); }, 4000);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('receipts')) r.result.createObjectStore('receipts'); };
      r.onsuccess = () => { clearTimeout(t); this.db = r.result; this.db.onversionchange = () => { this.db.close(); this.db = null; }; res(this.db); };
      r.onerror = r.onblocked = () => { clearTimeout(t); this.broken = true; rej(r.error || new Error('idb blocked')); };
    });
  },
  async run(mode, fn, fallback) { try { const db = await this.open(); return await new Promise(res => { const tx = db.transaction('receipts', mode); const out = fn(tx.objectStore('receipts')); tx.oncomplete = () => res(out && 'result' in out ? out.result : undefined); tx.onerror = tx.onabort = () => res(fallback()); }); } catch (e) { return fallback(); } },
  put(k, v) { this.mem.set(k, v); return this.run('readwrite', s => s.put(v, k), () => undefined); },
  async get(k) { const v = await this.run('readonly', s => s.get(k), () => null); return v == null ? (this.mem.get(k) ?? null) : v; },
  del(k) { this.mem.delete(k); return this.run('readwrite', s => s.delete(k), () => undefined); },
  async reset() { try { this.db && this.db.close(); } catch (e) {} this.db = null; this.broken = false; await new Promise(r => { const q = indexedDB.deleteDatabase('owestar'); q.onsuccess = q.onerror = q.onblocked = () => r(); }); },
};

// ---------- state ----------
const KEEP_IDS = ['f-comment', 'bd-amt', 'pin1', 'pin2', 'nc-name', 'nc-words', 'cur-q'];
let route = { v: S.welcomed ? 'home' : 'welcome' }, sheet = null, modal = null, form = null, toast = null, toastTimer = 0;
let plan = 'year', range = 'month', searching = false, query = '', fquery = '';
const G = () => S.groups.find(g => g.id === route.g);
const name = (g, id) => (g.members.find(m => m.id === id) || { name: 'Someone' }).name;
const me = g => { const m = S.mine && S.mine[g.id]; return m && g.members.some(x => x.id === m) ? m : g.members[0].id; };
const share = (e, id) => { try { return splitAmount(e.amount, e.type, e.values)[id] || 0; } catch (err) { return 0; } };
const paidBy = (e, id) => payersOf(e)[id] || 0;
const effect = (e, id) => paidBy(e, id) - share(e, id);
const add = (m, k, v) => (m[k] = (m[k] || 0) + v);
const totals = m => { const p = Object.entries(m).filter(([, v]) => v).map(([c, v]) => formatMoney(v, c)); return p.length ? p.join(' + ') : formatMoney(0, '$'); };
const mKey = d => d.getFullYear() + '-' + (d.getMonth() + 1);
const ord = n => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
const SDF = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const sdate = t => SDF.format(new Date(t));
const rel = t => { const d = Math.round((Date.now() - t) / day); return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? d + ' days ago' : sdate(t); };
const catOf = k => CATS[k] || (S.customCats.find(c => c.key === k)) || CATS.general;
// What this device looks like (accent colour and system font), asked of the desktop app or the browser. Used by Match device.
const DEV = { accent: '', font: '', dark: null };
async function deviceSync() {
  let n = { accent: '', font: '' };
  try {
    if (DESK && DESK.deviceLook) n = await DESK.deviceLook();
    else { const el = document.createElement('i'); el.style.cssText = 'color:AccentColor;position:fixed;opacity:0'; document.body.appendChild(el); const c = getComputedStyle(el).color; el.remove(); const m = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(c); if (m && CSS.supports('color', 'AccentColor')) n.accent = '#' + [m[1], m[2], m[3]].map(x => (+x).toString(16).padStart(2, '0')).join(''); }
  } catch (e) { /* keep the defaults */ }
  if ((n.accent || '') !== DEV.accent || (n.font || '') !== DEV.font) { DEV.accent = n.accent || ''; DEV.font = n.font || ''; if (S.settings.style === 'auto' && typeof render === 'function') render(); }
}
const isApple = () => S.settings.style === 'glass' || (S.settings.style === 'auto' && PLATFORM === 'darwin');
const isSoft = () => S.settings.style === 'soft' || S.settings.style === 'quiet';
const isQuiet = () => S.settings.style === 'quiet';
if (!S.settings.quietV) { if (['soft', 'auto', undefined].includes(S.settings.style)) S.settings.style = 'quiet'; S.settings.quietV = 1; }
const wide = () => window.innerWidth >= 860;
const mod = e => (PLATFORM === 'darwin' ? e.metaKey : e.ctrlKey);
const MODK = PLATFORM === 'darwin' ? '⌘' : 'Ctrl+';
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

// ---------- small pieces ----------
const hash = s => { let h = 5381; for (const c of String(s).toLowerCase()) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h; };
const avColor = n => String(n).toLowerCase() === 'you' ? AVC[0] : AVC[1 + hash(n) % (AVC.length - 1)];
const initials = n => { const p = String(n).trim().split(/\s+/); return esc(((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase()); };
const av = (n, s, big) => { const pic = typeof picOf === 'function' ? picOf(n) : ''; return `<div class="av ${s ? 's' : ''} ${pic ? 'pic' : ''}" style="--c:${avColor(n)}${big ? `;width:${big}px;height:${big}px;font-size:${big * .38}px` : ''}${pic ? `;background-image:url(${pic})` : ''}">${pic ? '' : initials(n)}</div>`; };
const avs = g => `<div class="avs">${g.members.slice(0, 5).map(m => av(m.name, 1)).join('')}</div>`;
const tile = (cat, size, settle) => { const c = catOf(cat); const col = settle ? '#1FAF6A' : c.color;
  return `<div class="tile" style="--c:${col};width:${size}px;height:${size}px;border-radius:${Math.round(size * .3)}px">${ms(settle ? 'handshake' : c.icon, Math.round(size * .52))}</div>`; };
const badge = (g, size) => `<div class="badge" style="--c:${GCOLORS[g.color % GCOLORS.length]};width:${size}px;height:${size}px;border-radius:${Math.round(size * .3)}px">${ms(GICONS[g.icon % GICONS.length], Math.round(size * .52))}</div>`;
const balCell = (c, cur, you = true) => c === 0 ? `<div class="r"><div class="lab">settled up</div><div class="amt faint" style="font-size:14px">—</div></div>` :
  `<div class="r"><div class="lab">${c > 0 ? (you ? "you're owed" : 'gets back') : (you ? 'you owe' : 'owes')}</div><div class="amt ${c > 0 ? 'pos' : 'neg'}">${esc(formatMoney(Math.abs(c), cur))}</div></div>`;
const TOP = ['home', 'groups', 'friends', 'activity', 'chat', 'rent', 'cal', 'owe', 'total'];
const NAV = [['home', 'Home', 'home'], ['friends', 'Friends', 'group'], ['chat', 'Messages', 'chat_bubble'], ['rent', 'Rent & subs', 'apartment'], ['cal', 'Calendar', 'calendar_month'], ['owe', 'Owe & pay', 'swap_horiz'], ['total', 'Insights', 'pie_chart']];
function bar(title, back, extra = '', always = false) {
  return `<div class="bar">${back ? `<button class="icon" data-a="back" aria-label="Back" title="Back (Esc)">${ms('arrow_back_ios_new', 18)}</button>` : '<span class="barpad"></span>'}<h3 class="${always ? 'always' : ''}">${esc(title)}</h3><div class="baracts">${extra}</div></div>`;
}
const large = t => `<h1 class="large">${esc(t)}</h1>`;
const fab = (label, act, dis, icon = 'add') => `<button class="gbtn pro fab" data-a="${act}" ${dis ? 'disabled' : ''}>${ms(icon, 20)} ${esc(label)}</button>`;
const body = (inner, narrow) => `<div class="body"><div class="content${narrow ? ' narrow' : ''}">${inner}</div></div>`;
const chead = (title, act = '') => `<div class="chead"><h4>${esc(title)}</h4>${act}</div>`;
const empty = (icon, title, text, btn = '') => `<div class="empty"><div class="eicon${typeof pipFor === 'function' && pipFor(icon) ? ' haspip' : ''}">${(typeof pipFor === 'function' && pipFor(icon)) || ms(icon)}</div><b>${esc(title)}</b><span>${esc(text)}</span>${btn ? `<div class="eact">${btn}</div>` : ''}</div>`;

// ---------- balances ----------
// Your simplified debts with one friend, per group. n > 0: they owe you.
function friendBal(f) {
  const per = [], tot = {};
  S.groups.forEach(g => {
    const m = g.members.slice(1).find(x => x.name.trim().toLowerCase() === f.name.trim().toLowerCase()); if (!m) return;
    let n = 0; const parts = [];
    settlePlan(g).forEach(t => {
      if (t.from === me(g) && t.to === m.id) { n -= t.amount; parts.push({ g: g.id, ...t }); }
      if (t.to === me(g) && t.from === m.id) { n += t.amount; parts.push({ g: g.id, ...t }); }
    });
    per.push({ g, m, n, parts }); if (n) add(tot, g.cur, n);
  });
  return { per, tot, net: Object.values(tot).reduce((a, b) => a + b, 0), cur: per.find(p => p.n) ? per.find(p => p.n).g.cur : '$' };
}
function allTotals() { const ot = {}, dt = {}, nt = {}; S.groups.forEach(g => { const n = netBalances(g)[me(g)] || 0; add(nt, g.cur, n); if (n < 0) add(ot, g.cur, -n); if (n > 0) add(dt, g.cur, n); }); return { ot, dt, nt }; }
function payments() { const out = []; S.groups.forEach(g => g.expenses.forEach(e => { if (e.settle) out.push([g, e]); })); return out.sort((a, b) => b[1].date - a[1].date); }

// ---------- screens ----------
function welcome() {
  return `<div class="welcome"><div class="wl-art"><div class="row" style="gap:12px">${wordmark(40, '#fff')}</div>
      <div class="pile" aria-hidden="true"><div class="pc r1">${av('Sam', 1)}<span>Sam paid for the cabin</span><b>$420.00</b></div><div class="pc r2">${av('Priya', 1)}<span>Rent · split 3 ways</span><b>$800.00</b></div><div class="pc r3">${av('Alex', 1)}<span>Alex paid you back</span><b style="color:#0f9d58">+$132.84</b></div></div>
      <div class="quote">No daily limits. No ads. Your data stays yours.</div></div>
    <div class="wl-main"><div class="wl-in">
      <div class="row" style="gap:14px;align-items:flex-start"><div>${wordmark(42)}<div class="muted" style="margin-top:2px">${TAGLINE}</div></div><span class="grow"></span>${(() => { const st = S.settings, dk = st.mode === 'dark' || (st.mode !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
        return `<button class="wl-theme" data-a="mode" data-m="${dk ? 'light' : 'dark'}" aria-label="${dk ? 'Switch to light mode' : 'Switch to dark mode'}" title="${dk ? 'Light mode' : 'Dark mode'}">${ms(dk ? 'light_mode' : 'dark_mode', 22)}</button>`; })()}</div>
      <h2 class="wh">Shared money,<br>without the awkward.</h2>
      <p class="muted" style="font-size:15px;margin:0 0 22px;line-height:1.55">Trips, rent, dinners and subscriptions. ${BRAND} keeps the tally, shows who owes what, and gets everyone square in as few payments as possible.</p>
      <ul class="perks">${['No daily limits. No paywall on scanning.', 'Type it like a text, or just snap the receipt', 'Friends see their share without an app or account', 'Pay with Venmo, PayPal or Cash App in one tap'].map(t => `<li>${ms('check_circle')}${t}</li>`).join('')}</ul>
      <button class="gbtn pro wide-btn" data-a="start">Get started</button>
      <div class="faint" style="text-align:center;margin-top:8px">Starts with a one-minute demo. <button class="lnk" data-a="startempty">Skip it</button></div>
      <div class="ordiv"><span>or sign up to sync your devices</span></div>
      ${typeof socialButtons === 'function' ? socialButtons() : ''}
      <button class="gbtn wide-btn ghost" data-a="linkcode" style="margin-top:10px">${ms('devices')} I already use ${BRAND}</button>
      <label class="gbtn wide-btn ghost" style="margin-top:8px;cursor:pointer">${ms('swap_horiz')} Switching from Splitwise? Import a group<input type="file" id="s-import" accept=".csv,text/csv" hidden></label>
      <div class="faint" style="text-align:center;margin-top:6px">In Splitwise, open a group, choose Export as spreadsheet, then pick the file here.</div>
      <div class="faint" style="text-align:center;margin-top:14px">No account or password needed to start. Your data stays on your devices.</div></div></div></div>`;
}

function home() {
  const { ot, dt, nt } = allTotals(), recent = [];
  S.groups.forEach(g => g.expenses.forEach(e => recent.push([g, e])));
  recent.sort((a, b) => b[1].date - a[1].date);
  const netAll = Object.values(nt).reduce((a, b) => a + b, 0), hr = new Date().getHours();
  const hi = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const soon = S.bills.map(b => { const d = new Date(), due = new Date(d.getFullYear(), d.getMonth(), b.due); if (due < new Date(d.getFullYear(), d.getMonth(), d.getDate())) due.setMonth(due.getMonth() + 1); return [b, Math.round((due - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / day)]; }).sort((a, b) => a[1] - b[1]).slice(0, 4);
  const owedBy = S.friends.map(f => [f, friendBal(f)]).filter(([, b]) => b.net).sort((a, b) => Math.abs(b[1].net) - Math.abs(a[1].net)).slice(0, 4);
  const extra = `<button class="icon" data-a="saverstart" aria-label="Night screen" title="Night screen">${ms('bedtime')}</button><button class="icon" data-a="quick" aria-label="Quick add" title="Quick add (${MODK}K)">${ms('bolt')}</button><button class="propill" data-a="pro">${ms('star', 15)} ${typeof isPro === 'function' && isPro() ? tierName() : 'Premium'}</button>${wide() ? '' : `<button class="icon" data-a="nav" data-v="settings" aria-label="Settings">${ms('settings')}</button>`}`;
  const sign = netAll > 0 ? '+' : netAll < 0 ? '−' : '';
  const soft = isSoft(), first = ((typeof myName === 'function' && myName()) || '').split(' ')[0];
  const owedGroups = S.groups.filter(g => (netBalances(g)[me(g)] || 0) > 0).length;
  const heroAmt = s => esc(s).replace(/([.,]\d{2})(?!.*\d)/, '<span class="cents">$1</span>');
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const quietGreet = `<section class="qhome"><div class="qtop"><div><div class="qdate">${esc(today)}</div><div class="qhi">${hi}${first ? ', ' + esc(first) : ''}.</div></div><button class="gbtn pro gadd" data-a="quickadd">${ms('add')} Add expense</button></div>
    <div class="qlabel">${netAll > 0 ? 'Overall, you’re owed' : netAll < 0 ? 'Overall, you owe' : 'You’re all square'}</div>
    <div class="qhero num ${netAll > 0 ? 'pos' : netAll < 0 ? 'neg' : ''}" data-roll>${netAll ? heroAmt(totals(Object.fromEntries(Object.entries(nt).map(([c, v]) => [c, Math.abs(v)])))) : '<span class="qsq" style="display:inline-flex;vertical-align:middle;margin-right:.25em">' + owMark(34) + '</span>Even'}</div>
    <div class="qsplit">${(() => { const a = Object.values(dt).reduce((x, y) => x + y, 0), b = Object.values(ot).reduce((x, y) => x + y, 0); return Object.keys({ ...dt, ...ot }).length === 1 && a + b > 0 ? `<span class="qbar" role="img" aria-label="Owed to you ${esc(totals(dt))}, you owe ${esc(totals(ot))}"><i class="pos" style="flex:${a}"></i><i class="neg" style="flex:${b}"></i></span>` : ''; })()}<button data-a="nav" data-v="owe"><i class="qd pos"></i><span>Owed to you</span><b class="num">${esc(totals(dt))}</b></button><button data-a="nav" data-v="owe"><i class="qd neg"></i><span>You owe</span><b class="num">${esc(totals(ot))}</b></button><span class="qnote">${netAll > 0 ? `Across ${plural(owedGroups || 1, 'group')}. Nothing you need to do.` : netAll < 0 ? 'One tap clears it. Nobody has to ask.' : 'Nothing open. Enjoy it.'}</span></div>
    <div class="qacts"><button class="qa" data-a="nav" data-v="owe">${ms('handshake', 18)} Settle up</button><button class="qa" data-a="scan">${ms('document_scanner', 18)} Scan a bill</button><button class="qa" data-a="addfriend">${ms('person_add', 18)} Add friend</button><button class="qa" data-a="nav" data-v="rent">${ms('apartment', 18)} Split rent</button><button class="qa" data-a="quickadd">${ms('add', 18)} Add expense</button></div></section>`;
  const greet = isQuiet() ? quietGreet : soft ? `<section class="greet"><div><div class="geyebrow"><i></i>A little clarity, a lot less awkward</div><h1>Life’s better shared${first ? ', ' + esc(first) : ''} <span class="gstar" aria-hidden="true" style="display:inline-flex;vertical-align:middle">${owMark(26)}</span></h1><p>${hi}. Here’s where you stand, with none of the guesswork.</p></div><button class="gbtn pro gadd" data-a="quickadd">${ms('add')} Add expense</button></section>
    <div class="trio"><div class="pc lil"><div class="pch"><span>Your total balance</span><i>${ms('account_balance_wallet', 18)}</i></div><b class="num">${sign}${esc(totals(Object.fromEntries(Object.entries(nt).map(([c, v]) => [c, Math.abs(v)]))))}</b><p>${netAll > 0 ? 'A little peace of mind.' : netAll < 0 ? 'Nothing a quick settle-up can’t fix.' : 'Everyone’s square. Nice.'}</p></div>
      <div class="pc sage"><div class="pch"><span>You’re owed</span><i>${ms('north_east', 18)}</i></div><b class="num">${esc(totals(dt))}</b><p>${owedGroups ? `Across ${plural(owedGroups, 'group')} · good things coming` : 'Nobody owes you right now'}</p></div>
      <div class="pc peach"><div class="pch"><span>You owe</span><i>${ms('south_west', 18)}</i></div><b class="num">${esc(totals(ot))}</b><p>Clear the tab. Keep the good vibes. <button class="lnk" data-a="nav" data-v="owe">Settle up ↗</button></p></div></div>
    <div class="qacts"><button class="qa" data-a="nav" data-v="owe">${ms('handshake', 18)} Settle up</button><button class="qa" data-a="scan">${ms('document_scanner', 18)} Scan a bill</button><button class="qa" data-a="addfriend">${ms('person_add', 18)} Add friend</button><button class="qa" data-a="nav" data-v="rent">${ms('apartment', 18)} Split rent</button><button class="qa" data-a="quickadd">${ms('add', 18)} Add expense</button></div>` : '';
  return (soft ? bar('', false, extra).replace('class="bar"', 'class="bar hidebar homebar"').replace('<span class="barpad"></span>', `<span class="hbrand">${wordmark(24)}</span>`) : bar('Home', false, extra).replace('class="bar"', 'class="bar homebar"').replace('<span class="barpad"></span>', `<span class="hbrand">${LOGO(26)}</span>`)) + body(`${soft ? greet : `<h1 class="large" aria-label="${BRAND}">${wordmark(48)}</h1>`}
    <div class="dash">
    <div class="col">
      ${soft ? '' : `<section class="hero"><div class="htop"><div><div class="eyebrow">Net balance</div><div class="bigm">${sign}${esc(totals(Object.fromEntries(Object.entries(nt).map(([c, v]) => [c, Math.abs(v)]))))}</div><div class="hsub">${hi}. ${netAll > 0 ? "Overall, you're owed money." : netAll < 0 ? 'Overall, you owe a little.' : "You're square with everyone."}</div></div>
        <div class="hstats"><div class="hstat"><div class="hl">${ms('south_west', 14)} You're owed</div><b class="num">${esc(totals(dt))}</b></div><div class="hstat"><div class="hl">${ms('north_east', 14)} You owe</div><b class="num">${esc(totals(ot))}</b></div></div></div>
        <div class="hactions"><button class="hb solid" data-a="nav" data-v="owe">${ms('handshake')} Settle up</button><button class="hb" data-a="scan">${ms('document_scanner')} Scan a bill</button><button class="hb" data-a="addfriend">${ms('person_add')} Add friend</button><button class="hb" data-a="nav" data-v="rent">${ms('apartment')} Split rent</button></div></section>`}
      ${typeof ownSetupCard === 'function' ? ownSetupCard() : ''}
      ${S.groups.length ? quickBar(null) : ''}
      ${soft && S.groups.length ? `<div class="shead"><h2>Your groups <span class="cntp">${S.groups.length}</span></h2><button class="lnk" data-a="nav" data-v="groups">View all groups ${ms('arrow_forward', 16)}</button></div>${groupCards(S.groups.slice(0, 4)).replace(/<button class="gcard gnew"[\s\S]*?<\/button><\/div>$/, '</div>')}` : ''}
      <div class="card flush" ${soft && S.groups.length ? 'hidden' : ''}>${chead('Groups', `<button class="lnk" data-a="newgroup">${ms('add', 16)} New group</button>`)}
        ${S.groups.length ? S.groups.map(g => `<div class="lrow tap" data-a="open" data-id="${g.id}" tabindex="0" role="button">${badge(g, 40)}<div class="grow"><div class="t ell">${esc(g.name)}</div><div class="s row" style="gap:8px">${avs(g)}<span>${plural(g.expenses.filter(e => !e.settle).length, 'expense')}</span></div></div>${balCell(netBalances(g)[me(g)] || 0, g.cur)}</div>`).join('')
          : empty('groups', 'Start with a group', 'A group keeps a trip, your flat or a night out in one place and works out who pays whom.', `<button class="gbtn pro sm" data-a="newgroup">${ms('add')} Make a group</button><button class="gbtn ghost sm" data-a="demostart">${ms('play_circle')} See how it works</button>`)}</div>
      <div class="card flush">${chead('Recent activity', `<button class="lnk" data-a="nav" data-v="activity">See all</button>`)}
        ${recent.length ? recent.slice(0, 6).map(([g, e]) => { const f = effect(e, me(g));
          return `<div class="lrow tap" data-a="open" data-id="${g.id}">${tile(e.cat, 36, e.settle)}<div class="grow"><div class="t ell">${e.settle ? `${esc(name(g, mainPayer(e)))} paid ${esc(name(g, Object.keys(e.values)[0]))}${e.method ? ` <span class="pill">${esc(METHODS[e.method] || e.method)}</span>` : ''}` : esc(e.desc)}</div><div class="s">${e.settle ? 'Payment' : esc(name(g, mainPayer(e))) + ' paid'} · ${esc(g.name)} · ${rel(e.date)}</div></div>${f ? `<div class="amt ${f > 0 ? 'pos' : 'neg'}" style="font-size:14px">${f > 0 ? '+' : '−'}${esc(formatMoney(Math.abs(f), g.cur))}</div>` : ''}</div>`; }).join('') : empty('receipt_long', 'No activity yet', 'Add an expense and it lands here, with who paid and who owes.', `<button class="gbtn pro sm" data-a="quickadd">${ms('add')} Add expense</button>`)}</div>
    </div>
    <div class="col">
      ${S.chats.length ? `<div class="card flush">${chead('Messages', `<button class="lnk" data-a="nav" data-v="chat">Open</button>`)}${S.chats.slice().sort((a, b) => ((b.msgs[b.msgs.length - 1] || {}).ts || b.created) - ((a.msgs[a.msgs.length - 1] || {}).ts || a.created)).slice(0, 3).map(c => { const st = chatStatus(c); return `<div class="lrow tap" data-a="openchat" data-id="${c.id}">${chatAvatar(c, 36)}<div class="grow"><div class="t ell">${esc(c.name)}</div><div class="cst ${st.cls} ell" style="font-size:12.5px;color:var(--t2)">${esc(st.text)}</div></div>${c.unread ? `<span class="udot">${c.unread}</span>` : chatBalance(c)}</div>`; }).join('')}</div>` : ''}
      <div class="card flush">${chead('Friends', `<button class="lnk" data-a="nav" data-v="friends">See all</button>`)}
        ${owedBy.length ? owedBy.map(([f, b]) => `<div class="lrow tap" data-a="friend" data-id="${f.id}">${av(f.name)}<div class="grow"><div class="t ell">${esc(f.name)}</div><div class="s">${b.net > 0 ? 'owes you' : 'you owe'}</div></div><div class="amt ${b.net > 0 ? 'pos' : 'neg'}">${esc(totals(Object.fromEntries(Object.entries(b.tot).map(([c, v]) => [c, Math.abs(v)]))))}</div></div>`).join('')
          : `<div class="empty" style="padding:22px">${ms('verified', 26)}<span>You're square with every friend.</span></div>`}
        <div style="padding:6px 12px 10px"><button class="gbtn ghost sm" data-a="addfriend" style="width:100%">${ms('person_add')} Add a friend</button></div></div>
      <div class="card flush">${chead('Coming up', `<button class="lnk" data-a="nav" data-v="rent">Manage</button>`)}
        ${soon.length ? soon.map(([b, d]) => { const g = S.groups.find(x => x.id === b.g); return `<div class="lrow tap" data-a="nav" data-v="rent">${tile(b.kind === 'sub' ? guessCategory(b.label) : /rent/i.test(b.label) ? 'rent' : 'utilities', 36)}<div class="grow"><div class="t ell">${esc(b.label)}</div><div class="s">${d === 0 ? 'Due today' : d === 1 ? 'Due tomorrow' : 'In ' + d + ' days'} · ${esc(g ? g.name : '')}</div></div><div class="amt" style="font-size:14px">${esc(formatMoney(b.amount, g ? g.cur : '$'))}</div></div>`; }).join('')
          : empty('event_repeat', 'No bills coming up', 'Add rent, internet or a subscription once. Owestar reminds you and splits it every month.', S.groups.length ? `<button class="gbtn sm tonal" data-a="newbill" data-k="bill">${ms('add')} Add a bill</button>` : '')}</div>
    </div></div>`) + fab('Add expense', 'quickadd', false);
}

function friendsScreen() {
  const q = fquery.trim().toLowerCase();
  const list = S.friends.map(f => [f, friendBal(f)]).filter(([f]) => !q || f.name.toLowerCase().includes(q) || (f.email || '').toLowerCase().includes(q)).sort((a, b) => Math.abs(b[1].net) - Math.abs(a[1].net) || a[0].name.localeCompare(b[0].name));
  let owes = {}, owe = {};
  S.friends.forEach(f => Object.entries(friendBal(f).tot).forEach(([c, v]) => v > 0 ? add(owes, c, v) : add(owe, c, -v)));
  return bar('Friends', false, '') + body(`${large('Friends')}
    <div class="stats" style="margin-bottom:20px"><div class="stat"><div class="k">Friends</div><div class="stat-v">${S.friends.length}</div></div><div class="stat"><div class="k">Owed to you</div><div class="stat-v ${Object.keys(owes).length ? 'pos' : ''}">${esc(totals(owes))}</div></div><div class="stat"><div class="k">You owe</div><div class="stat-v ${Object.keys(owe).length ? 'neg' : ''}">${esc(totals(owe))}</div></div></div>
    <input class="field" id="fq" placeholder="Search friends" aria-label="Search friends" value="${esc(fquery)}">
    <div class="card flush">${list.length ? list.map(([f, b]) => { const gs = b.per.map(p => p.g.name); const methods = PAYKEYS.filter(k => f.pay && f.pay[k]);
      return `<div class="lrow tap" data-a="friend" data-id="${f.id}" tabindex="0" role="button">${av(f.name)}<div class="grow"><div class="t ell">${esc(f.name)}</div><div class="s ell">${gs.length ? esc(gs.join(', ')) : 'Not in a group yet'}${methods.length ? ' · ' + esc(methods.map(k => PAY[k].label).join(', ')) : ''}</div></div>${b.net ? `<div class="r"><div class="lab">${b.net > 0 ? 'owes you' : 'you owe'}</div><div class="amt ${b.net > 0 ? 'pos' : 'neg'}">${esc(totals(Object.fromEntries(Object.entries(b.tot).map(([c, v]) => [c, Math.abs(v)]))))}</div></div>` : '<div class="r"><div class="lab">settled up</div></div>'}${ms('chevron_right', 18)}</div>`; }).join('')
      : empty('group', q ? 'No friends match' : 'No friends yet', q ? 'Try another name.' : 'Add the people you share costs with. They don’t need the app to be included.', q ? '' : `<button class="gbtn pro sm" data-a="addfriend">${ms('person_add')} Add friend</button>`)}</div>
  `) + fab('Add friend', 'addfriend', false, 'person_add');
}

function friendScreen() {
  const f = S.friends.find(x => x.id === route.f); if (!f) return friendsScreen();
  const b = friendBal(f), cur = b.cur, abs = Object.fromEntries(Object.entries(b.tot).map(([c, v]) => [c, Math.abs(v)]));
  const shared = []; b.per.forEach(p => p.g.expenses.forEach(e => { if (e.values[p.m.id] || payersOf(e)[p.m.id]) shared.push([p.g, e, p.m]); })); shared.sort((x, y) => y[1].date - x[1].date);
  const methods = PAYKEYS.filter(k => f.pay && f.pay[k]);
  const extra = `<button class="icon" data-a="editfriend" data-id="${f.id}" aria-label="Edit friend" title="Edit">${ms('edit')}</button>`;
  return bar(f.name, true, extra) + body(`
    <div class="card" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:20px">${av(f.name, 0, 64)}<div class="grow"><h2 style="font-size:22px">${esc(f.name)}</h2><div class="muted">${[f.email, f.phone].filter(Boolean).map(esc).join(' · ') || 'No contact details'}${b.per.length ? ' · ' + esc(b.per.map(p => p.g.name).join(', ')) : ''}</div></div>
      <div style="text-align:right"><div class="faint">${b.net > 0 ? `${esc(f.name)} owes you` : b.net < 0 ? `You owe ${esc(f.name)}` : 'All settled'}</div><div class="amt ${b.net > 0 ? 'pos' : b.net < 0 ? 'neg' : ''}" style="font-size:28px;letter-spacing:-.03em">${b.net ? esc(totals(abs)) : '—'}</div></div>
      <div class="actions" style="flex-basis:100%"><button class="gbtn tonal" data-a="iou" data-id="${f.id}" data-dir="owe">${ms('north_east')} I owe ${esc(f.name)}</button><button class="gbtn tonal" data-a="iou" data-id="${f.id}" data-dir="owed">${ms('south_west')} ${esc(f.name)} owes me</button>${b.net < 0 ? `<button class="gbtn pro" data-a="payfriend" data-id="${f.id}">${ms('payments')} Pay ${esc(f.name)}</button><button class="gbtn" data-a="recordfriend" data-id="${f.id}" data-dir="out">${ms('check')} I already paid</button>` : ''}${b.net > 0 ? `<button class="gbtn pro" data-a="requestfriend" data-id="${f.id}">${ms('request_quote')} Request ${esc(formatMoney(b.net, cur))}</button><button class="gbtn" data-a="recordfriend" data-id="${f.id}" data-dir="in">${ms('check')} Mark as paid</button>` : ''}<button class="gbtn" data-a="friendexpense" data-id="${f.id}">${ms('add')} Add expense</button><button class="gbtn" data-a="remindfriend" data-id="${f.id}">${ms('alarm')} Remind me</button></div></div>
    <div class="dash"><div class="col">
      <div class="card flush">${chead('Shared expenses')}${shared.length ? shared.slice(0, 30).map(([g, e, m]) => { const f2 = effect(e, me(g));
        return `<div class="lrow tap" data-a="openex" data-g="${g.id}" data-id="${e.id}">${tile(e.cat, 36, e.settle)}<div class="grow"><div class="t ell">${e.settle ? 'Payment' + (e.method ? ' · ' + esc(METHODS[e.method] || e.method) : '') : esc(e.desc)}</div><div class="s">${esc(name(g, mainPayer(e)))} paid ${esc(formatMoney(e.amount, g.cur))} · ${esc(g.name)} · ${sdate(e.date)}</div></div>${f2 ? `<div class="amt ${f2 > 0 ? 'pos' : 'neg'}" style="font-size:14px">${f2 > 0 ? '+' : '−'}${esc(formatMoney(Math.abs(f2), g.cur))}</div>` : ''}</div>`; }).join('')
        : empty('receipt_long', 'Nothing shared yet', `Add ${f.name} to a group, then add an expense.`, `<button class="gbtn sm tonal" data-a="editfriend" data-id="${f.id}">Add to a group</button>`)}</div>
    </div><div class="col aside">
      <div class="card flush">${chead('By group')}${b.per.length ? b.per.map(p => `<div class="lrow tap" data-a="open" data-id="${p.g.id}">${badge(p.g, 34)}<div class="grow"><div class="t ell">${esc(p.g.name)}</div></div>${p.n ? `<div class="r"><div class="lab">${p.n > 0 ? 'owes you' : 'you owe'}</div><div class="amt ${p.n > 0 ? 'pos' : 'neg'}" style="font-size:14px">${esc(formatMoney(Math.abs(p.n), p.g.cur))}</div></div>` : '<div class="r"><div class="lab">settled</div></div>'}</div>`).join('') : '<div class="lrow"><span class="muted">Not in any group.</span></div>'}</div>
      <div class="card flush">${chead('How to pay ' + f.name, `<button class="lnk" data-a="editfriend" data-id="${f.id}">Edit</button>`)}${methods.length ? methods.map(k => `<div class="lrow"><div class="tile" style="--c:${PAY[k].color};width:34px;height:34px;border-radius:10px">${ms('account_balance_wallet', 18)}</div><div class="grow"><div class="t">${PAY[k].label}</div><div class="s ell">${esc(f.pay[k])}</div></div><button class="icon" data-a="copytext" data-t="${esc(f.pay[k])}" aria-label="Copy">${ms('content_copy', 18)}</button></div>`).join('')
        : `<div class="lrow"><span class="muted">Add ${esc(f.name)}'s Venmo, PayPal, Cash App or bank details to pay in one tap.</span></div>`}</div>
    </div></div>`);
}


// A group that holds just you and one person, so "I owe Sam $5" has somewhere to live. Reuses a group you already share.
function pairGroup(name, create) {
  const nm = (name || '').trim().toLowerCase(); if (!nm) return null;
  const has = g => g.members.some(m => m.id !== me(g) && m.name.trim().toLowerCase() === nm);
  const mine = S.groups.filter(has).sort((x, y) => x.members.length - y.members.length)[0];
  if (mine || !create) return mine || null;
  const nice = name.trim().replace(/^./, c => c.toUpperCase());
  const code = (S.groups[0] && S.groups[0].code) || 'USD', ng = { id: uid(), name: 'You & ' + nice, cur: (S.groups[0] && S.groups[0].cur) || CURRENCIES[code] || '$', code, trip: null, icon: 1, color: 0, members: [{ id: uid(), name: 'You' }, { id: uid(), name: nice }], expenses: [] };
  S.groups.unshift(ng); if (typeof syncFriends === 'function') syncFriends(); save(); return ng;
}
// dir 'owe': you owe them (they paid, you share it alone). dir 'owed': they owe you (you paid, they share it alone).
function openIou(f, dir) {
  const g = pairGroup(f.name, true), m = g.members.find(x => x.id !== me(g) && x.name.trim().toLowerCase() === f.name.trim().toLowerCase());
  openAdd(g, null, { picked: true, paidBy: dir === 'owe' ? m.id : me(g), inc: Object.fromEntries(g.members.map(x => [x.id, dir === 'owe' ? x.id === me(g) : x.id === m.id])), desc: '' });
}
function friendEdit() {
  const isNew = !form.id, ok = form.name.trim() && !(isNew && friendByName(form.name));
  return bar(isNew ? 'Add friend' : 'Edit friend', true, '', true) + body(`
    <div style="display:flex;justify-content:center;margin:4px 0 18px">${av(form.name || '?', 0, 72)}</div>
    <div class="card">
      <label class="flabel" for="fr-name">Name</label><input class="field" id="fr-name" placeholder="e.g. Sam Rivera" value="${esc(form.name)}" autocomplete="off">
      ${isNew && form.name.trim() && friendByName(form.name) ? `<div class="err" style="margin:-6px 0 12px">${ms('info', 16)} You already have a friend called ${esc(form.name.trim())}.</div>` : ''}
      <div class="row" style="gap:12px;align-items:flex-start"><div class="grow"><label class="flabel" for="fr-email">Email <span class="faint">(optional)</span></label><input class="field" id="fr-email" type="email" placeholder="sam@email.com" value="${esc(form.email)}"></div>
      <div class="grow"><label class="flabel" for="fr-phone">Phone <span class="faint">(optional)</span></label><input class="field" id="fr-phone" type="tel" placeholder="+1 555 0100" value="${esc(form.phone)}"></div></div>
    </div>
    <div class="sec">How ${esc(form.name.trim() || 'they')} get${form.name.trim() ? 's' : ''} paid</div>
    <div class="card"><div class="muted" style="margin-bottom:12px">Add any they use. When you owe them, ${BRAND} opens the app with the amount filled in.</div>
      ${PAYKEYS.map(k => `<div class="row" style="gap:12px;margin-bottom:8px"><div class="tile" style="--c:${PAY[k].color};width:32px;height:32px;border-radius:9px">${ms('account_balance_wallet', 17)}</div><label style="width:110px;font-weight:600" for="fp-${k}">${PAY[k].label}</label><input class="field" style="margin:0" id="fp-${k}" data-pay="${k}" placeholder="${esc(PAY[k].hint)}" value="${esc(form.pay[k] || '')}"></div>`).join('')}</div>
    ${S.groups.length ? `<div class="sec">Groups</div><div class="card">${S.groups.map(g => { const inG = g.members.slice(1).some(m => m.name.toLowerCase() === (form.origName || form.name).trim().toLowerCase());
      return `<label class="mrow" style="cursor:pointer"><input type="checkbox" class="chk" data-fg="${g.id}" ${form.groups[g.id] || inG ? 'checked' : ''} ${inG ? 'disabled' : ''}>${badge(g, 28)}<span class="grow">${esc(g.name)}</span>${inG ? '<span class="faint">member</span>' : ''}</label>`; }).join('')}</div>` : ''}
    ${isNew ? '' : `<div class="formfoot" style="justify-content:center"><button class="gbtn sm danger" data-a="delfriend">${ms('delete')} Remove friend</button></div>`}
  `, true) + `<button class="gbtn pro fab" data-a="savefriend" ${ok ? '' : 'disabled'}>${ms('check', 20)} ${isNew ? 'Add friend' : 'Save'}</button>`;
}

function group() {
  const g = G(), net = netBalances(g), m = me(g);
  let spent = 0, mine = 0;
  g.expenses.forEach(e => { if (!e.settle) { spent += e.amount; mine += share(e, m); } });
  const q = query.trim().toLowerCase();
  const ex = g.expenses.filter(e => !q || e.desc.toLowerCase().includes(q) || name(g, mainPayer(e)).toLowerCase().includes(q) || catOf(e.cat).label.toLowerCase().includes(q)).sort((a, b) => b.date - a.date);
  let last = '', rows = '';
  const labOf = e => tripHeader(g, e.date) || MONTHS[new Date(e.date).getMonth()] + ' ' + new Date(e.date).getFullYear(), dayTot = {};
  ex.forEach(e => { if (!e.settle) add(dayTot, labOf(e), e.amount); });
  ex.forEach(e => {
    const lab = labOf(e);
    if (lab !== last) { rows += `<div class="mhead">${esc(lab)}${dayTot[lab] ? `<span class="num">${esc(formatMoney(dayTot[lab], g.cur))}</span>` : ''}</div>`; last = lab; }
    const f = effect(e, m), pays = Object.keys(payersOf(e));
    const side = e.settle ? ['payment', '', formatMoney(e.amount, g.cur)] : f > 0 ? ['you lent', 'pos', formatMoney(f, g.cur)] : f < 0 ? ['you borrowed', 'neg', formatMoney(-f, g.cur)] : ['not involved', 'faint', '—'];
    const paidLine = e.settle ? `${esc(name(g, mainPayer(e)))} paid ${esc(name(g, Object.keys(e.values)[0]))}${e.method ? ' · ' + esc(METHODS[e.method] || e.method) : ''}${e.confirmed ? ' · ✓ confirmed' : ''}` : pays.length > 1 ? `${esc(name(g, mainPayer(e)))} + ${pays.length - 1} paid ${esc(formatMoney(e.amount, g.cur))}` : `${esc(name(g, mainPayer(e)))} paid ${esc(formatMoney(e.amount, g.cur))}${e.origCur ? ' (' + esc(fmtCur(e.origAmount, e.origCur)) + ')' : ''}`;
    rows += `<div class="lrow ex swrow ${e.settle ? '' : 'tap'}" data-swd="ex" ${e.settle ? '' : `data-a="edit" tabindex="0" role="button"`} data-id="${e.id}">${tile(e.cat, 38, e.settle)}
      <div class="grow"><div class="t ell">${e.settle ? 'Payment' : esc(e.desc)}${e.items ? `<span class="pill">${ms('receipt', 12)} ${e.items.length} items</span>` : ''}${e.receipt ? `<span class="pill">${ms('attach_file', 12)}</span>` : ''}</div><div class="s ell">${paidLine} · ${sdate(e.date)}${e.notes ? ' · ' + esc(e.notes) : ''}</div></div>
      <div class="r"><div class="lab ${side[1]}">${side[0]}</div><div class="amt ${side[1]}" style="font-size:14px">${esc(side[2])}</div></div>
      <button class="icon del" data-a="delex" data-id="${e.id}" aria-label="Delete ${esc(e.desc)}" title="Delete">${ms('delete', 16)}<span class="dl">Remove</span></button></div>`;
  });
  const tr = settlePlan(g);
  const extra = `<button class="icon" data-a="search" aria-label="Search" title="Search (${MODK}F)">${ms(searching ? 'close' : 'search')}</button><button class="icon" data-a="scan" aria-label="Scan a bill" title="Scan a bill">${ms('document_scanner')}</button><button class="icon" data-a="sharegroup" aria-label="Share link" title="Share with people who don't have the app">${ms('link')}</button><button class="icon" data-a="gmenu" aria-label="More">${ms('more_horiz')}</button>`;
  const myBal = net[m] || 0;
  return bar(g.name, true, extra) + body(`${large(g.name)}<input type="file" id="stfile" accept=".csv,text/csv" hidden>
    ${g.trip && g.trip.start ? `<div class="tripchip">${ms('flight_takeoff', 16)} ${esc(tripLabel(g))}</div>` : ''}
    <div class="stats" style="margin-bottom:20px"><div class="stat"><div class="k">Group spent</div><div class="stat-v">${esc(formatMoney(spent, g.cur))}</div></div><div class="stat"><div class="k">Your share</div><div class="stat-v">${esc(formatMoney(mine, g.cur))}</div></div><div class="stat"><div class="k">${myBal > 0 ? "You're owed" : myBal < 0 ? 'You owe' : 'Your balance'}</div><div class="stat-v ${myBal > 0 ? 'pos' : myBal < 0 ? 'neg' : ''}">${myBal ? esc(formatMoney(Math.abs(myBal), g.cur)) : 'Settled'}</div></div></div>
    <div class="dash"><div class="col">
      ${quickBar(g)}
      ${searching ? `<input class="field" id="q" placeholder="Search expenses, people or categories" aria-label="Search" value="${esc(query)}" style="margin:0">` : ''}
      <div class="card flush">${ex.length ? rows : empty(q ? 'search' : 'receipt_long', q ? 'No matches' : 'No expenses yet', q ? `Nothing matches “${q}”.` : 'Type it like a text (“dinner 42”), snap the receipt, or add it by hand.', q ? '' : `<button class="gbtn pro sm" data-a="add">${ms('add')} Add expense</button><button class="gbtn ghost sm" data-a="scan">${ms('document_scanner')} Scan a bill</button>`)}</div>
    </div><div class="col aside">
      <div class="card flush">${chead('Balances', `<button class="lnk" data-a="explain" data-m="${m}" title="See exactly how your balance is worked out">${ms('calculate', 16)} Why this number?</button>`)}${g.members.map(x => `<div class="lrow tap" data-a="explain" data-m="${x.id}" title="See how ${esc(x.name)}'s balance is worked out">${av(x.name)}<div class="grow"><div class="t ell">${esc(x.name)}</div></div>${balCell(net[x.id] || 0, g.cur, x.id === m)}</div>`).join('')}
        <div style="padding:8px 14px 14px;display:flex;gap:8px"><button class="gbtn pro sm grow" data-a="settle" ${tr.length ? '' : 'disabled'}>${ms('handshake')} Settle up</button><button class="gbtn sm grow" data-a="remind">${ms('notifications_active')} Remind</button></div></div>
      ${budgetCard(g, spent)}
      ${tr.length ? `<div class="card"><div class="faint" style="margin-bottom:6px">Fewest payments to settle</div>${tr.map(t => `<div class="row" style="padding:5px 0;font-size:13.5px">${av(name(g, t.from), 1)}${ms('arrow_forward', 14)}${av(name(g, t.to), 1)}<span class="grow ell">${esc(name(g, t.from))} → ${esc(name(g, t.to))}</span><b class="num">${esc(formatMoney(t.amount, g.cur))}</b></div>`).join('')}</div>` : ''}
    </div></div>
  `) + fab('Add expense', 'add');
}

const TYPES = { equal: 'Equally', exact: 'Amounts', percent: '%', shares: 'Shares' };
const HOW = { equal: ['Equally', 'Everyone pays the same'], exact: ['Exact amounts', 'Type what each person owes'], percent: ['Percentages', 'e.g. 60% and 40%'], shares: ['Shares', 'e.g. 2 for a couple, 1 each'] };
const incCount = () => Object.values(form.inc || {}).filter(Boolean).length;
// A plain-English line under the split, so nobody has to decode the numbers.
function splitSentence(g, amt, shares) {
  const ids = Object.keys(shares).filter(id => shares[id] > 0), nm = id => id === me(g) ? 'you' : name(g, id);
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const vals = ids.map(id => shares[id]), same = vals.every(v => Math.abs(v - vals[0]) <= 1);
  const payer = form.multi ? 'the payers' : nm(form.paidBy);
  if (ids.length === 1) return `<b>${esc(cap(nm(ids[0])))}</b> owe${ids[0] === me(g) ? '' : 's'} the whole ${esc(formatMoney(amt, g.cur))}${ids[0] === form.paidBy && !form.multi ? ', so nobody owes anyone.' : ' to ' + esc(payer) + '.'}`;
  if (same) return `${esc(formatMoney(amt, g.cur))} split between ${esc(list(ids.map(nm)))}: <b>${esc(formatMoney(vals[0], g.cur))} each</b>.`;
  return ids.map(id => `${esc(cap(nm(id)))} <b>${esc(formatMoney(shares[id], g.cur))}</b>`).join(' · ');
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const MORE_TYPES = { seats: 'Seats', days: 'Days', usage: 'Usage', adjust: 'Adjust' };
function addScreen() {
  const g = G(), amt = formAmt(g), foreign = form.cur && form.cur !== groupCode(g);
  const r = formShares(g, amt);
  const payProb = form.multi && amt > 0 ? (() => { const s = Object.values(form.paid).reduce((a, v) => a + (parseMoney(v) || 0), 0); return s === amt ? null : `Paid amounts add up to ${formatMoney(s, g.cur)} of ${formatMoney(amt, g.cur)}`; })() : null;
  const ok = form.desc.trim() && r.shares && !payProb;
  const isMore = form.type in MORE_TYPES;
  const unit = { exact: g.cur, percent: '%', shares: 'shares', seats: 'seats', days: 'days', usage: 'units', adjust: '+/− ' + g.cur }[form.type];
  const help = { adjust: 'Split equally, then add or take away a fixed amount for anyone (e.g. +5 for an extra drink).', seats: 'For family or team plans: give each person the number of seats they use.', days: 'Split by days or nights each person stayed.', usage: 'Split by usage, e.g. kWh, GB or room size.' }[form.type];
  return bar(form.id ? 'Edit expense' : 'Add expense', true, `<span class="faint">${esc(g.name)}</span>`, true) + body(`
    <div class="card" style="text-align:center;padding:22px 20px 16px">
      <div style="display:flex;justify-content:center;margin-bottom:6px">${tile(form.cat, 52)}</div>
      <div class="amountbox"><button class="curbtn" data-a="pickcur" title="Paid in another currency?">${esc(foreign ? (CURRENCIES[form.cur] || form.cur + ' ') : g.cur)}${ms('keyboard_arrow_down', 16)}</button><input class="field big" id="f-amount" inputmode="decimal" enterkeyhint="next" placeholder="0.00" aria-label="Amount" value="${esc(form.amountRaw != null ? form.amountRaw : form.amount)}" autocomplete="off">${calcHint(form.amountRaw, (G() || {}).cur)}</div>
      ${foreign ? `<div class="fxrow"><span>1 ${esc(form.cur)} =</span><input class="field mini" id="f-rate" inputmode="decimal" placeholder="rate" value="${esc(form.rate)}" aria-label="Exchange rate"><span>${esc(groupCode(g))}</span><button class="gbtn sm tonal" data-a="getrate">${ms('sync_alt', 16)} Today's rate</button>${amt > 0 ? `<b class="num">= ${esc(formatMoney(amt, g.cur))}</b>` : ''}</div><div class="faint" style="margin-bottom:8px">Everyone settles in ${esc(groupCode(g))}, so no one has to do the conversion.</div>${(() => { const lk = (g.rates || {})[form.cur]; return lk && +lk === +form.rate ? `<div class="faint" style="margin-bottom:8px">${ms('lock', 14)} Trip rate: 1 ${esc(form.cur)} = ${esc(String(lk))} ${esc(groupCode(g))} for every expense in this group. <button class="lnk" data-a="rateunlock" style="padding:0">Unlock</button></div>` : `<div style="margin-bottom:10px"><button class="chip" data-a="ratelocktog" aria-pressed="${!!form.ratelock}" style="padding:4px 12px">${ms('lock', 14)} Use this rate for the whole trip</button></div>`; })()}` : ''}
      <input class="field descin" id="f-desc" enterkeyhint="done" placeholder="What was it for?" aria-label="What was it for?" value="${esc(form.desc)}" autocomplete="off" style="margin:8px 0 12px">
      <div class="chips" role="group" aria-label="Category">${[...new Set([form.cat, ...QUICK_CATS])].map(k => `<button class="chip" style="--cc:${catOf(k).color}" data-a="cat" data-c="${k}" aria-pressed="${form.cat === k}">${tile(k, 24)}${esc(catOf(k).label)}</button>`).join('')}<button class="chip" data-a="allcats">${ms('apps', 18)} All categories</button></div>
    </div>
    <div class="sec">Paid by</div>
    ${form.multi ? `<div class="card">${g.members.map(m => `<div class="mrow">${av(m.name, 1)}<div class="grow">${esc(m.name)}</div><input class="field mini" data-paid="${m.id}" inputmode="decimal" placeholder="0.00" aria-label="${esc(m.name)} paid" value="${esc(form.paid[m.id] || '')}"></div>`).join('')}${payProb ? `<div class="err">${ms('info', 16)} ${esc(payProb)}</div>` : ''}<button class="lnk" data-a="single" style="margin-top:8px">Back to one person</button></div>`
      : `<div class="pickrow" data-a="payer" tabindex="0" role="button">${av(name(g, form.paidBy), 1)}<div class="grow" style="font-weight:600">${esc(name(g, form.paidBy))}</div><span class="chg">Change</span></div>`}
    <div class="sec">Split between</div>
    <div class="card"><div class="whochips" role="group" aria-label="Who is this expense for?">${g.members.map(m => `<button class="who" data-a="incm" data-m="${m.id}" aria-pressed="${!!form.inc[m.id]}">${av(m.name, 1)}<span>${esc(m.id === me(g) ? 'You' : m.name)}</span>${form.inc[m.id] ? ms('check', 16) : ''}</button>`).join('')}</div>
      <div class="whoquick"><button class="lnk" data-a="incall">Everyone</button><span class="faint">·</span><button class="lnk" data-a="incpair">Just me and ${esc(name(g, form.paidBy === me(g) ? (g.members.find(m => m.id !== me(g)) || {}).id : form.paidBy))}</button><span class="faint">·</span><button class="lnk" data-a="incnone">Clear</button><span class="grow"></span><span class="faint">${incCount()} of ${g.members.length} people</span></div></div>
    <div class="sec">How to split it</div>
    <div class="card"><div class="howgrid" role="radiogroup" aria-label="How to split">${Object.entries(HOW).map(([k, [l, d]]) => `<button class="how" role="radio" data-a="type" data-t="${k}" aria-checked="${form.type === k}"><b>${l}</b><span>${d}</span></button>`).join('')}<button class="how" role="radio" data-a="moretypes" aria-checked="${isMore}"><b>${isMore ? MORE_TYPES[form.type] : 'More'} ▾</b><span>${isMore ? 'Change' : 'Seats, nights, usage, extras'}</span></button></div>
      ${help ? `<div class="muted" style="margin:4px 2px 10px">${help}</div>` : ''}
      ${incCount() ? '' : `<div class="err">${ms('info', 16)} Pick at least one person above.</div>`}
      ${g.members.filter(m => form.inc[m.id]).map(m => `<div class="mrow pcol" style="--pc:${pcolor(g, m.id)}">${av(m.name, 1)}<div class="grow">${esc(m.name)}</div>${form.type !== 'equal' ? `<input class="field mini" data-v="${m.id}" inputmode="decimal" aria-label="${esc(m.name)} ${esc(unit)}" placeholder="${esc(unit)}" value="${esc(form.v[m.id] || '')}">` : ''}<div class="share">${r.shares ? esc(formatMoney(r.shares[m.id] || 0, g.cur)) : ''}</div></div>`).join('')}
      ${coverBar(g, amt)}
      ${r.prob ? `<div class="err">${ms('info', 16)} ${esc(r.prob)}${(form.type === 'exact' || form.type === 'percent') && /still to assign/.test(r.prob) ? ` <button class="lnk" data-a="fillrest">Split what's left evenly</button>` : ''}</div>` : ''}
      ${r.shares && amt > 0 ? `<div class="splitsum">${ms('info', 16)}<span>${splitSentence(g, amt, r.shares)}</span></div>` : ''}
      ${form.usingDef && g.defSplit ? `<div class="defnote">${ms('bookmark', 16)}<span class="grow">Using ${esc(g.name)}’s default split</span><button class="lnk" data-a="defclear">Remove default</button></div>` : `<label class="defchk"><input type="checkbox" id="f-def" ${form.makeDef ? 'checked' : ''}> Use this split for every new expense in ${esc(g.name)}</label>`}</div>
    ${form.items ? `<div class="sec">Receipt items</div><div class="card flush">${form.items.map(it => `<div class="lrow" style="min-height:44px"><span class="grow ell">${esc(it.name)}</span><span class="faint ell" style="max-width:45%">${esc(it.who.map(id => name(g, id)).join(', '))}</span><b class="num">${esc(formatMoney(it.price, g.cur))}</b></div>`).join('')}</div>` : ''}
    <div class="sec">Details</div>
    <div class="card"><label class="row" style="cursor:pointer;margin-bottom:12px"><span class="muted grow" style="font-size:14px">Date</span><input type="date" id="f-date" value="${esc(form.date)}" class="datein"></label>
      <textarea class="field" id="f-notes" placeholder="Notes (optional)" aria-label="Notes" style="margin-bottom:10px">${esc(form.notes)}</textarea>
      ${form.id && ((G() || { expenses: [] }).expenses.find(x => x.id === form.id) || {}).repeatOf ? '' : `<label class="row" style="margin-bottom:12px"><span class="muted grow" style="font-size:14px">${ms('event_repeat', 16)} Repeat</span><select id="f-repeat" class="datein">${[['', 'Never'], ...Object.entries(EVERY).map(([k, v]) => [k, v[0]])].map(([k, l]) => `<option value="${k}" ${(form.repeat || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`}
      <div class="actions"><label class="gbtn sm" style="cursor:pointer">${ms('attach_file')} ${form.receipt ? 'Replace receipt' : 'Attach receipt'}<input type="file" id="f-receipt" accept="image/*" hidden></label>${form.receipt ? `<button class="gbtn sm" data-a="viewreceipt">${ms('image')} View receipt</button>` : ''}</div></div>
    ${form.id ? expenseTalk(g, g.expenses.find(x => x.id === form.id)) : ''}
    ${form.id ? `<div class="formfoot" style="justify-content:center"><button class="gbtn sm" data-a="dupform">${ms('content_copy')} Duplicate</button><button class="gbtn sm danger" data-a="delform">${ms('delete')} Delete expense</button></div>` : ''}
  `, true) + `<button class="gbtn pro fab" data-a="saveex" ${ok ? '' : 'disabled'}>${ms('check', 20)} Save expense</button>`;
}
function formShares(g, amt) {
  if (!(amt > 0)) return { shares: null, prob: null };
  try {
    if (form.type === 'adjust') {
      const ids = g.members.map(m => m.id).filter(id => form.inc[id]), adj = Object.fromEntries(ids.map(id => [id, Math.round((parseFloat(String(form.v[id] || '').replace(/[^0-9.-]/g, '')) || 0) * 100)]));
      const rest = amt - Object.values(adj).reduce((a, b) => a + b, 0);
      if (rest < 0) return { shares: null, prob: 'Adjustments are bigger than the total.' };
      const base = largestRemainder(rest, ids.slice().sort().map(id => [id, 1])), out = {};
      ids.forEach(id => { out[id] = (base[id] || 0) + adj[id]; if (out[id] < 0) throw { message: 'A share went below zero.' }; });
      return { shares: out, prob: null };
    }
    const t = form.type in MORE_TYPES ? 'shares' : form.type;
    return { shares: splitAmount(amt, t, vals()), prob: null };
  } catch (e) { return { shares: null, prob: e.remaining == null ? e.message : e.remaining > 0 ? `${formatMoney(e.remaining, g.cur)} still to assign` : `${formatMoney(-e.remaining, g.cur)} too much assigned` }; }
}
function formAmt(g) { const a = parseMoney(form.amount); if (!(a > 0)) return a; return form.cur && form.cur !== groupCode(g) ? Math.round(a * (parseFloat(form.rate) || 0)) : a; }
function vals() {
  if (form.type === 'equal') return Object.fromEntries(Object.keys(form.inc).filter(k => form.inc[k]).map(k => [k, 1]));
  return Object.fromEntries(Object.entries(form.v).filter(([k]) => form.inc[k]).map(([k, v]) => [k, form.type === 'exact' ? (parseMoney(v) || 0) : (parseFloat(v) || 0)]));
}

function settleScreen() {
  const g = G(), tr = settlePlan(g);
  return bar('Settle up', true, `<span class="faint">${esc(g.name)}</span>`, true) + body(`${large('Settle up')}` + (tr.length ? `<div class="sec">${tr.length === 1 ? '1 payment settles everyone' : tr.length + ' payments settle everyone'}</div>
    <div class="card flush">${tr.map((t, i) => { const mine = t.from === me(g), theirs = t.to === me(g);
      return `<div class="lrow">${av(name(g, t.from), 1)}${ms('arrow_forward', 16)}${av(name(g, t.to), 1)}<div class="grow"><div class="t">${esc(name(g, t.from))} pays ${esc(name(g, t.to))}</div><div class="s num">${esc(formatMoney(t.amount, g.cur))}</div></div>
      ${mine ? `<button class="gbtn pro sm" data-a="paygroup" data-i="${i}">${ms('payments')} Pay</button>` : theirs ? `<button class="gbtn tonal sm" data-a="reqgroup" data-i="${i}">Request</button>` : ''}<button class="gbtn sm" data-a="paid" data-i="${i}">Mark paid</button></div>`; }).join('')}</div>
    ${tr.length > 1 ? `<button class="gbtn tonal" data-a="paidall" style="width:100%;margin:12px 0 4px">${ms('check')} Mark all ${tr.length} as paid</button>` : ''}
    <div class="muted" style="padding:10px 4px">${BRAND} never holds your money. Pay through Venmo, PayPal, Cash App, your bank or cash, then it's recorded here.</div>`
    : `<div class="card">${empty('verified', "Everyone's square", 'Nothing to pay back in this group.')}</div>`), true);
}

function rentScreen() {
  const d = new Date(), k = mKey(d), mon = MONTHS[d.getMonth()].slice(0, 3), mine = {};
  const card = b => { const g = S.groups.find(x => x.id === b.g); if (!g) return '';
    const who = b.who && b.who.length ? b.who : g.members.map(m => m.id);
    const sh = splitAmount(b.amount, 'equal', Object.fromEntries(who.map(id => [id, 1])))[me(g)] || 0; add(mine, g.cur, sh);
    const done = b.logged.includes(k);
    return `<div class="lrow swrow" data-swd="bill" data-id="${b.id}">${tile(b.kind === 'sub' ? guessCategory(b.label) : /rent/i.test(b.label) ? 'rent' : guessCategory(b.label) === 'general' ? 'utilities' : guessCategory(b.label), 40)}<div class="grow"><div class="t ell">${esc(b.label)} <span class="faint" style="font-weight:500">· ${esc(formatMoney(b.amount, g.cur))}/mo</span></div><div class="s ell">${esc(g.name)} · ${b.kind === 'sub' ? 'renews' : 'due'} the ${ord(b.due)} · ${b.paidBy === me(g) ? 'you pay' : esc(name(g, b.paidBy)) + ' pays'}${b.kind === 'sub' ? ' · ' + plural(who.length, 'seat') : ''}</div></div>
      <div class="r"><div class="lab">your share</div><div class="amt" style="font-size:14px">${esc(formatMoney(sh, g.cur))}</div></div>
      ${done ? `<span class="pos" style="font-weight:650;font-size:12.5px;white-space:nowrap;width:86px;text-align:center">✓ ${mon} split</span>` : `<button class="gbtn sm tonal" data-a="logbill" data-id="${b.id}" style="width:86px">Split ${mon}</button>`}<button class="icon" data-a="remindbill" data-id="${b.id}" title="Remind me" aria-label="Remind me about ${esc(b.label)}">${ms('alarm', 18)}</button><button class="icon del" data-a="delbill" data-id="${b.id}" aria-label="Remove ${esc(b.label)}" title="Remove">${ms('delete', 16)}<span class="dl">Remove</span></button></div>`; };
  const bills = S.bills.filter(b => b.kind !== 'sub').map(card).join(''), subs = S.bills.filter(b => b.kind === 'sub').map(card).join('');
  return bar('Rent & subscriptions', false, (S.bills || []).length ? `<button class="gbtn sm" data-a="billsics" title="Add every bill to your calendar, repeating, with a reminder the day before">${ms('event', 18)} Add to calendar</button>` : '') + body(`${large('Rent & subs')}
    <div class="stats" style="margin-bottom:20px"><div class="stat"><div class="k">Your share each month</div><div class="stat-v">${esc(totals(mine))}</div></div><div class="stat"><div class="k">Monthly bills</div><div class="stat-v">${S.bills.filter(b => b.kind !== 'sub').length}</div></div><div class="stat"><div class="k">Subscriptions</div><div class="stat-v">${S.bills.filter(b => b.kind === 'sub').length}</div></div></div>
    <div class="stack"><div class="card flush">${chead('Monthly bills', `<button class="lnk" data-a="newbill" data-k="bill">${ms('add', 16)} Add bill</button>`)}${bills || empty('home', 'No bills yet', 'Add rent, internet or any bill that repeats each month. Then split it in one tap.', `<button class="gbtn sm tonal" data-a="newbill" data-k="bill">${ms('add')} Add a bill</button>`)}</div>
    <div class="card flush">${chead('Shared subscriptions', `<button class="lnk" data-a="newbill" data-k="sub">${ms('add', 16)} Add subscription</button>`)}${subs || empty('smart_toy', 'No subscriptions yet', 'Share AI tools, streaming, music, software or a gym membership and see what each person owes.', `<button class="gbtn sm tonal" data-a="newbill" data-k="sub">${ms('add')} Add a subscription</button>`)}</div></div>
  `) + fab('Add', 'newbill', !S.groups.length);
}
function billForm() {
  const g = S.groups.find(x => x.id === form.g), amt = parseMoney(form.amount), due = parseInt(form.due, 10);
  const who = form.kind === 'sub' ? Object.keys(form.who).filter(k => form.who[k]) : g.members.map(m => m.id);
  const ok = form.label.trim() && amt > 0 && due >= 1 && due <= 28 && who.length;
  const each = ok ? splitAmount(amt, 'equal', Object.fromEntries(who.map(id => [id, 1])))[me(g)] || 0 : null;
  return bar(form.kind === 'sub' ? 'New subscription' : 'New monthly bill', true, '', true) + body(`
    ${form.kind === 'sub' ? `<div class="sec">Popular</div><div class="chips chipwrap">${SUB_PRESETS.map(p => `<button class="chip" data-a="preset" data-p="${esc(p)}" aria-pressed="${form.label === p}">${tile(guessCategory(p), 22)}${esc(p)}</button>`).join('')}</div>` : ''}
    <div class="card"><label class="flabel" for="b-label">Name</label><input class="field" id="b-label" placeholder="${form.kind === 'sub' ? 'ChatGPT Plus, Netflix…' : 'Rent, Internet…'}" value="${esc(form.label)}">
      <div class="row" style="gap:12px"><div class="grow"><label class="flabel" for="b-amount">Price each month (${esc(g.cur)})</label><input class="field" id="b-amount" inputmode="decimal" placeholder="0.00" value="${esc(form.amount)}"></div>
      <div class="grow"><label class="flabel" for="b-due">${form.kind === 'sub' ? 'Renews on day' : 'Due on day'}</label><input class="field" id="b-due" inputmode="numeric" placeholder="1–28" value="${esc(form.due)}"></div></div>
      <label class="flabel">Shared with</label><div class="pickrow" data-a="billgroup">${badge(g, 28)}<div class="grow">${esc(g.name)} · ${(g.members.length === 1 ? '1 person' : g.members.length + ' people')}</div><span class="chg">Change</span></div>
      <label class="flabel">Who pays it</label><div class="pickrow" data-a="billpayer" style="margin:0">${av(name(g, form.paidBy), 1)}<div class="grow">${esc(name(g, form.paidBy))}</div><span class="chg">Change</span></div></div>
    ${form.kind === 'sub' ? `<div class="sec">Who uses it</div><div class="card">${g.members.map(m => `<label class="mrow" style="cursor:pointer"><input type="checkbox" class="chk" data-w="${m.id}" ${form.who[m.id] ? 'checked' : ''}>${av(m.name, 1)}<span class="grow">${esc(m.name)}</span></label>`).join('')}</div>` : ''}
    ${each != null ? `<div class="muted" style="padding:12px 4px">Split equally between ${who.length}: <b>${esc(formatMoney(each, g.cur))}</b> each per month.</div>` : ''}
  `, true) + `<button class="gbtn pro fab" data-a="savebill" ${ok ? '' : 'disabled'}>${ms('check', 20)} Save</button>`;
}

function oweScreen() {
  const rows = S.friends.map(f => [f, friendBal(f)]).filter(([, b]) => b.net);
  const owe = rows.filter(([, b]) => b.net < 0), owed = rows.filter(([, b]) => b.net > 0);
  const { ot, dt } = allTotals(), hist = payments();
  const absT = b => totals(Object.fromEntries(Object.entries(b.tot).map(([c, v]) => [c, Math.abs(v)])));
  const row = ([f, b], mine) => `<div class="lrow orow">${av(f.name)}<div class="grow tap" data-a="friend" data-id="${f.id}"><div class="t">${mine ? 'You owe ' + esc(f.name) : esc(f.name) + ' owes you'}</div><div class="s ell">${esc(b.per.filter(p => p.n).map(p => p.g.name).join(', '))}</div></div><div class="amt ${mine ? 'neg' : 'pos'}">${esc(absT(b))}</div>
    <div class="oact">${mine ? `<button class="gbtn pro sm" data-a="payfriend" data-id="${f.id}">${ms('payments')} Pay</button>` : `<button class="gbtn pro sm" data-a="requestfriend" data-id="${f.id}">${ms('request_quote')} Request</button><button class="gbtn sm" data-a="recordfriend" data-id="${f.id}" data-dir="in" title="Mark as paid" aria-label="Mark ${esc(f.name)} as paid">${ms('check', 16)} Mark paid</button>`}<button class="gbtn sm oghost" data-a="payplan" data-id="${f.id}" aria-label="${mine ? 'Pay in parts' : 'Let them pay in parts'}" title="${mine ? 'Pay in parts' : 'Let them pay in parts'}">${ms('calendar_month', 16)} In parts</button></div></div>`;
  const noMe = !PAYKEYS.some(k => S.me.pay[k]);
  return bar('Owe & pay', false, owed.length > 1 ? `<button class="gbtn sm" data-a="nudgeall">${ms('campaign')} Remind everyone</button>` : '') + body(`${large('Owe & pay')}
    <div class="stats" style="margin-bottom:20px"><div class="stat"><div class="k">You owe</div><div class="stat-v ${Object.values(ot).some(Boolean) ? 'neg' : ''}">${esc(totals(ot))}</div></div><div class="stat"><div class="k">You're owed</div><div class="stat-v ${Object.values(dt).some(Boolean) ? 'pos' : ''}">${esc(totals(dt))}</div></div><div class="stat"><div class="k">Payments recorded</div><div class="stat-v">${hist.length}</div></div></div>
    ${noMe && owed.length ? `<div class="card row" style="margin-bottom:20px;background:var(--p-soft);border-color:transparent">${ms('account_balance_wallet', 22)}<div class="grow"><b>Get paid faster</b><div class="muted">Add your Venmo, PayPal or bank details so requests include a pay link.</div></div><button class="gbtn pro sm" data-a="mypay">Add details</button></div>` : ''}
    <div class="dash even"><div class="col">
      <div class="card flush">${chead('You owe')}${owe.length ? owe.map(x => row(x, true)).join('') : empty('verified', 'You owe nobody', 'Nothing to pay right now. Enjoy it.')}</div>
    </div><div class="col">
      <div class="card flush">${chead('Owed to you')}${owed.length ? owed.map(x => row(x, false)).join('') : empty('savings', 'Nobody owes you', 'When a friend owes you, they show up here with a one-tap reminder.')}</div>
    </div></div>
    <div class="sec">Payment history</div>
    <div class="card flush">${hist.length ? hist.slice(0, 40).map(([g, e]) => { const from = name(g, mainPayer(e)), to = name(g, Object.keys(e.values)[0]).replace(/^You$/, 'you'), m = me(g), out = mainPayer(e) === m, inn = Object.keys(e.values)[0] === m;
      return `<div class="lrow">${tile('general', 36, true)}<div class="grow"><div class="t ell">${esc(from)} paid ${esc(to)}${e.method ? `<span class="pill">${esc(METHODS[e.method] || e.method)}</span>` : ''}</div><div class="s ell">${esc(g.name)} · ${sdate(e.date)}${e.notes ? ' · ' + esc(e.notes) : ''}</div></div><div class="amt ${inn ? 'pos' : out ? 'neg' : ''}" style="font-size:14px">${inn ? '+' : out ? '−' : ''}${esc(formatMoney(e.amount, g.cur))}</div><button class="icon del" data-a="undopay" data-g="${g.id}" data-id="${e.id}" aria-label="Delete payment" title="Delete payment">${ms('close', 16)}</button></div>`; }).join('')
      : empty('payments', 'No payments yet', 'When you pay a friend or get paid back, it’s logged here so the balance stays honest.')}</div>
  `);
}

function totalScreen() {
  const n = new Date(), inR = t => range === 'all' || (new Date(t).getMonth() === n.getMonth() && new Date(t).getFullYear() === n.getFullYear());
  const cur = S.groups[0] ? S.groups[0].cur : '$', byCat = {}, months = {}; let mine = 0, paid = 0, spend = 0;
  const rows = S.groups.map(g => { let t = 0, s = 0; g.expenses.forEach(e => { if (e.settle) return; const sh = share(e, me(g)); if (g.cur === cur) add(months, mKey(new Date(e.date)), sh); if (!inR(e.date)) return; t += e.amount; s += sh; if (g.cur === cur) { add(byCat, '§' + e.cat, sh); paid += paidBy(e, me(g)); spend += e.amount; } }); if (g.cur === cur) mine += s; return { g, t, s }; }).sort((a, b) => b.t - a.t);
  const cats = Object.entries(byCat).filter(([, v]) => v > 0).map(([k, v]) => [k.slice(1), v]).sort((a, b) => b[1] - a[1]);
  let acc = 0; const stops = cats.map(([k, v]) => { const a0 = acc / mine * 100; acc += v; return `${catOf(k).color} ${a0.toFixed(2)}% ${(acc / mine * 100).toFixed(2)}%`; });
  const big = (rows[0] && rows[0].t) || 1;
  const last6 = []; for (let i = 5; i >= 0; i--) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); last6.push([MONTHS[d.getMonth()].slice(0, 3), months[mKey(d)] || 0, i === 0]); }
  const mmax = Math.max(1, ...last6.map(x => x[1]));
  return bar('Insights', false, `<div class="seg inline" role="group" aria-label="Range"><button data-a="range" data-r="month" aria-pressed="${range === 'month'}">${MONTHS[n.getMonth()]}</button><button data-a="range" data-r="all" aria-pressed="${range === 'all'}">All time</button></div><button class="gbtn sm" data-a="exportall">${ms('download')} Export CSV</button>`) + body(`${large('Insights')}
    <button class="card recapcta" data-a="recap"><span class="rcic">${ms('auto_awesome', 22)}</span><div class="grow"><div class="ft">Your ${n.getFullYear()} in review</div><div class="muted">What you split, with whom, and the month it all happened</div></div><span class="gold max">Max</span></button>
    <div class="stats" style="margin-bottom:20px"><div class="stat"><div class="k">Your share</div><div class="stat-v">${esc(formatMoney(mine, cur))}</div></div><div class="stat"><div class="k">You paid</div><div class="stat-v">${esc(formatMoney(paid, cur))}</div></div><div class="stat"><div class="k">Groups spent</div><div class="stat-v">${esc(formatMoney(spend, cur))}</div></div></div>
    <div class="dash even"><div class="col">
      <div class="card">${chead('Where your share went').replace('class="chead"', 'class="chead" style="padding:0 0 6px"')}<div class="donut" style="background:${stops.length ? 'conic-gradient(' + stops.join(',') + ')' : 'var(--s2)'}"><div><div class="faint">${range === 'month' ? MONTHS[n.getMonth()] : 'All time'}</div><div style="font-size:24px;font-weight:750;letter-spacing:-.03em" class="num">${esc(formatMoney(mine, cur))}</div></div></div>
        ${cats.slice(0, 8).map(([k, v]) => `<div class="row" style="padding:6px 0">${tile(k, 30)}<div class="grow"><div class="row"><span class="grow ell" style="font-weight:600">${esc(catOf(k).label)}</span><span class="faint" style="margin-right:8px">${Math.round(v / mine * 100)}%</span><b class="num">${esc(formatMoney(v, cur))}</b></div><div class="meter"><i style="width:${(v / mine * 100).toFixed(1)}%;background:${catOf(k).color}"></i></div></div></div>`).join('') || `<div class="muted" style="text-align:center">${range === 'month' ? 'Nothing spent yet this month.' : 'Nothing spent yet.'}</div>`}</div>
    </div><div class="col">
      <div class="card">${chead('Your share, last 6 months').replace('class="chead"', 'class="chead" style="padding:0 0 6px"')}<div class="bars">${last6.map(([l, v, nowM]) => `<div class="barc ${nowM ? 'now' : ''}"><div class="faint num" style="font-size:11px">${v ? esc(formatMoney(v, cur).replace(/\.\d\d$/, '')) : ''}</div><div class="barv" style="height:${Math.max(2, Math.round(v / mmax * 100))}%" title="${esc(formatMoney(v, cur))}"></div><span class="bl">${l}</span></div>`).join('')}</div></div>
      <div class="card flush">${chead('By group')}${rows.map(r => `<div class="lrow">${badge(r.g, 34)}<div class="grow"><div class="row"><span class="grow ell t">${esc(r.g.name)}</span><b class="num">${esc(formatMoney(r.t, r.g.cur))}</b></div><div class="meter"><i style="width:${(r.t / big * 100).toFixed(1)}%;background:${GCOLORS[r.g.color % GCOLORS.length]}"></i></div><div class="s" style="margin-top:5px">Your share ${esc(formatMoney(r.s, r.g.cur))}</div></div></div>`).join('')}</div>
    </div></div>
  `);
}

function settingsScreen() {
  const st = S.settings;
  const row = (icon, color, t, d, ctl) => `<div class="setrow"><div class="si" style="--c:${color}">${ms(icon)}</div><div class="grow"><div class="st">${t}</div>${d ? `<div class="sd">${d}</div>` : ''}</div>${ctl}</div>`;
  return bar('Settings', !wide()) + body(`${large('Settings')}
    ${appearanceCard()}
    ${notifySettings()}
    <div class="sec">Messages</div><div class="card setgroup">
      <div class="setrow"><div class="si" style="--c:#5E5CE6">${ms('forum')}</div><div class="grow"><div class="st">Chat server</div><div class="sd">${S.settings.chatServer ? esc(S.settings.chatServer) : 'Not set up yet'} · end-to-end encrypted</div></div><button class="gbtn sm" data-a="nav" data-v="chat">${S.settings.chatServer ? 'Open Messages' : 'Set up'}</button></div>
      <div class="setrow"><div class="si" style="--c:#8A55FC">${ms('account_circle')}</div><div class="grow"><div class="st">Profile photo</div><div class="sd">Shown next to your messages. Friends in your chats see it too, end-to-end encrypted.</div></div>${av(S.me.name || 'You', 0, 44)}<button class="gbtn sm" data-a="myphoto">${S.me.photo ? 'Change' : 'Add photo'}</button>${S.me.photo ? '<button class="gbtn sm" data-a="myphotodel">Remove</button>' : ''}<input type="file" id="myphoto" accept="image/*" hidden></div>
      <div style="padding:0 18px 14px"><label class="flabel" for="s-myname">Your name in chats and shared links</label><input class="field" id="s-myname" placeholder="e.g. Jamie" value="${esc(myName())}" style="margin:0"></div></div>
    <div class="sec">Your payment details</div><div class="card setgroup">
      <div class="setrow"><div class="si" style="--c:#1FAF6A">${ms('account_balance_wallet')}</div><div class="grow"><div class="st">How friends pay you</div><div class="sd">Added to payment requests as links and a QR code. Stored only on this device.</div></div></div>
      <div style="padding:0 18px 14px">${PAYKEYS.map(k => `<div class="row" style="gap:12px;margin-bottom:8px"><label style="width:110px;font-weight:600;font-size:13.5px" for="mp-${k}">${PAY[k].label}</label><input class="field" style="margin:0" id="mp-${k}" data-mypay="${k}" placeholder="${esc(PAY[k].hint)}" value="${esc(S.me.pay[k] || '')}"></div>`).join('')}</div>
    </div>
    <div class="sec">Bill scanner</div><div class="card setgroup">
      ${row('document_scanner', '#5E5CE6', 'Reading engine', st.ai === 'claude' ? (DESK ? 'Sends the bill image to Claude for the most accurate reading. Uses your own API key; it stays on this computer.' : 'Claude AI is available in the desktop app.') : 'Built-in text recognition. Free and private: nothing leaves your device.', `<div class="seg inline" role="group" aria-label="Scanner engine"><button data-a="ai" data-v="device" aria-pressed="${st.ai === 'device'}">On device</button><button data-a="ai" data-v="claude" aria-pressed="${st.ai === 'claude'}">Claude AI</button></div>`)}
      ${st.ai === 'claude' && DESK ? `<div style="padding:0 18px 14px"><input class="field" id="s-key" type="password" placeholder="Anthropic API key (sk-ant-…)" aria-label="Anthropic API key" value="${esc(st.aiKey)}" autocomplete="off"><input class="field" id="s-model" placeholder="Model" aria-label="Claude model" value="${esc(st.aiModel)}" style="margin:0"></div>` : ''}
      ${row('photo_camera', '#E8772E', 'Camera', `<span id="camstat">Used only while you scan a bill.</span>`, `<button class="gbtn sm" data-a="camtest">Test camera</button>`)}
    </div>
    ${installSettings()}
    ${accountSettings()}
    <div class="sec">Your data</div><div class="card setgroup">
      ${row('database', '#475467', 'Backup and export', 'Everything is stored on this device.', `<div class="actions"><button class="gbtn sm" data-a="backup">${ms('download')} Back up</button><label class="gbtn sm" style="cursor:pointer">${ms('upload')} Restore<input type="file" id="s-restore" accept="application/json,.json" hidden></label><button class="gbtn sm" data-a="csvall">${ms('table_view')} CSV</button></div>`)}
      ${row('swap_horiz', '#1FAF6A', 'Switching from Splitwise?', 'In Splitwise, open a group, choose Export as spreadsheet, then pick that file here. Every balance comes across to the cent.', `<label class="gbtn sm pro" style="cursor:pointer">${ms('upload')} Import CSV<input type="file" id="s-import" accept=".csv,text/csv" hidden></label>`)}
      ${row('link', '#2F7BFF', 'Share links', 'Friends without the app open shared groups on this web page. Set it to your own website once Owestar is live.', '')}
      <div style="padding:0 18px 14px"><input class="field" id="s-share" placeholder="${OWESTAR_SITE}/view" value="${esc(S.settings.shareBase || '')}" aria-label="Share link website" style="margin:0"></div>
      ${row('play_circle', '#5E43C8', 'Watch the demo', 'A one-minute tour with made-up friends. Your own data isn’t touched.', `<button class="gbtn pro" data-a="demostart" style="min-height:42px">${ms('play_circle', 18)} Watch</button>`)}
      ${S.settings.setupHidden ? row('checklist', '#1FAF6A', 'Setup checklist', 'Bring back the steps for adding your groups, bills and reminders.', `<button class="gbtn sm" data-a="setupshow">Show</button>`) : ''}
      ${row('delete', '#D92D20', 'Erase everything', 'Removes all groups, friends and expenses from this device.', `<button class="gbtn sm danger" data-a="wipe">Erase</button>`)}
    </div>
    ${troubleSettings()}
    <div class="sec">Keyboard shortcuts</div><div class="card"><div class="kb" style="padding:0"><div><kbd>${MODK}K</kbd>Quick add</div><div><kbd>${MODK}N</kbd>New expense</div><div><kbd>${MODK}F</kbd>Search a group</div><div><kbd>${MODK}S</kbd>Scan a bill</div><div><kbd>${MODK}D</kbd>Add friend</div><div><kbd>Esc</kbd>Back or close</div></div></div>
    <div style="text-align:center;margin:28px 0 8px;display:flex;flex-direction:column;align-items:center;gap:8px">${wordmark(34)}<div class="faint">Version ${DESK ? DESK.version : '1.0'}</div><div class="faint">${TAGLINE}</div></div>
  `, true);
}

function proScreen() {
  const f = [['notifications_active', 'Automatic reminders', 'Friends get nudged before you have to ask'], ['description', 'Trip reports', 'Clean PDF and spreadsheet reports for any group'], ['palette', 'Extra themes and app icons', 'Make it yours'], ['favorite', 'Support an independent app', 'Keep everything below free for everyone']];
  const pc = (p, t, s, price, b) => `<button class="card plan" data-a="plan" data-p="${p}" aria-pressed="${plan === p}">${ms(plan === p ? 'radio_button_checked' : 'radio_button_unchecked')}<div class="grow"><div style="font-weight:700">${t}${b ? ' <span class="save">Save 30%</span>' : ''}</div><div class="muted">${s}</div></div><b style="font-size:17px" class="num">${price}</b></button>`;
  return bar(BRAND + ' Pro', true, '', true) + body(`<div style="text-align:center;padding:8px 0 22px;display:flex;flex-direction:column;align-items:center">${LOGO(72)}<h2 style="font-size:30px;letter-spacing:-.03em;margin-top:14px;display:flex;align-items:flex-end;gap:8px">${wordmark(52)}<span class="gold" style="margin-bottom:10px">Pro</span></h2><div class="muted" style="font-size:15px;margin-top:6px">Nice extras for power users. Everything you need to split is free.</div></div>
    <div class="card" style="margin-bottom:16px;background:var(--p-soft);border-color:transparent"><div style="font-weight:650;margin-bottom:6px">Always free, never capped</div><div class="muted">Unlimited expenses and groups · receipt scanning · any currency · share links for friends without the app · payments</div></div>
    <div class="card" style="margin-bottom:16px">${f.map(([i, t, s]) => `<div class="feat">${ms(i)}<div class="grow"><div style="font-weight:600">${t}</div><div class="muted">${s}</div></div></div>`).join('')}</div>
    <div class="stack" style="gap:10px">${pc('year', 'Yearly', '$2.08 a month, billed yearly', '$24.99', 1)}${pc('month', 'Monthly', 'Cancel anytime', '$2.99', 0)}</div>
    <button class="gbtn pro" data-a="trial" style="width:100%;min-height:46px;margin-top:16px;font-size:15px">Start 7-day free trial</button><div class="faint" style="text-align:center;margin-top:10px">Then ${plan === 'year' ? '$24.99 a year' : '$2.99 a month'}. Cancel anytime.</div>`, true);
}

function newGroupScreen() {
  const editing = !!form.id, eg = editing ? S.groups.find(x => x.id === form.id) : null;
  const picked = Object.keys(form.pick).filter(k => form.pick[k]);
  const ok = form.name.trim() && (editing || form.people.some(p => p.trim()) || picked.length);
  const g = { icon: form.icon, color: form.color };
  const avail = S.friends.filter(f => !eg || !eg.members.some(m => m.name.toLowerCase() === f.name.toLowerCase()));
  return bar(editing ? 'Edit group' : 'New group', true, '', true) + body(`<div style="display:flex;justify-content:center;margin:4px 0 18px">${badge(g, 76)}</div>
    <div class="card"><div class="row" style="gap:12px;align-items:flex-start"><div class="grow"><label class="flabel" for="g-name">Group name</label><input class="field" id="g-name" placeholder="e.g. Lake trip" value="${esc(form.name)}"></div><div style="width:150px"><label class="flabel" for="g-code">Settle in</label><select class="field" id="g-code">${Object.entries(CURRENCIES).map(([c, sym]) => `<option value="${c}" ${form.code === c ? 'selected' : ''}>${c} ${esc(sym.trim())}</option>`).join('')}</select></div></div>
      <label class="mrow" style="cursor:pointer;margin-bottom:6px;border:0"><input type="checkbox" class="chk" id="g-trip" ${form.trip ? 'checked' : ''}><span class="grow"><b>This is a trip</b><div class="faint">Expenses are grouped by trip day (Day 1, Day 2…), with a total for each day.</div></span></label>
      ${form.trip ? `<div class="row" style="gap:12px;margin-bottom:6px"><div class="grow"><label class="flabel" for="g-start">First day</label><input class="field" type="date" id="g-start" value="${esc(form.start)}"></div><div class="grow"><label class="flabel" for="g-end">Last day <span class="faint">(optional)</span></label><input class="field" type="date" id="g-end" value="${esc(form.end)}"></div></div>` : ''}
      <label class="flabel">Icon</label><div class="picks" style="margin-bottom:14px">${GICONS.map((ic, i) => `<button data-a="gicon" data-i="${i}" aria-pressed="${form.icon === i}" aria-label="Icon ${i + 1}" class="pick" style="${form.icon === i ? `background:${GCOLORS[form.color]};color:#fff;border-color:transparent` : ''}">${ms(ic)}</button>`).join('')}</div>
      <label class="flabel">Colour</label><div class="picks">${GCOLORS.map((c, i) => `<button data-a="gcolor" data-i="${i}" aria-pressed="${form.color === i}" aria-label="Colour ${i + 1}" class="pick" style="background:${c};color:#fff;border-color:transparent;${form.color === i ? 'box-shadow:0 0 0 2px var(--s1),0 0 0 4px ' + c : ''}">${form.color === i ? ms('check', 18) : ''}</button>`).join('')}</div></div>
    <div class="sec">People</div>
    <div class="card">${eg ? eg.members.map((m, i) => { const used = eg.expenses.some(e => e.values[m.id] || payersOf(e)[m.id]); return `<div class="mrow">${av(m.name, 1)}<span class="grow">${esc(m.name)}</span>${i === 0 ? '<span class="faint">you</span>' : used ? '<span class="faint" title="People on an expense stay so the history is right">on expenses</span>' : `<button class="gbtn sm ghost danger" data-a="rmmember" data-id="${m.id}">Remove</button>`}</div>`; }).join('') + '<div class="faint" style="padding-top:8px">No member limit, and removed people never count against anything.</div>' : `<div class="mrow">${av('You', 1)}<span class="grow">You</span><span class="faint">always included</span></div>`}
      ${avail.length ? `<label class="flabel" style="margin-top:12px">Add friends</label><div class="chips chipwrap">${avail.map(f => `<button class="chip" data-a="pickf" data-id="${f.id}" aria-pressed="${!!form.pick[f.id]}">${av(f.name, 1)}${esc(f.name)}</button>`).join('')}</div>` : ''}
      <label class="flabel" style="margin-top:10px">New people</label>${form.people.map((p, i) => `<input class="field" data-p="${i}" placeholder="Name" aria-label="Person name" value="${esc(p)}">`).join('')}
      <button class="gbtn sm" data-a="addp">${ms('person_add')} Another person</button></div>`, true) + `<button class="gbtn pro fab" data-a="savegroup" ${ok ? '' : 'disabled'}>${ms('check', 20)} ${editing ? 'Save' : 'Create group'}</button>`;
}

// ---------- payments ----------
function openLink(url) { if (DESK && DESK.openExternal) DESK.openExternal(url); else window.open(url, '_blank', 'noopener'); }
function payModalFor(f, dir) {
  const b = friendBal(f); const parts = []; b.per.forEach(p => p.parts.forEach(t => { const g = S.groups.find(x => x.id === t.g); if (dir === 'out' ? t.from === me(g) : t.to === me(g)) parts.push(t); }));
  const amt = parts.reduce((a, t) => a + t.amount, 0);
  modal = { kind: 'pay', dir, f: f.id, name: f.name, parts, cur: b.cur, amount: (amt / 100).toFixed(2), total: amt, step: 'choose', method: dir === 'out' ? null : 'cash', note: '' };
  render();
}
function payModal() {
  const f = S.friends.find(x => x.id === modal.f) || { name: modal.name, pay: {} }, out = modal.dir === 'out';
  const amt = parseMoney(modal.amount) || 0, okAmt = amt > 0 && amt <= modal.total;
  const groups = [...new Set(modal.parts.map(t => S.groups.find(g => g.id === t.g).name))].join(', ');
  const note = `${groups} on ${BRAND}`;
  let inner;
  if (modal.step === 'confirm') {
    inner = `<div class="mbd" style="text-align:center;padding:30px 24px"><div class="permicon" style="width:64px;height:64px;border-radius:20px">${ms('payments', 32)}</div><h2 style="font-size:20px">Did the payment go through?</h2><div class="muted" style="margin:8px 0 0">We opened ${esc(METHODS[modal.method])} to pay ${esc(f.name)} ${esc(formatMoney(amt, modal.cur))}. Once it's sent, record it here so everyone's balance updates.</div></div>
      <div class="mft"><button class="gbtn" data-a="paystep" data-s="choose">Not yet</button><button class="gbtn pro" data-a="payrecord">${ms('check')} Yes, record it</button></div>`;
  } else {
    const handles = PAYKEYS.filter(k => f.pay && f.pay[k]);
    inner = `<div class="mbd">
      <div style="display:flex;align-items:center;justify-content:center;gap:14px;margin:6px 0 16px">${av(out ? 'You' : f.name, 0, 44)}${ms('arrow_forward', 20)}${av(out ? f.name : 'You', 0, 44)}</div>
      <div class="amountbox" style="padding:0 0 4px"><span class="cur">${esc(modal.cur)}</span><input class="field big" id="pm-amount" inputmode="decimal" value="${esc(modal.amount)}" aria-label="Amount"></div>
      <div class="faint" style="text-align:center;margin-bottom:16px">${out ? 'You owe' : `${esc(f.name)} owes you`} ${esc(formatMoney(modal.total, modal.cur))} · ${esc(groups)}${amt && amt < modal.total ? ' · partial payment' : ''}${amt > modal.total ? '' : ''}</div>
      ${amt > modal.total ? `<div class="err" style="justify-content:center;margin:-8px 0 12px">${ms('info', 16)} That's more than ${out ? 'you owe' : 'they owe'}.</div>` : ''}
      ${out ? `<label class="flabel">Pay with</label><div class="stack" style="gap:8px">${handles.map(k => `<button class="pickrow" style="margin:0;width:100%;text-align:left" data-a="paywith" data-k="${k}" ${okAmt && PAY[k].link ? '' : (PAY[k].link ? 'disabled' : '')}><div class="tile" style="--c:${PAY[k].color};width:34px;height:34px;border-radius:10px">${ms('account_balance_wallet', 18)}</div><div class="grow"><b>${PAY[k].label}</b><div class="faint ell">${esc(f.pay[k])}</div></div><span class="chg">${PAY[k].link ? 'Open ' + ms('north_east', 14) : 'Copy details'}</span></button>`).join('')}
          ${handles.length ? '' : `<div class="muted" style="padding:4px 2px 6px">You haven't added how ${esc(f.name)} gets paid. <button class="lnk" data-a="editfriend" data-id="${f.id}" style="padding:0">Add their Venmo, PayPal or bank</button>, or record a cash payment.</div>`}</div>
        <div class="row" style="margin-top:14px;gap:8px"><span class="faint grow">Paid another way?</span>${['cash', 'bank', 'other'].map(k => `<button class="chip" data-a="paymethod" data-k="${k}" aria-pressed="${modal.method === k}" style="padding:4px 12px">${METHODS[k]}</button>`).join('')}</div>`
        : `<label class="flabel">How did ${esc(f.name)} pay?</label><div class="chips chipwrap">${['cash', ...PAYKEYS, 'other'].map(k => `<button class="chip" data-a="paymethod" data-k="${k}" aria-pressed="${modal.method === k}" style="padding:5px 12px">${METHODS[k]}</button>`).join('')}</div>`}
      <input class="field" id="pm-note" placeholder="Note (optional)" value="${esc(modal.note)}" style="margin:14px 0 0">
      </div><div class="mft"><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro" data-a="payrecord" ${okAmt && modal.method ? '' : 'disabled'}>${ms('check')} Record ${out ? (modal.method ? METHODS[modal.method].toLowerCase() + ' ' : '') + 'payment' : 'payment'}</button></div>`;
    modal.note = modal.note || '';
  }
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="${out ? 'Pay' : 'Record payment from'} ${esc(f.name)}"><div class="mhd"><b class="grow" style="font-size:15px">${out ? 'Pay ' + esc(f.name) : 'Record a payment from ' + esc(f.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>${inner}</div></div>`;
}
function recordPayment() {
  let left = parseMoney(modal.amount) || 0; const n = left;
  for (const t of modal.parts) { if (left <= 0) break; const g = S.groups.find(x => x.id === t.g), a = Math.min(left, t.amount); left -= a;
    g.expenses.push({ id: uid(), desc: 'Payment', amount: a, payers: { [t.from]: a }, type: 'exact', values: { [t.to]: a }, date: Date.now(), settle: true, cat: 'general', method: modal.method || 'other', notes: modal.note.trim() }); }
  postPaymentToChat(modal.parts, modal.method || 'other', n);
  const out = modal.dir === 'out', nm = modal.name, cur = modal.cur;
  modal = null; save(); render(); say(out ? `Paid ${nm} ${formatMoney(n, cur)}` : `Recorded ${formatMoney(n, cur)} from ${nm}`);
}
function payLinksForMe(amountCents, note) {
  const a = (amountCents / 100).toFixed(2);
  return PAYKEYS.filter(k => S.me.pay[k]).map(k => ({ k, label: PAY[k].label, text: PAY[k].link ? PAY[k].link(S.me.pay[k], a, note) : S.me.pay[k] }));
}
function requestModal() {
  const links = payLinksForMe(modal.amount, modal.note), first = links.find(l => /^https?:|^upi:/.test(l.text));
  let qr = '';
  if (first && window.qrcode) { try { const q = qrcode(0, 'M'); q.addData(first.text); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { /* too long */ } }
  const msg = requestMessage(links);
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Request money"><div class="mhd"><b class="grow" style="font-size:15px">Request ${esc(formatMoney(modal.amount, modal.cur))} from ${esc(modal.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="row" style="align-items:flex-start;gap:18px">${qr ? `<div style="width:150px;flex:none;background:#fff;border-radius:14px;padding:8px;border:1px solid var(--line)">${qr}<div class="faint" style="text-align:center;color:#555;margin-top:2px">Scan to pay · ${esc(first.label)}</div></div>` : ''}
      <div class="grow"><label class="flabel">Message</label><textarea class="field" id="rq-msg" style="min-height:150px;font-size:13.5px">${esc(msg)}</textarea></div></div>
      ${links.length ? '' : `<div class="warnbox" style="margin:4px 0 0">${ms('info', 18)}<span>Add your Venmo, PayPal, Cash App or bank details in Settings and they'll be included as pay links. <button class="lnk" data-a="mypay" style="padding:0">Add details</button></span></div>`}</div>
    <div class="mft">${modal.f ? `<button class="gbtn" data-a="recordfriend" data-id="${modal.f}" data-dir="in">${ms('check')} They paid</button>` : ''}${requestChat() ? `<button class="gbtn" data-a="reqchat">${ms('chat_bubble')} Send in ${esc(requestChat().name)}</button>` : ''}<button class="gbtn pro" data-a="copyreq">${ms('content_copy')} Copy message</button></div></div></div>`;
}
function requestChat() { const f = modal && modal.f && S.friends.find(x => x.id === modal.f); if (!f) return null; const b = friendBal(f); const p = b.per.find(x => x.n > 0 && chatFor(x.g.id)); return p ? chatFor(p.g.id) : null; }
function requestMessage(links) {
  return `Hi ${modal.name}! Quick reminder: you owe me ${formatMoney(modal.amount, modal.cur)} for ${modal.note}.` + (links.length ? `\n\nPay me here:\n${links.map(l => `• ${l.label}: ${l.text}`).join('\n')}` : '') + `\n\nThanks! Tracked with ${BRAND}.`;
}
function requestFor(f) { const b = friendBal(f); modal = { kind: 'request', f: f.id, name: f.name, amount: b.net, cur: b.cur, note: b.per.filter(p => p.n > 0).map(p => p.g.name).join(', ') || 'our expenses' }; render(); }

// ---------- quick add (plain language) ----------
function parseQuick(text, hint) {
  const low = ' ' + text.trim().toLowerCase() + ' ';
  let g = S.groups.find(x => low.includes(x.name.toLowerCase())) || hint || G() || S.groups[0];
  if (!g) return null;
  const dt0 = quickDate(low), amtText = dt0 ? text.replace(dt0.re, ' ') : text;
  const amtM = amtText.match(/(?:[$€£₹¥]\s*)?(\d{1,6}(?:[.,]\d{1,2})?)(?! days? ago)/);
  const amount = amtM ? Math.round(parseFloat(amtM[1].replace(',', '.')) * 100) : 0;
  const findMember = w => { w = (w || '').toLowerCase().trim(); if (['me', 'i', 'myself', 'you'].includes(w)) return me(g); const m = g.members.find(x => x.name.toLowerCase() === w || x.name.toLowerCase().startsWith(w) && w.length > 2); return m && m.id; };
  let payer = me(g);
  const pb = low.match(/paid by (\w+)/) || low.match(/(\w+) paid/);
  if (pb) payer = findMember(pb[1]) || payer;
  let who = g.members.map(m => m.id);
  const sw = low.match(/split (?:with|between|among) ([^.]+?)(?: monthly| weekly| yearly| every month)?\s*$/);
  if (sw && !/everyone|all|everybody|the group/.test(sw[1])) {
    const ids = new Set(sw[1].split(/,|\band\b|&/).map(s => findMember(s.trim().split(' ').pop())).filter(Boolean));
    ids.add(me(g)); who = [...ids];
  }
  const monthly = /\b(monthly|every month|per month|a month)\b/.test(low);
  const dt = quickDate(low);
  if (dt) text = text.replace(dt.re, ' ');
  let desc = text.replace(amtM ? amtM[0] : '', '').replace(/paid by \w+/i, '').replace(/\b\w+ paid\b/i, '').replace(/split (with|between|among) .*$/i, '').replace(/\b(monthly|every month|per month|a month|\d+ ways)\b/ig, '');
  S.groups.forEach(x => { desc = desc.replace(new RegExp(x.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ''); });
  desc = desc.replace(/\b(for|in|on|at)\s*$/i, '').replace(/\s+/g, ' ').trim().replace(/^(for|on) /i, '');
  desc = desc ? desc[0].toUpperCase() + desc.slice(1) : '';
  return { g, amount, payer, who, desc, monthly, date: dt ? dt.ts : null, cat: guessCategory(desc, S.customCats) };
}
// "yesterday", "tue", "3 days ago", "nov 3", "3 november" -> a date, so a week of receipts can be entered in one go.
function quickDate(low) {
  const day = 864e5, noon = d => { d.setHours(12, 0, 0, 0); return d.getTime(); }, now = new Date();
  let m;
  if ((m = low.match(/\b(today|tonight)\b/))) return { ts: noon(new Date()), re: new RegExp('\\b' + m[1] + '\\b', 'i') };
  if ((m = low.match(/\b(yesterday|last night)\b/))) return { ts: noon(new Date(Date.now() - day)), re: new RegExp('\\b' + m[1] + '\\b', 'i') };
  if ((m = low.match(/\b(\d{1,2}) days? ago\b/))) return { ts: noon(new Date(Date.now() - m[1] * day)), re: /\b\d{1,2} days? ago\b/i };
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  if ((m = low.match(/\b(?:on |last )?(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/))) { const back = (now.getDay() - DAYS.indexOf(m[1]) + 7) % 7 || 7; return { ts: noon(new Date(Date.now() - back * day)), re: new RegExp('\\b(?:on |last )?' + m[1] + '[a-z]*\\b', 'i') }; }
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const mk = (mi, d) => { let x = new Date(now.getFullYear(), mi, d, 12); if (x - now > 2 * day) x = new Date(now.getFullYear() - 1, mi, d, 12); return x.getTime(); };
  if ((m = low.match(/\b(?:on )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?\b/))) return { ts: mk(MON.indexOf(m[1]), +m[2]), re: new RegExp('\\b(?:on )?' + m[1] + '[a-z]*\\.? ' + m[2] + '(?:st|nd|rd|th)?\\b', 'i') };
  if ((m = low.match(/\b(?:on )?(\d{1,2})(?:st|nd|rd|th)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/))) return { ts: mk(MON.indexOf(m[2]), +m[1]), re: new RegExp('\\b(?:on )?' + m[1] + '(?:st|nd|rd|th)? ' + m[2] + '[a-z]*\\b', 'i') };
  return null;
}
function bulkModal() {
  const lines = (modal.bulk || '').split('\n').map(s => s.trim()).filter(Boolean), ps = lines.map(l => [l, parseQuick(l)]);
  const good = ps.filter(([, p]) => p && p.amount > 0 && p.desc);
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Add several expenses" style="max-width:640px">
    <div class="mhd">${ms('playlist_add', 20)}<b class="grow">Add several at once</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="muted" style="margin:0 0 10px">One expense per line. Add a day if it wasn't today, like <i>Taxi 18 yesterday</i> or <i>Lunch 42 paid by Sam on Tue</i>.</div>
      <textarea class="field" id="qbulk" rows="6" placeholder="Coffee 9.50 today\nGroceries 64.20 paid by Priya yesterday\nTaxi 18 split with Alex on Mon">${esc(modal.bulk || '')}</textarea>
      ${ps.length ? `<div class="bulkprev">${ps.map(([l, p]) => p && p.amount > 0 && p.desc ? `<div class="bp ok">${tile(p.cat, 30)}<div class="grow"><b>${esc(p.desc)}</b> <span class="num">${esc(formatMoney(p.amount, p.g.cur))}</span><div class="faint">${esc(p.g.name)} · ${esc(name(p.g, p.payer))} paid · ${esc(p.date ? new Date(p.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'today')} · ${p.who.length === p.g.members.length ? 'everyone' : esc(p.who.map(id => name(p.g, id)).join(', '))}</div></div></div>` : `<div class="bp bad">${ms('error', 18)}<div class="grow"><b>${esc(l)}</b><div class="faint">Needs ${p && p.amount > 0 ? 'a description' : 'an amount'}. This line will be skipped.</div></div></div>`).join('')}</div>` : ''}
    </div>
    <div class="mft"><span class="faint grow">${good.length} ready${ps.length - good.length ? ` · ${ps.length - good.length} skipped` : ''}</span><button class="gbtn pro sm" data-a="bulksave" ${good.length ? '' : 'disabled'}>${ms('check')} Add ${good.length || ''} expense${good.length === 1 ? '' : 's'}</button></div>
  </div></div>`;
}
function quickModal() {
  if (modal.bulk != null) return bulkModal();
  const p = modal.text ? parseQuick(modal.text) : null;
  const ok = p && p.amount > 0 && p.desc;
  const egs = ['Dinner 84.20 paid by Sam split with Alex and me', 'Uber 32 paid by Alex', 'Netflix 22.99 monthly split with Priya', 'Groceries 86.50 Flat 4B'];
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Quick add">
    <div class="mhd">${ms('bolt', 20)}<input class="cmdin" id="qa" placeholder="Describe an expense" aria-label="Describe the expense" value="${esc(modal.text || '')}" autocomplete="off"><kbd>Esc</kbd></div>
    <div class="mbd">${p ? `<div class="qprev">${tile(p.cat, 40)}<div class="grow"><div style="font-weight:650">${esc(p.desc || 'Add a description')} · <span class="num">${esc(formatMoney(p.amount, p.g.cur))}</span>${p.monthly ? ' · monthly' : ''}</div><div class="muted">${esc(p.g.name)} · ${esc(name(p.g, p.payer))} paid · split between ${esc(p.who.map(id => name(p.g, id)).join(', '))}</div></div></div>`
      : `<div class="faint" style="margin:0 4px 6px">Try one of these</div><div class="egs">${egs.map(t => `<button class="eg" data-a="qeg" data-t="${esc(t)}">${ms('north_east', 16)}${esc(t)}</button>`).join('')}</div>`}</div>
    <div class="mft"><div class="hints"><span><kbd>↵</kbd>Add</span><span><kbd>Esc</kbd>Close</span></div><button class="gbtn sm" data-a="qbulk">${ms('playlist_add')} Several at once</button><button class="gbtn sm" data-a="qedit" ${p ? '' : 'disabled'}>Edit details</button><button class="gbtn pro sm" data-a="qsave" ${ok ? '' : 'disabled'}>${ms('check')} Add expense</button></div>
  </div></div>`;
}

// ---------- render ----------
function applyTheme() {
  const st = S.settings, a = ACCENTS[st.accent];
  const dark = st.mode === 'dark' || (st.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const sysAcc = st.style === 'auto' && st.accent === 6 ? (DEV.accent || (PLATFORM === 'linux' ? '#3584e4' : '')) : '';
  app.className = 'screen ' + (isSoft() ? 'soft' + (isQuiet() ? ' quiet' : '') : isApple() ? 'glass' : 'material' + (S.settings.style === 'auto' && PLATFORM === 'linux' ? ' gnome' : '')) + (wide() ? ' wide' : '') + (isSoft() && wide() && route.v !== 'welcome' ? ' topnav' : '') + (DESK && PLATFORM === 'darwin' ? ' macwin' : '') + (app.classList.contains('scrolled') ? ' scrolled' : '');
  app.style.cssText = `--p:${isQuiet() && st.accent === 6 ? (dark ? '#A58CF5' : '#5E43C8') : (st.style === 'auto' && st.accent === 6 && DEV.accent ? DEV.accent : (st.style === 'auto' && st.accent === 6 && PLATFORM === 'linux' ? '#3584e4' : a[1]))};${st.style === 'auto' && DEV.font ? `--devfont:"${DEV.font.replace(/["\\;]/g, '')}",system-ui;` : ''}--g1:${sysAcc ? 'color-mix(in srgb,' + sysAcc + ' 72%,#fff)' : a[2]};--g2:${sysAcc ? 'color-mix(in srgb,' + sysAcc + ' 78%,#000)' : a[3]};--b1:${a[4]};--b2:${a[5]};--b3:${a[6]};color-scheme:${dark ? 'dark' : 'light'}`;
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}
// The soft look on wide windows: a calm header with the Owestar mark, search and your account, and tabs underneath.
function topbar() {
  const v = route.v, g = route.g && S.groups.find(x => x.id === route.g);
  const sec = { home: 'Overview', groups: 'My groups', group: g ? g.name : 'Group', add: 'Add expense', settle: 'Settle up', newgroup: 'New group', friends: 'Friends', friend: 'Friend', friendedit: 'Friend', chat: 'Messages', rent: 'Rent & subs', bill: 'Bill', owe: 'Owe & pay', total: 'Insights', board: 'Leaderboard', settings: 'Settings', pro: 'Owestar Premium', scan: 'Scan a bill' }[v] || 'Overview';
  const active = k => v === k || (k === 'groups' && ['group', 'add', 'settle', 'newgroup'].includes(v)) || (k === 'friends' && ['friend', 'friendedit'].includes(v)) || (k === 'rent' && v === 'bill');
  const owe = S.friends.filter(f => friendBal(f).net).length, nm = (typeof myName === 'function' && myName()) || S.me.name || '';
  const ini = (nm && nm !== 'You' ? nm : 'Me').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const tabs = [['home', 'Overview', 'dashboard'], ['groups', 'My groups', 'group'], ['friends', 'Friends', 'person'], ['activity', 'Activity', 'history'], ['chat', 'Messages', 'chat_bubble'], ['rent', 'Rent & subs', 'apartment'], ['cal', 'Calendar', 'calendar_month'], ['owe', 'Owe & pay', 'swap_horiz'], ['total', 'Insights', 'pie_chart'], ['board', 'Leaderboard', 'emoji_events']];
  return `<header class="thead"><button class="tbrand" data-a="nav" data-v="home" aria-label="${BRAND} home">${wordmark(26)}</button><span class="tsep" aria-hidden="true">/</span><span class="tcrumb ell">${esc(sec)}</span><span class="grow"></span>
    <button class="tsearch" data-a="quick">${ms('search', 18)}<span>Search or add anything…</span><kbd>${MODK}K</kbd></button>
    <button class="ticon" data-a="saverstart" title="Night screen" aria-label="Night screen">${ms('bedtime', 20)}</button>
    <button class="ticon" data-a="scan" title="Scan a bill" aria-label="Scan a bill">${ms('document_scanner', 20)}</button>
    <button class="ticon" data-a="nav" data-v="owe" title="Who owes what" aria-label="Who owes what${owe ? `, ${owe} open` : ''}">${ms('notifications', 20)}${owe ? '<i class="tdot"></i>' : ''}</button>
    <span class="tdiv"></span><button class="tavatar" data-a="nav" data-v="settings" title="Settings and your account" aria-label="Settings">${S.me.photo ? `<img src="${S.me.photo}" alt="">` : esc(ini)}</button></header>
  <nav class="ttabs" aria-label="Sections">${tabs.map(([k, l, i]) => `<button data-a="nav" data-v="${k}" aria-current="${active(k) ? 'page' : 'false'}">${ms(active(k) ? i : i + '_o', 19)}<span>${l}</span>${k === 'chat' && unreadTotal() ? `<span class="ubadge">${unreadTotal()}</span>` : k === 'owe' && owe ? `<span class="cnt">${owe}</span>` : ''}</button>`).join('')}<span class="grow"></span><button class="tpro" data-a="pro">${ms('workspace_premium', 16)} ${typeof isPro === 'function' && isPro() ? tierName() : 'Premium'}</button></nav>`;
}
// Group cards: a soft banner in the group's colour, its icon, who's in it and where you stand.
function groupCards(list) {
  return `<div class="gcards">${list.map(g => {
    const n = netBalances(g)[me(g)] || 0, ex = g.expenses.filter(e => !e.settle), spent = ex.reduce((a, e) => a + e.amount, 0);
    const sub = g.trip && g.trip.start ? `Trip · ${new Date(g.trip.start + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}${g.trip.end ? ' – ' + new Date(g.trip.end + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}` : `${plural(ex.length, 'expense')} · ${formatMoney(spent, g.cur)} spent`;
    return `<button class="gcard" data-a="open" data-id="${g.id}" style="--gc:${GCOLORS[(g.color || 0) % GCOLORS.length]}"><div class="gban"><span class="gtile">${ms(GICONS[(g.icon || 0) % GICONS.length], 26)}</span><span class="gsp" aria-hidden="true">✦</span><span class="gmem">${g.members.length} members</span></div>
      <div class="gbody"><b class="ell">${esc(g.name)}</b><span class="gsub ell">${esc(sub)}</span><div class="gfoot">${avs(g)}<span class="gbal"><small>${n > 0 ? 'you get back' : n < 0 ? 'you owe' : 'all square'}</small>${n ? `<b class="num ${n > 0 ? 'pos' : 'neg'}">${esc(formatMoney(Math.abs(n), g.cur))}</b>` : ''}</span></div></div></button>`;
  }).join('')}<button class="gcard gnew" data-a="newgroup">${ms('add', 28)}<b>New group</b><span>A trip, your flat, a night out</span></button></div>`;
}
function groupsScreen() {
  return bar('My groups', false, `<button class="gbtn sm" data-a="newgroup">${ms('add')} New group</button>`) + body(`${large('My groups')}
    ${S.groups.length ? groupCards(S.groups) : empty('groups', 'Start with a group', 'A group keeps a trip, your flat or a night out in one place and works out who pays whom.', `<button class="gbtn pro sm" data-a="newgroup">${ms('add')} Make a group</button><button class="gbtn ghost sm" data-a="demostart">${ms('play_circle')} See how it works</button>`)}`);
}
function sidebar() {
  const v = route.v, active = k => v === k || (k === 'home' && ['group', 'add', 'settle', 'newgroup'].includes(v)) || (k === 'friends' && ['friend', 'friendedit'].includes(v)) || (k === 'rent' && v === 'bill') || (k === 'settings' && v === 'pro');
  const item = (k, l, i, act = 'nav', cnt = '') => `<button class="sitem" data-a="${act}" data-v="${k}" aria-current="${active(k) ? 'page' : 'false'}">${ms(active(k) ? i : i + '_o')}<span class="grow ell">${l}</span>${cnt}</button>`;
  const owe = S.friends.filter(f => friendBal(f).net).length;
  return `<aside class="side" aria-label="Sections"><div class="slogo">${wordmark(28)}</div>
    <button class="sfind" data-a="quick">${ms('search', 16)}<span>Quick add…</span><kbd>${MODK}K</kbd></button>
    <button class="gbtn pro sadd" data-a="quickadd">${ms('add')} Add expense</button>
    ${NAV.map(([k, l, i]) => item(k, l, i, 'nav', k === 'owe' && owe ? `<span class="cnt">${owe}</span>` : k === 'friends' ? `<span class="cnt">${S.friends.length}</span>` : k === 'chat' && unreadTotal() ? `<span class="ubadge">${unreadTotal()}</span>` : '')).join('')}${item('scan', 'Scan a bill', 'document_scanner', 'scan')}
    <div class="slabel">Groups <button data-a="newgroup" aria-label="New group" title="New group">${ms('add', 16)}</button></div>${S.groups.map(g => `<button class="sitem" data-a="open" data-id="${g.id}" aria-current="${route.g === g.id && v === 'group' ? 'page' : 'false'}">${badge(g, 20).replace('class="badge"', 'class="badge gdot"')}<span class="grow ell">${esc(g.name)}</span><span class="cnt">${g.expenses.filter(e => !e.settle).length}</span></button>`).join('')}
    <div style="flex:1;min-height:16px"></div>
    <button class="sprocard" data-a="pro"><b>${ms('workspace_premium', 16)} ${typeof isPro === 'function' && isPro() ? BRAND + ' ' + tierName() : BRAND + ' Premium'}</b><span>${typeof isMax === 'function' && isMax() ? 'Thank you. Everything is unlocked.' : 'Pro from $1.25 a month. Max adds Year in review and Max themes.'}</span></button>
    <div style="height:8px"></div>${item('settings', 'Settings', 'settings')}</aside>`;
}
function render() {
  applyTheme();
  const v = route.v;
  let main;
  if (v === 'welcome') main = welcome();
  else if (v === 'scan') main = scanScreen();
  else if (v === 'chat') main = chatScreen();
  else main = ({ home, friends: friendsScreen, friend: friendScreen, friendedit: friendEdit, group, add: addScreen, settle: settleScreen, rent: rentScreen, activity: activityScreen, cal: (typeof calScreen === 'function' ? calScreen : home), bill: billForm, owe: oweScreen, total: totalScreen, settings: settingsScreen, pro: proScreen, newgroup: newGroupScreen, groups: groupsScreen, board: (typeof boardScreen === 'function' ? boardScreen : home) }[v] || home)();
  const showSide = wide() && v !== 'welcome';
  // On wide windows the main action sits in the toolbar instead of floating.
  if (showSide) { const m = main.match(/<button class="gbtn pro fab"([\s\S]*?)<\/button>$/); if (m) { main = main.slice(0, m.index); const btn = `<button class="gbtn pro tbprimary"${m[1]}</button>`; const at = main.indexOf('<div class="baracts">'); if (at >= 0) { const end = main.indexOf('</div></div>', at); main = main.slice(0, end) + btn + main.slice(end); } } }
  const top = showSide && isSoft();
  let h = '<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>' + (top ? topbar() : showSide ? sidebar() : '') + `<main class="main">${typeof healthBanner === 'function' ? healthBanner() : ''}${main}`;
  if (!showSide && TOP.includes(v) && !(v === 'chat' && route.c)) h += `<nav class="tabs" aria-label="Main">${NAV.filter(([k]) => k !== 'rent' && k !== 'cal' && k !== 'board').map(([k, l, i]) => `<button data-a="nav" data-v="${k}" aria-pressed="${v === k}">${ms(v === k ? i : i + '_o', 22)}${l.split(' ')[0]}${k === 'chat' && unreadTotal() ? `<span class="ubadge tab">${unreadTotal()}</span>` : ''}</button>`).join('')}</nav>`;
  h += toastHTML();
  h += '</main>';
  if (sheet) h += `<div class="sheet" data-a="close"><div class="panel" role="dialog">${sheet.title ? `<div class="ptitle">${esc(sheet.title)}</div>` : ''}${sheet.head || ''}<div class="opts">${sheet.opts.map((o, i) => `<button class="opt ${o.danger ? 'dang' : ''}" data-a="pick" data-i="${i}">${o.icon ? ms(o.icon, 19) : ''}${o.html || esc(o.label)}</button>`).join('')}</div><button class="opt cancel" data-a="close">Cancel</button></div></div>`;
  if (modal) h += modal.kind === 'quick' ? quickModal() : modal.kind === 'pay' ? payModal() : modal.kind === 'request' ? requestModal() : modal.kind === 'explain' ? explainModal() : modal.kind === 'share' ? shareModal() : modal.kind === 'snapcam' ? snapCamModal() : modal.html();
  const fe = document.activeElement, focusId = fe && fe.id, sel = focusId && fe.selectionStart, dv = fe && fe.dataset ? { ...fe.dataset } : {};
  const scroll = app.querySelector('.body')?.scrollTop || 0;
  // Boxes whose text isn't kept anywhere else survive a redraw.
  const keep = {}; KEEP_IDS.forEach(id => { const x = document.getElementById(id); if (x && x.value) keep[id] = x.value; });
  app.innerHTML = h;
  Object.entries(keep).forEach(([id, v]) => { const x = document.getElementById(id); if (x && !x.value) { x.value = v; if (id === 'cur-q') x.dispatchEvent(new Event('input', { bubbles: true })); } });
  const b = app.querySelector('.body');
  if (b) { b.scrollTo({ top: scroll, behavior: 'instant' }); if (!b.__sc) { b.__sc = 1; b.addEventListener('scroll', () => app.classList.toggle('scrolled', b.scrollTop > 24), { passive: true }); } app.classList.toggle('scrolled', b.scrollTop > 24); }
  let el = null;
  if (focusId) el = document.getElementById(focusId);
  else if (dv.v && !dv.a) el = app.querySelector(`[data-v="${dv.v}"]:not([data-a])`);
  else if (dv.p && !dv.a) el = app.querySelector(`[data-p="${dv.p}"]`);
  else if (dv.paid) el = app.querySelector(`[data-paid="${dv.paid}"]`);
  if (el && app.contains(el)) { el.focus(); try { el.setSelectionRange(sel, sel); } catch (e) { /* not a text field */ } }
  if (v === 'settings') camStatus();
  if (v === 'scan') scanAfterRender();
  if (v === 'chat') chatAfterRender();
  if (modal && modal.kind === 'snapcam') snapAfterRender();
}
function go(r) { if (route.v === 'scan' && r.v !== 'scan') scanLeave(); route = r; sheet = null; searching = false; query = ''; app.classList.remove('scrolled'); const b = app.querySelector('.body'); if (b) b.scrollTop = 0; render(); }
function back() {
  const v = route.v;
  if (v === 'add' || v === 'settle') return go(route.from || { v: 'group', g: route.g });
  if (v === 'scan') return go(route.from || { v: 'home' });
  if (v === 'bill') return go({ v: 'rent' });
  if (v === 'friend') return go({ v: 'friends' });
  if (v === 'chat' && route.c) return go({ v: 'chat' });
  if (v === 'friendedit') return go(route.from || { v: 'friends' });
  if (v === 'newgroup' && form && form.id) return go({ v: 'group', g: form.id });
  if (v === 'pro' && route.from) return go({ v: route.from });
  go({ v: 'home' });
}
// Toasts come and go on their own, without redrawing the screen (a redraw mid-click or mid-typing loses it).
// The confirmation bar (Spotify-style): what happened, an optional shortcut (Edit, View, Redo) and Undo.
// It only animates when it first appears; a redraw keeps it still, and its countdown carries on from where it was.
function toastHTML() {
  if (!toast) return '';
  const age = Date.now() - toast.t, left = Math.max(0, toast.ms - age);
  return `<div class="toast${age < 350 ? ' fresh' : ''}${toast.undo || toast.act ? ' acts' : ''}" role="status" aria-live="polite">
    <span class="ti">${ms(toast.icon || (toast.undo ? 'check' : 'info'), 18)}</span><span class="tm">${esc(toast.msg)}</span>
    ${toast.act ? `<button data-a="toastact">${esc(toast.act.label)}</button>` : ''}${toast.undo ? '<button data-a="undo">Undo</button>' : ''}
    ${toast.undo || toast.act ? `<i class="tbar" style="animation-duration:${toast.ms}ms;animation-delay:-${toast.ms - left}ms"></i>` : ''}</div>`;
}
function say(msg, undo, opts) {
  opts = opts || {};
  toast = { msg, undo, act: opts.act || null, icon: opts.icon || null, t: Date.now(), ms: opts.ms || (undo || opts.act ? 7000 : 4000) };
  clearTimeout(toastTimer); render();
  const mine = toast;
  toastTimer = setTimeout(() => { if (toast !== mine) return; toast = null; const el = app.querySelector('.toast'); if (el) { el.classList.add('gone'); setTimeout(() => { if (!toast && el.isConnected) el.remove(); }, 260); } }, toast.ms);
}
async function copy(text, msg) { try { if (DESK) await DESK.copy(text); else await navigator.clipboard.writeText(text); say(msg); } catch (e) { say('Could not copy. Select and copy it manually.'); } }
function download(fname, text, type) { if (DESK) { DESK.saveFile(fname, text).then(p => p && say('Saved to ' + p)); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = fname; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function summary(g) {
  const net = netBalances(g); let s = `${g.name} on ${BRAND}\n`;
  g.members.forEach(m => { const n = net[m.id] || 0; if (n) s += n > 0 ? `• ${m.name} gets back ${formatMoney(n, g.cur)}\n` : `• ${m.name} owes ${formatMoney(-n, g.cur)}\n`; });
  const t = settlePlan(g); s += t.length ? `\nSettle up in ${plural(t.length, 'payment')}:\n` + t.map(x => `• ${name(g, x.from)} → ${name(g, x.to)}: ${formatMoney(x.amount, g.cur)}`).join('\n') : "Everyone's square.";
  return s + `\n\n${BRAND}. ${TAGLINE}`;
}
function csvFor(groups) {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [['Group', 'Date', 'Description', 'Category', 'Amount', 'Currency', 'Paid by', 'Split', 'Payment method', 'Notes'].map(q).join(',')];
  groups.forEach(g => g.expenses.slice().sort((a, b) => a.date - b.date).forEach(e => {
    let sh = {}; try { sh = splitAmount(e.amount, e.type, e.values); } catch (err) { /* skip */ }
    lines.push([g.name, new Date(e.date).toISOString().slice(0, 10), e.settle ? 'Payment' : e.desc, catOf(e.cat).label, (e.amount / 100).toFixed(2), g.cur, Object.entries(payersOf(e)).map(([k, v]) => `${name(g, k)} ${(v / 100).toFixed(2)}`).join('; '), Object.entries(sh).map(([k, v]) => `${name(g, k)} ${(v / 100).toFixed(2)}`).join('; '), e.method ? METHODS[e.method] || e.method : '', e.notes || ''].map(q).join(','));
  }));
  return lines.join('\n');
}
const pay = (g, t, method) => g.expenses.push({ id: uid(), desc: 'Payment', amount: t.amount, payers: { [t.from]: t.amount }, type: 'exact', values: { [t.to]: t.amount }, date: Date.now(), settle: true, cat: 'general', method: method || 'other', notes: '' });
const isoDay = d => new Date(d - new Date(d).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
function openAdd(g, e, preset, from) {
  if (e) {
    const p = payersOf(e), multi = Object.keys(p).length > 1;
    form = { id: e.id, cur: e.origCur || groupCode(g), rate: e.rate ? String(e.rate) : '', desc: e.desc, amount: ((e.origAmount || e.amount) / 100).toFixed(2), paidBy: mainPayer(e), multi, paid: multi ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v / 100).toFixed(2)])) : {}, type: e.unit || e.type, cat: e.cat, picked: true, notes: e.notes || '', date: isoDay(e.date), receipt: e.receipt || null, items: e.items || null, extras: e.extras || null,
      inc: Object.fromEntries(g.members.map(m => [m.id, e.type === 'equal' ? !!e.values[m.id] : e.values[m.id] != null && (e.values[m.id] !== 0 || e.unit === 'adjust')])),
      v: e.type === 'equal' ? {} : e.unit === 'adjust' ? Object.fromEntries(Object.entries(e.adj || {}).map(([k, x]) => [k, (x / 100).toFixed(2)])) : Object.fromEntries(Object.entries(e.values).map(([k, x]) => [k, e.type === 'exact' ? (x / 100).toFixed(2) : String(x)])) };
  } else {
    form = { cur: groupCode(g), rate: '', desc: '', amount: '', paidBy: me(g), multi: false, paid: {}, type: 'equal', cat: 'general', picked: false, notes: '', date: isoDay(Date.now()), receipt: null, items: null, extras: null, inc: Object.fromEntries(g.members.map(m => [m.id, true])), v: {} };
    if (preset) Object.assign(form, preset); else applyDefaultSplit(g);
  }
  go({ v: 'add', g: g.id, from });
}
// Comments and the change log on an expense ("Did this include the tip?" lives right on the expense).
function expenseTalk(g, e) {
  if (!e) return '';
  const cm = e.comments || [], h = (e.hist || []).slice().reverse();
  return `<div class="sec">Comments</div><div class="card">${cm.length ? cm.map(c => `<div class="cmt">${av(c.by, 1)}<div class="grow"><div><b>${esc(c.by)}</b> <span class="faint">${esc(new Date(c.ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</span></div><div>${esc(c.text)}</div></div></div>`).join('') : '<div class="faint" style="margin-bottom:10px">No comments yet. Ask a question or leave a note for the group.</div>'}
    <div class="row" style="gap:8px"><input class="field" id="f-comment" placeholder="Add a comment" style="margin:0" maxlength="500"><button class="gbtn sm" data-a="addcomment" data-id="${e.id}">${ms('send')} Post</button></div></div>
    ${h.length ? `<div class="sec">History</div><div class="card hist">${h.map(x => `<div class="hrow"><span class="hdot"></span><div class="grow"><div>${esc(x.what)}</div><div class="faint">${esc(x.by)} · ${esc(new Date(x.ts).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }))}</div></div></div>`).join('')}</div>` : ''}`;
}
function expenseDiff(g, a, b) {
  const out = [], M = c => formatMoney(c, g.cur), splitOf = e => { try { const s = splitAmount(e.amount, e.type, e.values); return Object.keys(s).filter(k => s[k] > 0).map(k => name(g, k) + ' ' + M(s[k])).join(', '); } catch (x) { return ''; } };
  if (a.desc !== b.desc) out.push(`Renamed “${a.desc}” to “${b.desc}”`);
  if (a.amount !== b.amount) out.push(`Amount ${M(a.amount)} → ${M(b.amount)}`);
  if (Object.keys(a.payers).sort().join() !== Object.keys(b.payers).sort().join()) out.push(`Paid by ${Object.keys(a.payers).map(k => name(g, k)).join(' + ')} → ${Object.keys(b.payers).map(k => name(g, k)).join(' + ')}`);
  if (a.amount === b.amount && splitOf(a) !== splitOf(b)) out.push(`Split changed to ${splitOf(b)}`);
  if (isoDay(a.date) !== isoDay(b.date)) out.push(`Date ${isoDay(a.date)} → ${isoDay(b.date)}`);
  if (a.cat !== b.cat) out.push(`Category ${catOf(a.cat).label} → ${catOf(b.cat).label}`);
  if ((a.notes || '') !== (b.notes || '')) out.push('Notes changed');
  return out.join(' · ');
}
function pickGroup(title, fn, list) {
  list = list || S.groups;
  if (list.length === 1) return fn(list[0]);
  sheet = { title, opts: list.map(x => ({ label: x.name, html: `${badge(x, 26)}<span>${esc(x.name)}</span>`, fn: () => setTimeout(() => fn(x)) })) }; render();
}
// Two people adding the same dinner a minute apart is the classic double count. Ask before it happens.
function budgetModal(g) {
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Budget" style="max-width:420px"><div class="mhd">${ms('savings', 20)}<b class="grow">Budget for ${esc(g.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="muted" style="margin:0 0 12px">See how much is left, what you can spend per day on a trip, and get a heads-up at 80% and 100%.</div><input class="field" id="bd-amt" inputmode="decimal" placeholder="e.g. 1500" value="${g.budget ? (g.budget / 100).toFixed(2) : ''}"></div>
    <div class="mft">${g.budget ? `<button class="gbtn" data-a="budgetclear">Remove</button>` : ''}<span class="grow"></span><button class="gbtn pro" data-a="budgetsave">Save</button></div></div></div>` };
  render(); setTimeout(() => document.getElementById('bd-amt')?.focus());
}
function budgetCard(g, spent) {
  if (!g.budget) return '';
  const pct = spent / g.budget, left = g.budget - spent, cls = pct >= 1 ? 'over' : pct >= .8 ? 'warn' : '';
  let pace = '';
  if (g.trip && g.trip.end) { const end = new Date(g.trip.end + 'T23:59').getTime(), start = g.trip.start ? new Date(g.trip.start + 'T00:00').getTime() : Date.now(), now = Math.max(Date.now(), start), days = Math.max(1, Math.ceil((end - now) / 864e5)); if (end > Date.now()) pace = left > 0 ? `${formatMoney(Math.floor(left / days), g.cur)} a day left for ${plural(days, 'day')}` : 'Over budget for the rest of the trip'; }
  return `<div class="card budget ${cls}"><div class="row"><b class="grow">${ms('savings', 18)} Budget</b><button class="lnk" data-a="setbudget">Change</button></div>
    <div class="bbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct * 100)}" aria-label="Budget used"><i style="width:${Math.min(100, pct * 100).toFixed(1)}%"></i></div>
    <div class="row" style="font-size:13.5px"><span class="grow"><b class="num">${esc(formatMoney(spent, g.cur))}</b> of ${esc(formatMoney(g.budget, g.cur))}</span><span class="${left < 0 ? 'neg' : 'faint'}">${left >= 0 ? esc(formatMoney(left, g.cur)) + ' left' : esc(formatMoney(-left, g.cur)) + ' over'}</span></div>
    ${pace ? `<div class="faint" style="font-size:12.5px;margin-top:4px">${esc(pace)}</div>` : ''}</div>`;
}
function findDuplicate(g, amt, desc, date) {
  const words = s => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2);
  const mine = new Set(words(desc));
  return g.expenses.find(e => !e.settle && Math.abs(e.amount - amt) <= Math.max(1, amt * .01) && Math.abs(e.date - date) < 2.5 * 864e5
    && (!mine.size || words(e.desc).some(w => mine.has(w)) || catOf(e.cat).label === catOf(form.cat).label));
}
function budgetCheck(g, before) {
  if (!g.budget) return;
  const spent = g.expenses.filter(e => !e.settle).reduce((a, e) => a + e.amount, 0), pct = spent / g.budget, was = before / g.budget;
  const hit = [1, .8].find(x => pct >= x && was < x);
  if (hit) { const left = g.budget - spent, days = g.trip && g.trip.end ? Math.max(0, Math.ceil((new Date(g.trip.end + 'T23:59') - Date.now()) / 864e5)) : 0;
    const [tt, bb] = hit === 1 ? VOICE.budgetOver(g.name, formatMoney(-left, g.cur)) : VOICE.budget80(g.name, formatMoney(left, g.cur), days);
    setTimeout(() => say(tt), 900); if (typeof notify === 'function') notify(tt, bb, { v: 'group', g: g.id }, 'budget-' + g.id); }
}
function saveExpense(dup, force) {
  const g = G(), amt = formAmt(g), r = formShares(g, amt), foreign = form.cur && form.cur !== groupCode(g);
  if (!form.id && !dup && !force) {
    const d = findDuplicate(g, amt, form.desc, form.date ? new Date(form.date + 'T12:00').getTime() : Date.now());
    if (d) { sheet = { title: `Already added? ${name(g, mainPayer(d))} added “${d.desc}” for ${formatMoney(d.amount, g.cur)} on ${sdate(d.date)}.`, opts: [{ icon: 'content_copy', label: 'It’s the same one. Don’t add it again.', fn: () => setTimeout(() => { go({ v: 'group', g: g.id }); say('Not added. Nothing counted twice.'); }) }, { icon: 'add', label: 'It’s a different one. Add it.', fn: () => setTimeout(() => saveExpense(false, true)) }] }; render(); return; }
  }
  const spentBefore = g.expenses.filter(e => !e.settle).reduce((a, e) => a + e.amount, 0);
  let type = form.type, values = vals(), unit = null, adj = null;
  if (type in MORE_TYPES) { unit = type; if (type === 'adjust') { type = 'exact'; values = r.shares; adj = Object.fromEntries(Object.entries(form.v).map(([k, x]) => [k, Math.round((parseFloat(x) || 0) * 100)])); } else type = 'shares'; }
  Object.keys(values).forEach(k => values[k] <= 0 && delete values[k]);
  const payers = form.multi ? Object.fromEntries(Object.entries(form.paid).map(([k, x]) => [k, parseMoney(x) || 0]).filter(([, x]) => x > 0)) : { [form.paidBy]: amt };
  const e = { id: dup ? uid() : (form.id || uid()), desc: form.desc.trim(), amount: amt, payers, type, values, unit, adj, date: form.date ? new Date(form.date + 'T12:00').getTime() : Date.now(), cat: form.cat, notes: form.notes.trim(), receipt: form.receipt || null, items: form.items || null, extras: form.extras || null, origCur: foreign ? form.cur : null, origAmount: foreign ? parseMoney(form.amount) : null, rate: foreign ? parseFloat(form.rate) : null };
  if (foreign && form.ratelock && +form.rate > 0) { g.rates = { ...(g.rates || {}), [form.cur]: +form.rate }; g.upd = Date.now(); }
  const i = g.expenses.findIndex(x => x.id === e.id);
  // Every change is written down, so nothing about an expense ever changes silently.
  const who = (typeof myName === 'function' && myName()) || 'You', old = i >= 0 ? g.expenses[i] : null;
  e.hist = (old && old.hist ? old.hist.slice(-49) : []).concat(old ? (() => { const d = expenseDiff(g, old, e); return d ? [{ ts: Date.now(), by: who, what: d }] : []; })() : [{ ts: Date.now(), by: who, what: dup ? 'Added (copied from another expense)' : 'Added' }]);
  if (dup) e.hist = [{ ts: Date.now(), by: who, what: 'Added (copied from another expense)' }];
  if (old && old.comments) e.comments = old.comments;
  if (i >= 0) g.expenses[i] = e; else g.expenses.push(e);
  if (form.makeDef && !(form.type in MORE_TYPES)) { g.defSplit = { type: form.type, inc: { ...form.inc }, v: { ...form.v } }; }
  if (form.repeat && !dup && !(form.id && (g.expenses.find(x => x.id === form.id) || {}).repeatOf)) { (g.repeats = g.repeats || []).push({ id: uid(), desc: e.desc, amount: e.amount, payers: e.payers, type: e.type, values: e.values, unit: e.unit, adj: e.adj, cat: e.cat, every: form.repeat, next: nextDate(e.date, form.repeat) }); e.repeatOf = g.repeats[g.repeats.length - 1].id; }
  save(); budgetCheck(g, spentBefore); postExpenseToChat(g, e, i >= 0); const back_ = route.from && route.from.v === 'chat' ? route.from : { v: 'group', g: g.id }; go(back_); say(dup ? `Added another “${e.desc}” to ${g.name}` : i >= 0 ? `Saved changes to “${e.desc}”` : `Added “${e.desc}” to ${g.name}`);
}
function catSheet() {
  const all = CAT_GROUPS.map(([grp, , list]) => list.map(([k]) => ({ k, grp })));
  sheet = { title: 'Choose a category', opts: [].concat(...all, S.customCats.map(c => ({ k: c.key, grp: 'Custom' }))).map(({ k, grp }) => ({ html: `${tile(k, 28)}<span class="grow">${esc(catOf(k).label)}</span><span class="faint">${esc(grp)}</span>`, fn: () => { form.cat = k; form.picked = true; } })).concat([{ icon: 'add', label: 'New custom category…', fn: () => setTimeout(newCatModal) }]) };
  render();
}
function newCatModal() {
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="New category"><div class="mhd"><b class="grow">New category</b></div><div class="mbd"><label class="flabel" for="nc-name">Name</label><input class="field" id="nc-name" placeholder="e.g. Band practice"><label class="flabel" for="nc-words">Words that mean this category <span class="faint">(optional)</span></label><input class="field" id="nc-words" placeholder="rehearsal, studio, gig" style="margin:0"></div><div class="mft"><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro" data-a="savecat">Add category</button></div></div></div>` };
  render(); setTimeout(() => document.getElementById('nc-name')?.focus());
}
async function camStatus() {
  const el = document.getElementById('camstat'); if (!el) return;
  let st = 'not asked yet';
  try { if (navigator.permissions) { const p = await navigator.permissions.query({ name: 'camera' }); st = p.state === 'granted' ? 'allowed' : p.state === 'denied' ? 'blocked' : 'not asked yet'; } } catch (e) { /* unsupported */ }
  if (DESK) { try { const s = await DESK.cameraStatus(); if (s && s !== 'unknown') st = s === 'granted' ? 'allowed' : s === 'denied' || s === 'restricted' ? 'blocked' : 'not asked yet'; } catch (e) { /* ignore */ } }
  el.textContent = `Used only while you scan a bill. Access: ${st}.`;
}
function openFriendForm(f, from) {
  form = f ? { id: f.id, origName: f.name, name: f.name, email: f.email || '', phone: f.phone || '', pay: { ...(f.pay || {}) }, groups: {} } : { name: '', email: '', phone: '', pay: {}, groups: {} };
  go({ v: 'friendedit', from: from || { v: route.v, g: route.g, f: route.f } });
  setTimeout(() => document.getElementById('fr-name')?.focus());
}
function saveFriend() {
  const nm = form.name.trim(); let f;
  if (form.id) {
    f = S.friends.find(x => x.id === form.id);
    if (f.name !== nm) S.groups.forEach(g => g.members.slice(1).forEach(m => { if (m.name.toLowerCase() === f.name.toLowerCase()) m.name = nm; }));
    Object.assign(f, { name: nm, email: form.email.trim(), phone: form.phone.trim(), pay: form.pay });
  } else { f = { id: 'f_' + uid(), name: nm, email: form.email.trim(), phone: form.phone.trim(), pay: form.pay }; S.friends.push(f); }
  Object.keys(form.groups).filter(k => form.groups[k]).forEach(gid => { const g = S.groups.find(x => x.id === gid); if (!g.members.some(m => m.name.toLowerCase() === nm.toLowerCase())) g.members.push({ id: uid(), name: nm }); });
  save(); go({ v: 'friend', f: f.id }); say(form.id ? 'Friend saved' : `${nm} added`);
}

// ---------- events ----------
app.addEventListener('click', ev => {
  const t = ev.target.closest('[data-a]'); if (!t) return;
  if ((t.classList.contains('sheet') || t.classList.contains('modal')) && ev.target !== t) return;
  const a = t.dataset.a, g = G();
  if (scanClick(a, t, ev)) return;
  if (chatClick(a, t)) return;
  if (saversClick(a, t)) return;
  if (activityClick(a, t)) return;
  if (healthClick(a, t)) return;
  if (syncClick(a, t)) return;
  if (notifyClick(a, t)) return;
  if (a === 'iqadd') return quickBarAdd();
  if (a === 'explain') { modal = { kind: 'explain', g: route.g, m: t.dataset.m }; return render(); }
  if (a === 'sharegroup') { const sg = (modal && modal.g && S.groups.find(x => x.id === modal.g)) || G(); return openShare(sg); }
  if (a === 'copyshare') return copy(modal.link, 'Link copied. Paste it in your group chat.');
  if (a === 'copysummary') return copy(summary(S.groups.find(x => x.id === modal.g)), 'Summary copied.');
  if (a === 'pickcur') { const gc = groupCode(g); sheet = { title: 'Paid in which currency?', opts: [gc, ...Object.keys(CURRENCIES).filter(c => c !== gc)].map(c => ({ html: `<b style="width:44px">${c}</b><span class="grow">${esc(CURRENCIES[c].trim())}</span>${c === gc ? '<span class="faint">group currency</span>' : ''}`, fn: () => { if (form.cur !== c) { form.cur = c; form.rate = ''; const lk = (g.rates || {})[c]; if (lk) form.rate = String(lk); else if (c !== gc) setTimeout(() => app.querySelector('[data-a=getrate]')?.click(), 30); } } })) }; return render(); }
  if (a === 'ratelocktog') { form.ratelock = !form.ratelock; render(); return; }
  if (a === 'rateunlock') { if (g.rates) { delete g.rates[form.cur]; g.upd = Date.now(); } form.ratelock = false; save(); render(); return; }
  if (a === 'getrate') { const gc = groupCode(g), from = form.cur; t.disabled = true; fxRate(from, gc).then(r => { if (form && form.cur === from && r) { form.rate = String(+(+r).toFixed(6)); render(); } }).catch(() => { say("Couldn't fetch a rate. Type it in."); render(); }); return; }
  if (a === 'rmmember') { const eg = S.groups.find(x => x.id === form.id), i = eg.members.findIndex(m => m.id === t.dataset.id); const [rm] = eg.members.splice(i, 1); save(); say(`Removed ${rm.name} from ${eg.name}`, () => { eg.members.splice(i, 0, rm); save(); }); return; }
  if (a === 'back') back();
  else if (a === 'start') { if (typeof demoStart === 'function') return demoStart(true); S.welcomed = true; save(); go({ v: 'home' }); }
  else if (a === 'startempty') { S.welcomed = true; save(); go({ v: 'home' }); }
  else if (a === 'nav') go({ v: t.dataset.v });
  else if (a === 'open') go({ v: 'group', g: t.dataset.id });
  else if (a === 'openex') { const og = S.groups.find(x => x.id === t.dataset.g), e = og.expenses.find(x => x.id === t.dataset.id); if (e && !e.settle) { route.g = og.id; openAdd(og, e, null, { v: 'friend', f: route.f }); } else go({ v: 'group', g: og.id }); }
  else if (a === 'friend') go({ v: 'friend', f: t.dataset.id });
  else if (a === 'addfriend') openFriendForm(null);
  else if (a === 'editfriend') { modal = null; openFriendForm(S.friends.find(x => x.id === t.dataset.id), { v: route.v === 'friendedit' ? 'friends' : route.v, f: t.dataset.id, g: route.g }); }
  else if (a === 'savefriend') saveFriend();
  else if (a === 'delfriend') { const f = S.friends.find(x => x.id === form.id), b = friendBal(f);
    sheet = { title: b.net ? `${f.name} still has an open balance. Remove anyway? Their group expenses stay.` : `Remove ${f.name}? Their group expenses stay.`, opts: [{ icon: 'delete', label: 'Remove friend', danger: true, fn: () => { S.friends.splice(S.friends.indexOf(f), 1); S.groups.forEach(gg => { gg.members.slice(1).forEach(m => { if (m.name.toLowerCase() === f.name.toLowerCase() && !gg.expenses.some(e => e.values[m.id] || payersOf(e)[m.id])) gg.members.splice(gg.members.indexOf(m), 1); }); }); save(); setTimeout(() => { go({ v: 'friends' }); say(`Removed ${f.name}`); }); } }] }; render(); }
  else if (a === 'friendexpense') { const f = S.friends.find(x => x.id === t.dataset.id), list = S.groups.filter(gg => gg.members.slice(1).some(m => m.name.toLowerCase() === f.name.toLowerCase()));
    return qxOpen({ sel: [{ k: 'p', v: f.name }] }); }
  else if (a === 'payfriend') payModalFor(S.friends.find(x => x.id === t.dataset.id), 'out');
  else if (a === 'recordfriend') { const f = S.friends.find(x => x.id === t.dataset.id); payModalFor(f, t.dataset.dir); if (t.dataset.dir === 'out') { modal.method = 'other'; render(); } }
  else if (a === 'iou') openIou(S.friends.find(x => x.id === t.dataset.id), t.dataset.dir);
  else if (a === 'requestfriend') requestFor(S.friends.find(x => x.id === t.dataset.id));
  else if (a === 'paygroup' || a === 'reqgroup') { const tr = settlePlan(g)[+t.dataset.i], other = name(g, a === 'paygroup' ? tr.to : tr.from), f = friendByName(other);
    if (a === 'paygroup') { modal = { kind: 'pay', dir: 'out', f: f && f.id, name: other, parts: [{ g: g.id, ...tr }], cur: g.cur, amount: (tr.amount / 100).toFixed(2), total: tr.amount, step: 'choose', method: null, note: '' }; render(); }
    else { modal = { kind: 'request', f: f && f.id, name: other, amount: tr.amount, cur: g.cur, note: g.name }; render(); } }
  else if (a === 'paywith') { const f = S.friends.find(x => x.id === modal.f), k = t.dataset.k, amt = (parseMoney(modal.amount) / 100).toFixed(2), groups = [...new Set(modal.parts.map(p => S.groups.find(x => x.id === p.g).name))].join(', ');
    modal.method = k; if (PAY[k].link) { openLink(PAY[k].link(f.pay[k], amt, `${groups} · ${BRAND}`)); modal.step = 'confirm'; render(); } else copy(`${PAY[k].label}: ${f.pay[k]}`, `${PAY[k].label} details copied. Send ${formatMoney(parseMoney(modal.amount), modal.cur)}, then record it.`); }
  else if (a === 'paymethod') { modal.method = t.dataset.k; render(); }
  else if (a === 'paystep') { modal.step = t.dataset.s; render(); }
  else if (a === 'payrecord') recordPayment();
  else if (a === 'reqchat') { const c = requestChat(); postRequestToChat(c, modal.name, modal.amount, modal.cur, modal.note); modal = null; render(); say(`Request sent in ${c.name}`); }
  else if (a === 'copyreq') { const txt = document.getElementById('rq-msg').value; copy(txt, 'Request copied. Paste it in a chat or email.'); }
  else if (a === 'mypay') { modal = null; go({ v: 'settings' }); setTimeout(() => { document.getElementById('mp-venmo')?.scrollIntoView({ block: 'center' }); document.getElementById('mp-venmo')?.focus(); }, 50); }
  else if (a === 'copytext') copy(t.dataset.t, 'Copied');
  else if (a === 'undopay') { const og = S.groups.find(x => x.id === t.dataset.g), i = og.expenses.findIndex(x => x.id === t.dataset.id); const [rm] = og.expenses.splice(i, 1); save(); say('Payment deleted', () => { og.expenses.splice(i, 0, rm); save(); }); }
  else if (a === 'pro') go({ v: 'pro', from: route.v });
  else if (a === 'settle') go({ v: 'settle', g: route.g });
  else if (a === 'add') openAdd(g);
  else if (a === 'quickadd') pickGroup('Add an expense to…', x => openAdd(x));
  else if (a === 'quick') { modal = { kind: 'quick', text: '' }; render(); setTimeout(() => document.getElementById('qa')?.focus()); }
  else if (a === 'qeg') { modal.text = t.dataset.t; render(); setTimeout(() => { const q = document.getElementById('qa'); q?.focus(); q?.setSelectionRange(q.value.length, q.value.length); }); }
  else if (a === 'closemodal') { modal = null; render(); }
  else if (a === 'qbulk') { modal.bulk = modal.text || ''; render(); setTimeout(() => document.getElementById('qbulk')?.focus(), 20); }
  else if (a === 'bulksave') {
    const ps = (modal.bulk || '').split('\n').map(s => s.trim()).filter(Boolean).map(l => parseQuick(l)).filter(p => p && p.amount > 0 && p.desc);
    ps.forEach(p => p.g.expenses.push({ id: uid(), desc: p.desc, amount: p.amount, payers: { [p.payer]: p.amount }, type: 'equal', values: Object.fromEntries(p.who.map(id => [id, 1])), date: p.date || Date.now(), cat: p.cat, notes: '' }));
    modal = null; save(); render(); say(`Added ${ps.length} expense${ps.length === 1 ? '' : 's'}`);
  }
  else if (a === 'qsave' || a === 'qedit') { const p = parseQuick(modal.text); modal = null; if (!p) return render();
    const values = Object.fromEntries(p.who.map(id => [id, 1]));
    if (a === 'qedit') { route.g = p.g.id; return openAdd(p.g, null, { desc: p.desc, amount: p.amount ? (p.amount / 100).toFixed(2) : '', paidBy: p.payer, cat: p.cat, picked: true, inc: Object.fromEntries(p.g.members.map(m => [m.id, p.who.includes(m.id)])) }); }
    p.g.expenses.push({ id: uid(), desc: p.desc, amount: p.amount, payers: { [p.payer]: p.amount }, type: 'equal', values, date: p.date || Date.now(), cat: p.cat, notes: '' });
    if (p.monthly) S.bills.push({ id: uid(), kind: 'sub', g: p.g.id, label: p.desc, amount: p.amount, paidBy: p.payer, due: Math.min(28, new Date().getDate()), period: 'monthly', who: p.who, logged: [mKey(new Date())] });
    save(); go({ v: 'group', g: p.g.id }); say(`Added ${p.desc}${p.monthly ? ' (repeats monthly)' : ''}`); }
  else if (a === 'edit') { const e = g.expenses.find(x => x.id === t.dataset.id); if (e) openAdd(g, e); }
  else if (a === 'delex') { ev.stopPropagation(); const i = g.expenses.findIndex(x => x.id === t.dataset.id); if (i < 0) return; const [rm] = g.expenses.splice(i, 1); save(); say(`Deleted “${rm.desc}”`, () => { g.expenses.splice(i, 0, rm); save(); }); }
  else if (a === 'undo') { const u = toast && toast.undo; toast = null; if (u) u(); render(); }
  else if (a === 'toastact') { const f = toast && toast.act && toast.act.fn; toast = null; render(); if (f) f(); }
  else if (a === 'search') { searching = !searching; if (!searching) query = ''; render(); if (searching) setTimeout(() => document.getElementById('q')?.focus()); }
  else if (a === 'remind') copy(summary(g), 'Summary copied. Paste it in your group chat.');
  else if (a === 'gmenu') { sheet = { title: g.name, opts: [{ icon: 'edit', label: 'Edit group and people', fn: () => { form = { id: g.id, name: g.name, cur: g.cur, code: groupCode(g), trip: !!(g.trip && g.trip.start), start: g.trip && g.trip.start || isoDay(Date.now()), end: g.trip && g.trip.end || '', icon: g.icon, color: g.color, people: [''], pick: {} }; setTimeout(() => go({ v: 'newgroup' })); } }, { icon: 'content_copy', label: 'Copy a summary for the group chat', fn: () => setTimeout(() => copy(summary(g), 'Summary copied. Paste it in your group chat.')) }, { icon: 'event_repeat', label: (g.repeats || []).length ? `Repeating expenses (${g.repeats.length})` : 'Repeating expenses', fn: () => setTimeout(() => repeatsModal(g)) }, { icon: 'account_balance', label: 'Add from a bank statement (CSV)', fn: () => setTimeout(() => document.getElementById('stfile')?.click()) }, { icon: 'call_split', label: g.noSimplify ? 'Simplify debts: off (tap to turn on)' : 'Simplify debts: on (tap to turn off)', fn: () => { g.noSimplify = !g.noSimplify; save(); setTimeout(() => say(g.noSimplify ? 'Everyone now settles directly with the people they shared costs with.' : 'Owestar will find the fewest payments again.')); } }, ...(g.defSplit ? [{ icon: 'bookmark', label: `Default split: ${defLabel(g, g.defSplit)} (tap to remove)`, fn: () => { delete g.defSplit; save(); setTimeout(() => say('Default split removed')); } }] : []), { icon: 'savings', label: g.budget ? `Budget: ${formatMoney(g.budget, g.cur)}` : 'Set a budget', fn: () => setTimeout(() => budgetModal(g)) }, { icon: 'picture_as_pdf', label: 'Trip report (PDF)', fn: () => setTimeout(() => saveReport(g)) }, { icon: 'table_view', label: 'Spreadsheet of every expense (CSV)', fn: () => { if (typeof needPro === 'function' && !needPro('report')) return; download(`${g.name}.csv`, csvFor([g]), 'text/csv'); } }, { icon: 'delete', label: 'Delete group', danger: true, fn: () => { const i = S.groups.indexOf(g); S.groups.splice(i, 1); S.bills = S.bills.filter(b => b.g !== g.id); save(); setTimeout(() => { go({ v: 'home' }); say(`Deleted ${g.name}`); }); } }] }; render(); }
  else if (a === 'nudgeall') { const lines = []; S.friends.forEach(f => { const b = friendBal(f); if (b.net > 0) lines.push(`• ${f.name}: ${totals(b.tot)}`); });
    const links = payLinksForMe(0, '').map(l => `${l.label}: ${S.me.pay[l.k]}`);
    copy(`Friendly reminder from ${BRAND}:\n${lines.join('\n')}${links.length ? '\n\nPay me via ' + links.join(' · ') : ''}\nThanks!`, 'Reminder for everyone copied.'); }
  else if (a === 'cat') { form.cat = t.dataset.c; form.picked = true; render(); }
  else if (a === 'allcats') catSheet();
  else if (a === 'savecat') { const n = document.getElementById('nc-name').value.trim(); if (!n) return; const words = document.getElementById('nc-words').value.split(',').map(s => s.trim()).filter(Boolean);
    const c = { key: 'c_' + uid(), label: n, icon: 'label', color: GCOLORS[S.customCats.length % GCOLORS.length], group: 'Custom', words }; S.customCats.push(c); if (form) { form.cat = c.key; form.picked = true; } modal = null; save(); render(); say(`Category “${n}” added`); }
  else if (a === 'type') { form.type = t.dataset.t; form.v = form.type === 'shares' ? Object.fromEntries(g.members.map(m => [m.id, '1'])) : {}; render(); }
  else if (a === 'incm') { form.inc[t.dataset.m] = !form.inc[t.dataset.m]; render(); }
  else if (a === 'incall') { g.members.forEach(m => { form.inc[m.id] = true; }); render(); }
  else if (a === 'incnone') { g.members.forEach(m => { form.inc[m.id] = false; }); render(); }
  else if (a === 'incpair') { const other = form.paidBy === me(g) ? (g.members.find(m => m.id !== me(g)) || {}).id : form.paidBy; g.members.forEach(m => { form.inc[m.id] = m.id === me(g) || m.id === other; }); render(); }
  else if (a === 'fillrest') {
    const amt = formAmt(g), ids = g.members.map(m => m.id).filter(id => form.inc[id]), empty = ids.filter(id => !String(form.v[id] || '').trim());
    const targets = empty.length ? empty : ids;
    if (form.type === 'percent') { const used = ids.reduce((s, id) => s + (empty.includes(id) ? 0 : parseFloat(form.v[id]) || 0), 0), left = Math.max(0, 100 - used); targets.forEach((id, i) => { const each = Math.floor(left / targets.length * 100) / 100; form.v[id] = String(i === targets.length - 1 ? +(left - each * (targets.length - 1)).toFixed(2) : each); }); }
    else { const used = ids.reduce((s, id) => s + (empty.includes(id) ? 0 : parseMoney(form.v[id]) || 0), 0), left = Math.max(0, amt - used), parts = largestRemainder(left, targets.slice().sort().map(id => [id, 1])); targets.forEach(id => { form.v[id] = ((parts[id] || 0) / 100).toFixed(2); }); }
    render();
  }
  else if (a === 'addcomment') {
    const inp = document.getElementById('f-comment'), text = (inp && inp.value || '').trim(), e = g && g.expenses.find(x => x.id === t.dataset.id); if (!text || !e) return;
    const by = (typeof myName === 'function' && myName()) || 'You';
    (e.comments = e.comments || []).push({ by, text: text.slice(0, 500), ts: Date.now() }); save(); inp.value = '';
    const c = typeof chatFor === 'function' && chatFor(g.id); if (c) sendChat(c, { k: 'text', text: `On “${e.desc}”: ${text.slice(0, 500)}` });
    render(); say(c ? 'Comment posted, and shared in the group chat' : 'Comment posted');
  }
  else if (a === 'moretypes') { sheet = { title: 'More ways to split', opts: Object.entries(MORE_TYPES).map(([k, l]) => ({ html: `<b>${l}</b><span class="faint">${({ seats: 'family and team plans', days: 'nights or days stayed', usage: 'kWh, GB, room size', adjust: 'equal, plus or minus extras' })[k]}</span>`, fn: () => { form.type = k; form.v = k === 'adjust' ? {} : Object.fromEntries(g.members.map(m => [m.id, '1'])); } })) }; render(); }
  else if (a === 'payer') { sheet = { title: 'Who paid?', opts: g.members.map(m => ({ html: `${av(m.name, 1)}<span>${esc(m.name)}</span>`, fn: () => { form.paidBy = m.id; } })).concat([{ icon: 'group', label: 'Several people', fn: () => { form.multi = true; const amt = parseMoney(form.amount); if (amt) form.paid = { [form.paidBy]: (amt / 100).toFixed(2) }; } }]) }; render(); }
  else if (a === 'single') { form.multi = false; render(); }
  else if (a === 'pick') { const fn = sheet.opts[+t.dataset.i].fn; sheet = null; fn(); render(); }
  else if (a === 'close') { sheet = null; render(); }
  else if (a === 'paid') { const tr = settlePlan(g)[+t.dataset.i]; pay(g, tr, 'other'); save(); say(`${name(g, tr.from)} paid ${tr.to === me(g) ? 'you' : name(g, tr.to)} ${formatMoney(tr.amount, g.cur)}`); }
  else if (a === 'setbudget') budgetModal(g);
  else if (a === 'budgetsave') { const v = parseMoney((document.getElementById('bd-amt') || {}).value || ''); if (!(v > 0)) return say('Enter an amount'); g.budget = v; modal = null; save(); render(); say('Budget set'); }
  else if (a === 'budgetclear') { delete g.budget; modal = null; save(); render(); }
  else if (a === 'saveex') saveExpense(false);
  else if (a === 'dupform') saveExpense(true);
  else if (a === 'delform') { const i = g.expenses.findIndex(x => x.id === form.id); const [rm] = g.expenses.splice(i, 1); save(); go({ v: 'group', g: g.id }); say(`Deleted “${rm.desc}”`, () => { g.expenses.splice(i, 0, rm); save(); }); }
  else if (a === 'viewreceipt') { IDB.get(form.receipt).then(url => { if (!url) return say('Receipt image not found.'); modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" style="max-width:640px"><div class="mhd"><b class="grow">Receipt</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><div class="mbd"><img src="${url}" alt="Receipt" style="max-width:100%;max-height:70vh;border-radius:12px;display:block;margin:auto"></div></div></div>` }; render(); }); }
  else if (a === 'newbill') { if (!S.groups.length) return; const kind = t.dataset.k; const bg = S.groups.find(x => x.id === 'flat') || S.groups[0];
    if (!kind) { sheet = { title: 'Add…', opts: [{ icon: 'home', label: 'Monthly bill (rent, internet, power)', fn: () => setTimeout(() => startBill('bill', bg)) }, { icon: 'smart_toy', label: 'Shared subscription (AI tools, streaming, apps)', fn: () => setTimeout(() => startBill('sub', bg)) }] }; return render(); }
    startBill(kind, bg); }
  else if (a === 'preset') { form.label = t.dataset.p; render(); }
  else if (a === 'billgroup') { sheet = { title: 'Which group?', opts: S.groups.map(x => ({ html: `${badge(x, 26)}<span>${esc(x.name)}</span>`, fn: () => { form.g = x.id; form.paidBy = me(x); form.who = Object.fromEntries(x.members.map(m => [m.id, true])); } })) }; render(); }
  else if (a === 'billpayer') { const bg = S.groups.find(x => x.id === form.g); sheet = { title: 'Who pays it?', opts: bg.members.map(m => ({ html: `${av(m.name, 1)}<span>${esc(m.name)}</span>`, fn: () => { form.paidBy = m.id; } })) }; render(); }
  else if (a === 'savebill') { S.bills.push({ id: uid(), kind: form.kind, g: form.g, label: form.label.trim(), amount: parseMoney(form.amount), paidBy: form.paidBy, due: parseInt(form.due, 10), period: 'monthly', who: form.kind === 'sub' ? Object.keys(form.who).filter(k => form.who[k]) : [], logged: [] }); save(); go({ v: 'rent' }); say(form.kind === 'sub' ? 'Subscription added' : 'Bill added'); }
  else if (a === 'delbill') { const i = S.bills.findIndex(x => x.id === t.dataset.id); const [rm] = S.bills.splice(i, 1); save(); say(`Removed ${rm.label}`, () => { S.bills.splice(i, 0, rm); save(); }); }
  else if (a === 'logbill') { const b = S.bills.find(x => x.id === t.dataset.id), bg = S.groups.find(x => x.id === b.g), d = new Date();
    if (!b.logged.includes(mKey(d))) { const who = b.who && b.who.length ? b.who : bg.members.map(m => m.id); b.logged.push(mKey(d));
      bg.expenses.push({ id: uid(), desc: `${b.label} · ${MONTHS[d.getMonth()]}`, amount: b.amount, payers: { [b.paidBy]: b.amount }, type: 'equal', values: Object.fromEntries(who.map(id => [id, 1])), date: Date.now(), cat: b.kind === 'sub' ? guessCategory(b.label) : /rent/i.test(b.label) ? 'rent' : (guessCategory(b.label) === 'general' ? 'utilities' : guessCategory(b.label)), notes: '' }); save(); say(`${b.label} split with ${bg.name}`); } }
  else if (a === 'range') { range = t.dataset.r; render(); }
  else if (a === 'accent') { S.settings.accent = +t.dataset.i; save(); render(); }
  else if (a === 'mode') { S.settings.mode = t.dataset.m; save(); render(); }
  else if (a === 'style') { S.settings.style = t.dataset.s; save(); render(); }
  else if (a === 'ai') { S.settings.ai = t.dataset.v; save(); render(); }
  else if (a === 'camtest') scanTestCamera();
  else if (a === 'backup') download(`owestar-backup-${isoDay(Date.now())}.json`, JSON.stringify(S, null, 2), 'application/json');
  else if (a === 'csvall' || a === 'exportall') download(`owestar-${isoDay(Date.now())}.csv`, csvFor(S.groups), 'text/csv');
  else if (a === 'wipe') { sheet = { title: 'Erase all groups, friends, expenses and settings on this device?', opts: [{ icon: 'delete', label: 'Erase everything', danger: true, fn: () => { localStorage.removeItem(KEY); S = demo(); S.groups = []; S.bills = []; S.friends = []; S.welcomed = true; save(); setTimeout(() => { go({ v: 'home' }); say('Everything erased'); }); } }] }; render(); }
  else if (a === 'plan') { plan = t.dataset.p; render(); }
  else if (a === 'trial') say('Purchases open when Owestar launches in the app stores.');
  else if (a === 'newgroup') { form = { name: '', cur: '$', code: 'USD', trip: false, start: isoDay(Date.now()), end: '', people: [''], pick: {}, icon: 1, color: 0 }; go({ v: 'newgroup' }); }
  else if (a === 'pickf') { form.pick[t.dataset.id] = !form.pick[t.dataset.id]; render(); }
  else if (a === 'gicon') { form.icon = +t.dataset.i; render(); }
  else if (a === 'gcolor') { form.color = +t.dataset.i; render(); }
  else if (a === 'addp') { form.people.push(''); render(); }
  else if (a === 'savegroup') { const names = [...S.friends.filter(f => form.pick[f.id]).map(f => f.name), ...form.people.map(p => p.trim()).filter(Boolean)];
    if (form.id) { const eg = S.groups.find(x => x.id === form.id); Object.assign(eg, { name: form.name.trim(), cur: CURRENCIES[form.code], code: form.code, trip: form.trip ? { start: form.start, end: form.end } : null, icon: form.icon, color: form.color }); names.forEach(p => { if (!eg.members.some(m => m.name.toLowerCase() === p.toLowerCase())) eg.members.push({ id: uid(), name: p }); }); syncFriends(); save(); go({ v: 'group', g: eg.id }); say('Group saved'); }
    else { const ng = { id: uid(), name: form.name.trim(), cur: CURRENCIES[form.code], code: form.code, trip: form.trip ? { start: form.start, end: form.end } : null, icon: form.icon, color: form.color, members: [{ id: uid(), name: 'You' }, ...[...new Set(names)].map(p => ({ id: uid(), name: p }))], expenses: [] }; S.groups.unshift(ng); syncFriends(); save(); go({ v: 'group', g: ng.id }); say('Group created'); } }
});
function startBill(kind, bg) { form = { kind, label: '', amount: '', due: String(Math.min(28, new Date().getDate())), g: bg.id, paidBy: me(bg), who: Object.fromEntries(bg.members.map(m => [m.id, true])) }; go({ v: 'bill' }); }

app.addEventListener('input', ev => {
  const t = ev.target;
  if (scanInput(t)) return;
  if (chatInput(t) || notifyInput(t) || activityInput(t)) return;
  if (t.id === 'f-desc') { const pc = form.cat, pe = !String(form.desc || '').trim(); form.desc = t.value; if (!form.picked) form.cat = guessCategory(t.value, S.customCats);
    // only redraw when something you can see changes (category chip, or Save switching on/off); a redraw on every key made the background blink
    if (form.cat === pc && pe === !t.value.trim()) return; }
  else if (t.id === 'f-amount') { form.amountRaw = t.value; form.amount = amountFromInput(t.value); }
  else if (t.id === 'f-rate') form.rate = t.value;
  else if (t.id === 'iq') iqText = t.value;
  else if (t.id === 'g-code') form.code = t.value;
  else if (t.id === 'g-trip') form.trip = t.checked;
  else if (t.id === 'g-start') { form.start = t.value; return; }
  else if (t.id === 'g-end') { form.end = t.value; return; }
  else if (t.id === 'sh-name') { S.me.name = t.value.trim() || 'You'; save(); clearTimeout(window._shT); window._shT = setTimeout(async () => { if (modal && modal.kind === 'share') { modal.link = await makeShareLink(S.groups.find(x => x.id === modal.g)); const f = document.querySelector('.mpanel input[readonly]'); if (f) f.value = modal.link; } }, 300); return; }
  else if (t.id === 's-myname') { S.me.name = t.value.trim() || 'You'; save(); return; }
  else if (t.id === 's-share') { S.settings.shareBase = t.value.trim(); save(); return; }
  else if (t.id === 'f-notes') { form.notes = t.value; return; }
  else if (t.id === 'f-date') { form.date = t.value; return; }
  else if (t.id === 'q') query = t.value;
  else if (t.id === 'fq') fquery = t.value;
  else if (t.id === 'qa') modal.text = t.value;
  else if (t.id === 'qbulk') modal.bulk = t.value;
  else if (t.id === 'pm-amount') modal.amount = t.value;
  else if (t.id === 'pm-note') { modal.note = t.value; return; }
  else if (t.id === 'rq-msg') return;
  else if (t.id === 'fr-name') form.name = t.value;
  else if (t.id === 'fr-email') { form.email = t.value; return; }
  else if (t.id === 'fr-phone') { form.phone = t.value; return; }
  else if (t.dataset.pay) { form.pay[t.dataset.pay] = t.value.trim(); return; }
  else if (t.dataset.mypay) { S.me.pay[t.dataset.mypay] = t.value.trim(); save(); return; }
  else if (t.dataset.fg) { form.groups[t.dataset.fg] = t.checked; return; }
  else if (t.id === 'g-name') form.name = t.value;
  else if (t.id === 'g-cur') form.cur = t.value;
  else if (t.id === 'b-label') form.label = t.value;
  else if (t.id === 'b-amount') form.amount = t.value;
  else if (t.id === 'b-due') form.due = t.value;
  else if (t.id === 's-key') { S.settings.aiKey = t.value.trim(); save(); return; }
  else if (t.id === 's-model') { S.settings.aiModel = t.value.trim() || 'claude-sonnet-5-5'; save(); return; }
  else if (t.id === 'nc-name' || t.id === 'nc-words') return;
  else if (t.dataset.paid) form.paid[t.dataset.paid] = t.value;
  else if (t.dataset.v && t.classList.contains('mini')) form.v[t.dataset.v] = t.value;
  else if (t.dataset.p) form.people[+t.dataset.p] = t.value;
  else if (t.dataset.m) form.inc[t.dataset.m] = t.checked;
  else if (t.dataset.w) form.who[t.dataset.w] = t.checked;
  else return;
  render();
});
app.addEventListener('change', async ev => {
  const t = ev.target;
  if (t.id === 'f-receipt' && t.files[0]) { const url = await shrinkImage(t.files[0], 1600); const k = 'r_' + uid(); await IDB.put(k, url); form.receipt = k; render(); say('Receipt attached'); }
  if (t.id === 's-restore' && t.files[0]) { try { const d = JSON.parse(await t.files[0].text()); if (!d.groups) throw new Error('not a backup'); S = d; S.settings = Object.assign(demo().settings, S.settings || {}); S.friends = S.friends || []; S.me = S.me || { name: 'You', pay: {} }; S.me.pay = S.me.pay || {}; syncFriends(); save(); go({ v: 'home' }); say('Backup restored'); } catch (e) { say('That file is not an Owestar backup.'); } }
  if (t.id === 's-import' && t.files[0]) {
    try { const nm = t.files[0].name.replace(/\.csv$/i, '').replace(/[_-]+/g, ' ').replace(/\s*\d{4}.*$/, '').trim(); const { g, n, skipped } = importSplitwise(await t.files[0].text(), nm || undefined);
      const done = () => { S.welcomed = true; S.groups.unshift(g); syncFriends(); save(); go({ v: 'group', g: g.id }); say(`Imported ${n} expense${n === 1 ? '' : 's'} into ${g.name}${skipped ? ` (${skipped} rows skipped)` : ''}`); };
      sheet = { title: 'Which one of these is you?', opts: g.members.map(m => ({ html: `${av(m.name, 1)}<span>${esc(m.name)}</span>`, fn: () => { claimMe(g, m.id); setTimeout(done); } })) }; render(); }
    catch (e) { say(e.message); }
  }
  if (saversChange(t)) return;
  chatChange(t);
  scanChange(t);
});
app.addEventListener('keydown', ev => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[role=button][data-a]')) { ev.preventDefault(); ev.target.click(); }
  if (ev.key === 'Enter' && ev.target.id === 'cm' && !ev.shiftKey) { ev.preventDefault(); app.querySelector('[data-a=chatsend]')?.click(); }
  if (ev.key === 'Enter' && ev.target.id === 'cj') { ev.preventDefault(); app.querySelector('[data-a=joinchat]')?.click(); }
  if (ev.key === 'Enter' && ev.target.id === 'iq') { ev.preventDefault(); quickBarAdd(); }
  if (ev.key === 'Enter' && ev.target.id === 'qa') { ev.preventDefault(); app.querySelector('[data-a=qsave]:not([disabled])')?.click(); }
});
app.addEventListener('contextmenu', ev => {
  const row = ev.target.closest('.ex[data-id]'); if (!row || !G()) return;
  ev.preventDefault(); const g = G(), e = g.expenses.find(x => x.id === row.dataset.id); if (!e) return;
  sheet = { title: e.desc, opts: [...(e.settle ? [] : [{ icon: 'edit', label: 'Edit', fn: () => setTimeout(() => openAdd(g, e)) }, { icon: 'content_copy', label: 'Duplicate', fn: () => { g.expenses.push(Object.assign({}, JSON.parse(JSON.stringify(e)), { id: uid(), date: Date.now() })); save(); setTimeout(() => say('Expense duplicated')); } }]), { icon: 'delete', label: 'Delete', danger: true, fn: () => { const i = g.expenses.indexOf(e); g.expenses.splice(i, 1); save(); setTimeout(() => say(`Deleted “${e.desc}”`, () => { g.expenses.splice(i, 0, e); save(); })); } }] };
  render();
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { if (modal && modal.kind === 'snapcam') { closeSnapCam(); modal = null; return render(); } if (modal && modal.done) return modal.done(); if (modal) { modal = null; return render(); } if (sheet) { sheet = null; return render(); } if (!TOP.includes(route.v) && route.v !== 'welcome' && route.v !== 'settings') return back(); }
  if (!mod(ev) || route.v === 'welcome') return;
  const k = ev.key.toLowerCase();
  if (k === 'k') { ev.preventDefault(); modal = { kind: 'quick', text: '' }; render(); setTimeout(() => document.getElementById('qa')?.focus()); }
  else if (k === 'n') { ev.preventDefault(); qxOpen(); }
  else if (k === 'f' && route.v === 'group') { ev.preventDefault(); searching = true; render(); setTimeout(() => document.getElementById('q')?.focus()); }
  else if (k === 's' && !ev.shiftKey) { ev.preventDefault(); startScan(); }
  else if (k === 'd') { ev.preventDefault(); openFriendForm(null); }
});
let rz = 0, lastWide = wide();
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (wide() !== lastWide) { lastWide = wide(); render(); } }, 120); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.settings.mode === 'auto') render(); deviceSync(); });
window.addEventListener('focus', () => deviceSync());
setTimeout(deviceSync, 50);
if (DESK && DESK.onMenu) DESK.onMenu(cmd => { if (cmd === 'quick') { modal = { kind: 'quick', text: '' }; render(); } else if (cmd === 'scan') startScan(); else if (cmd === 'settings') go({ v: 'settings' }); else if (cmd === 'friend') openFriendForm(null); else if (cmd === 'new') { if (G()) openAdd(G()); else pickGroup('Add an expense to…', x => openAdd(x)); } });

function shrinkImage(src, max) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.85)); if (src instanceof Blob) URL.revokeObjectURL(img.src); };
    img.onerror = () => rej(new Error('Could not read that image.'));
    img.src = src instanceof Blob ? URL.createObjectURL(src) : src;
  });
}
