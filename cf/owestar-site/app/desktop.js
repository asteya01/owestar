/* Desktop extras (Mac, Windows and Linux).
   - The menu bar / tray shows your balance, who owes what and what's due, and updates as you go.
   - Quick add from anywhere: a floating bar (⌥⌘O on Mac, Ctrl+Alt+O elsewhere) that adds an expense without opening the app.
   - Drop or paste a receipt photo anywhere in the window (or on the Dock icon) and it goes straight to the scanner.
   - Rent, bills and subscriptions go into your calendar, repeating, with a reminder the day before.
   - Go menu shortcuts (⌘1 to ⌘7), keep the window on top, Touch ID for app lock on Macs that have it.
   The drop, paste and calendar parts work in the web app too. */

// ---------- the summary the menu bar shows ----------
function deskSummary() {
  const m = (v, c) => formatMoney(Math.abs(v), c);
  const rows = S.friends.map(f => [f, friendBal(f)]).filter(([, b]) => b.net);
  const fmtTot = tot => Object.entries(tot).filter(([, v]) => v).map(([c, v]) => m(v, c)).join(' + ');
  const owed = rows.filter(([, b]) => b.net > 0).sort((x, y) => y[1].net - x[1].net), owe = rows.filter(([, b]) => b.net < 0).sort((x, y) => x[1].net - y[1].net);
  const { nt } = allTotals(), main = Object.entries(nt).filter(([, v]) => Math.abs(v) >= 1).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))[0];
  const today = new Date(), days = b => { const d = new Date(today.getFullYear(), today.getMonth(), Math.min(b.due || 1, 28)); if (d < new Date(today.getFullYear(), today.getMonth(), today.getDate())) d.setMonth(d.getMonth() + 1); return Math.round((d - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5); };
  const bills = (S.bills || []).map(b => ({ b, n: days(b) })).sort((x, y) => x.n - y.n).slice(0, 4)
    .map(({ b, n }) => { const g = S.groups.find(x => x.id === b.g); return { label: b.label, when: n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : `in ${n} days`, amt: g ? formatMoney(b.amount, g.cur) : '' }; });
  return {
    headline: !main ? 'Everyone’s square' : main[1] > 0 ? `You’re owed ${m(main[1], main[0])}` : `You owe ${m(main[1], main[0])}`,
    short: !main ? '' : (main[1] > 0 ? '+' : '−') + m(main[1], main[0]),
    owed: owed.map(([f, b]) => ({ name: f.name, id: f.id, amt: fmtTot(b.tot) })), owe: owe.map(([f, b]) => ({ name: f.name, id: f.id, amt: fmtTot(b.tot) })),
    bills, groups: S.groups.map(g => ({ id: g.id, name: g.name, cur: g.cur, n: g.members.length })),
  };
}
let DESK_T = 0, DESK_LAST = '';
function deskPush() {
  if (!DESK || !DESK.summary || (S && S.demoMode)) return;
  clearTimeout(DESK_T); DESK_T = setTimeout(() => { try { const s = deskSummary(), j = JSON.stringify(s); if (j !== DESK_LAST) { DESK_LAST = j; DESK.summary(s); } } catch (e) { /* never break the app for the menu bar */ } }, 250);
}
if (DESK && DESK.summary) {
  { const _s = save; save = function () { const r = _s.apply(this, arguments); deskPush(); return r; }; }
  setTimeout(deskPush, 800);
  if (S.settings.menubar === false && DESK.setMenubar) DESK.setMenubar(false);
  if (S.settings.quickKey === false && DESK.setQuickKey) DESK.setQuickKey(false);
}

// ---------- the floating quick-add bar asks this window to read and add ----------
function quickPreview(text, gid) {
  const g = S.groups.find(x => x.id === gid) || G() || S.groups[0];
  if (!g) return { error: 'Make a group in Owestar first.' };
  const p = text.trim() ? parseQuick(text, g) : null;
  if (!p || !(p.amount > 0) || !p.desc) return { group: g.name, ready: false };
  const payer = p.g.members.find(x => x.id === p.payer);
  return { ready: true, group: p.g.name, desc: p.desc, amount: formatMoney(p.amount, p.g.cur), payer: payer ? (payer.id === me(p.g) ? 'you' : payer.name) : 'you', split: p.who.length, each: formatMoney(Math.round(p.amount / Math.max(1, p.who.length)), p.g.cur), monthly: !!p.monthly };
}
function quickAddFrom(text, gid) {
  const g = S.groups.find(x => x.id === gid) || G() || S.groups[0];
  if (!g) return { error: 'Make a group in Owestar first.' };
  const p = parseQuick(text, g); if (!p || !(p.amount > 0) || !p.desc) return { error: 'Add an amount, like “Dinner 84”.' };
  const e = { id: uid(), desc: p.desc, amount: p.amount, payers: { [p.payer]: p.amount }, type: 'equal', values: Object.fromEntries(p.who.map(id => [id, 1])), date: Date.now(), cat: p.cat, notes: '' };
  p.g.expenses.push(e);
  if (p.monthly) S.bills.push({ id: uid(), kind: 'sub', g: p.g.id, label: p.desc, amount: p.amount, paidBy: p.payer, due: Math.min(28, new Date().getDate()), period: 'monthly', who: p.who, logged: [mKey(new Date())] });
  save(); try { postExpenseToChat(p.g, e); } catch (x) {}
  render(); say(`Added ${p.desc} to ${p.g.name}`, () => { const i = p.g.expenses.indexOf(e); if (i >= 0) p.g.expenses.splice(i, 1); save(); render(); });
  return { ok: true, msg: `Added ${p.desc} · ${formatMoney(p.amount, p.g.cur)} to ${p.g.name}` };
}
if (DESK && DESK.onMiniAsk) DESK.onMiniAsk(({ id, kind, data }) => {
  let res;
  try { res = S.demoMode ? { error: 'Finish the demo first.' } : kind === 'preview' ? quickPreview(data.text, data.g) : kind === 'add' ? quickAddFrom(data.text, data.g) : { error: 'unknown' }; }
  catch (e) { res = { error: 'Couldn’t read that. Try “Dinner 84 paid by Sam”.' }; }
  DESK.miniReply(id, res);
});

// ---------- more menu commands: Go to, calendar, friends from the menu bar ----------
if (DESK && DESK.onMenu) DESK.onMenu(cmd => {
  if (typeof cmd !== 'string') return;
  if (cmd.startsWith('nav:')) { modal = null; go({ v: cmd.slice(4) }); }
  else if (cmd.startsWith('friend:')) { const id = cmd.slice(7); if (id && S.friends.some(f => f.id === id)) go({ v: 'friend', f: id }); else go({ v: 'owe' }); }
  else if (cmd === 'ics') billsToCalendar();
  else if (cmd === 'group') go({ v: 'newgroup' });
});

// ---------- receipts: drop or paste a photo anywhere ----------
async function scanImageNow(src) {
  if (!S.groups.length) return say('Make a group first, then scan a receipt.');
  if (S.demoMode) return;
  startScan();
  try { const img = await shrinkImage(src, 2000); setTimeout(() => readBill(img), 60); } catch (e) { say('Couldn’t open that image.'); }
}
let DROP_N = 0;
const dropShow = on => { let el = document.getElementById('dropzone'); if (on && !el) { el = document.createElement('div'); el.id = 'dropzone'; el.innerHTML = `<div class="dz-in">${ms('document_scanner', 34)}<b>Drop a receipt to scan it</b><span>Owestar reads the items and splits them</span></div>`; document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on')); } if (!on && el) { el.classList.remove('on'); setTimeout(() => el.remove(), 180); } };
const hasImage = e => [...(e.dataTransfer ? e.dataTransfer.items : [])].some(i => i.kind === 'file' && /^image\//.test(i.type));
addEventListener('dragenter', e => { if (!hasImage(e) || route.v === 'chat') return; DROP_N++; dropShow(true); });
addEventListener('dragleave', e => { if (!DROP_N) return; if (--DROP_N <= 0) { DROP_N = 0; dropShow(false); } });
addEventListener('dragover', e => { if (hasImage(e) && route.v !== 'chat') e.preventDefault(); });
addEventListener('drop', e => { if (!hasImage(e) || route.v === 'chat') return; e.preventDefault(); DROP_N = 0; dropShow(false);
  const f = [...e.dataTransfer.files].find(x => /^image\//.test(x.type)); if (f) scanImageNow(f); });
document.addEventListener('paste', e => {
  if (route.v === 'scan' || route.v === 'chat' || e.target.closest && e.target.closest('input,textarea,[contenteditable]')) return;
  const it = [...(e.clipboardData ? e.clipboardData.items : [])].find(i => i.type.startsWith('image/'));
  if (it) { e.preventDefault(); scanImageNow(it.getAsFile()); }
});
if (DESK && DESK.onScanImage) DESK.onScanImage(url => scanImageNow(url));

// ---------- bills and subscriptions in your calendar ----------
function billsIcs() {
  const pad = n => String(n).padStart(2, '0'), d8 = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const esc2 = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const now = new Date(), stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = (S.bills || []).map(b => {
    const g = S.groups.find(x => x.id === b.g); if (!g) return '';
    const due = Math.min(28, Math.max(1, b.due || 1)), start = new Date(now.getFullYear(), now.getMonth(), due); if (start < new Date(now.getFullYear(), now.getMonth(), now.getDate())) start.setMonth(start.getMonth() + 1);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    const who = b.who && b.who.length ? b.who : g.members.map(m => m.id), share = Math.round(b.amount / who.length), payer = g.members.find(m => m.id === b.paidBy);
    const mine = who.includes(me(g)) ? ` · your share ${formatMoney(share, g.cur)}` : '';
    const desc = `${b.label}: ${formatMoney(b.amount, g.cur)} for ${g.name}, split ${who.length} ways${mine}. ${payer ? (payer.id === me(g) ? 'You pay it' : payer.name + ' pays it') : ''}. Added by Owestar.`;
    return ['BEGIN:VEVENT', `UID:owestar-${b.id}@owestar.app`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(start)}`, `DTEND;VALUE=DATE:${d8(end)}`, `RRULE:FREQ=MONTHLY;BYMONTHDAY=${due}`,
      `SUMMARY:${esc2(`${b.kind === 'sub' ? '↻ ' : ''}${b.label} due · ${g.name}`)}`, `DESCRIPTION:${esc2(desc)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc2(b.label + ' is due tomorrow')}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  }).filter(Boolean);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Owestar//Bills//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Owestar bills', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
async function billsToCalendar() {
  if (S.demoMode) return say('That works once the demo is over.');
  if (!(S.bills || []).length) return say('Add rent, a bill or a subscription first.');
  const text = billsIcs(), name = 'Owestar bills.ics', n = S.bills.length;
  if (DESK && DESK.openIcs) { const r = await DESK.openIcs(name, text); if (r === 'opened') say(`Opening your calendar with ${n} repeating bill${n === 1 ? '' : 's'}`, null, { icon: 'event' }); else if (r === 'saved') say('Saved. Open the file to add your bills to your calendar.'); return; }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  say(`Downloaded ${n} repeating bill${n === 1 ? '' : 's'}. Open the file to add them to your calendar.`, null, { icon: 'event' });
}

// ---------- settings rows and actions ----------
let DESK_KEY = null;
if (DESK && DESK.quickKey) DESK.quickKey().then(k => { DESK_KEY = k; }).catch(() => {});
const keyLabel = k => PLATFORM === 'darwin' ? k.replace('Alt+Command+', '⌥⌘') : k.replace(/\+/g, ' + ');
function deskSettingsRows() {
  if (!DESK) return '';
  const k = DESK_KEY ? keyLabel(DESK_KEY.key) : (PLATFORM === 'darwin' ? '⌥⌘O' : 'Ctrl + Alt + O');
  const reg = !DESK_KEY || DESK_KEY.registered || S.settings.quickKey === false;
  return `<div class="setrow"><div class="grow"><div class="st">Quick add from anywhere</div><div class="sd">Press <kbd>${esc(k)}</kbd> in any app to add an expense without opening Owestar.${reg ? '' : ' Your desktop didn’t allow the shortcut; use the tray or the Dock menu instead.'}</div></div><button class="toggle" data-a="quickkeytoggle" aria-pressed="${S.settings.quickKey !== false}" aria-label="Quick add from anywhere"><i></i></button></div>
    <div class="setrow"><div class="grow"><div class="st">${PLATFORM === 'darwin' ? 'Balance in the menu bar' : 'Balance in the tray'}</div><div class="sd">See who owes what and what’s due, without opening the window.</div></div><button class="toggle" data-a="menubartoggle" aria-pressed="${S.settings.menubar !== false}" aria-label="Balance in the menu bar"><i></i></button></div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'billsics') { e.stopPropagation(); billsToCalendar(); }
  else if (a === 'menubartoggle') { e.stopPropagation(); S.settings.menubar = S.settings.menubar === false; save(); if (DESK.setMenubar) DESK.setMenubar(S.settings.menubar !== false); render(); }
  else if (a === 'quickkeytoggle') { e.stopPropagation(); S.settings.quickKey = S.settings.quickKey === false; save();
    if (DESK.setQuickKey) DESK.setQuickKey(S.settings.quickKey !== false).then(() => DESK.quickKey()).then(k => { DESK_KEY = k; render(); }); render(); }
}, true);
