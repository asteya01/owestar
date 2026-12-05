/* Owestar features that answer the most common complaints about other split apps:
   - type an expense like a text (no forms)          quickBar()
   - see exactly why a balance is what it is        explainModal()
   - share a group with people who have no account  shareModal() + makeShareLink()
   - trips: expenses grouped by trip day            tripHeader()
   - any currency, settled in one group currency    CURRENCIES, fxRate() */

// ---------- 1. Type it like a text ----------
let iqText = '';
function quickBar(g) {
  const p = iqText.trim() ? parseQuick(iqText, g) : null, ok = p && p.amount > 0 && p.desc;
  return `<div class="qbar card"><div class="qrow">${ms('bolt', 20)}<input id="iq" placeholder="${g ? `Type it like a text: “Dinner 84 paid by ${esc((g.members[1] || g.members[0]).name)}”` : 'Type it like a text: “Uber 32 paid by Alex”'}" aria-label="Add an expense in plain words" value="${esc(iqText)}" autocomplete="off">
    <button class="gbtn pro sm" data-a="iqadd" ${ok ? '' : 'disabled'}>Add</button><button class="icon" data-a="scan" title="Or snap the receipt" aria-label="Scan a receipt">${ms('photo_camera', 20)}</button></div>
    ${p ? `<div class="qhint">${tile(p.cat, 22)}<span class="ell"><b>${esc(p.desc || '…')}</b> · ${esc(formatMoney(p.amount, p.g.cur))} · ${esc(p.g.name)} · ${esc(name(p.g, p.payer))} paid · split ${p.who.length === p.g.members.length ? 'with everyone' : 'with ' + esc(p.who.map(id => name(p.g, id)).join(', '))}${p.monthly ? ' · monthly' : ''}</span><kbd>↵</kbd></div>`
      : `<div class="qhint faint">No forms. Or press the camera and snap the receipt.${matchMedia("(pointer: coarse)").matches ? "" : ` ${MODK}K works anywhere.`}</div>`}</div>`;
}
function quickBarAdd() {
  const p = parseQuick(iqText, G()); if (!p || !(p.amount > 0) || !p.desc) return;
  const e = { id: uid(), desc: p.desc, amount: p.amount, payers: { [p.payer]: p.amount }, type: 'equal', values: Object.fromEntries(p.who.map(id => [id, 1])), date: Date.now(), cat: p.cat, notes: '' };
  p.g.expenses.push(e);
  if (p.monthly) S.bills.push({ id: uid(), kind: 'sub', g: p.g.id, label: p.desc, amount: p.amount, paidBy: p.payer, due: Math.min(28, new Date().getDate()), period: 'monthly', who: p.who, logged: [mKey(new Date())] });
  iqText = ''; save(); postExpenseToChat(p.g, e);
  say(`Added ${p.desc} to ${p.g.name}`, () => { const i = p.g.expenses.indexOf(e); if (i >= 0) p.g.expenses.splice(i, 1); save(); });
  setTimeout(() => document.getElementById('iq')?.focus());
}

// ---------- 2. Why this number? ----------
function explainRows(g, id) {
  const rows = []; let paid = 0, owes = 0;
  g.expenses.slice().sort((a, b) => a.date - b.date).forEach(e => {
    const p = paidBy(e, id), s = share(e, id); if (!p && !s) return;
    paid += p; owes += s; rows.push({ e, p, s });
  });
  return { rows, paid, owes, net: paid - owes };
}
function explainModal() {
  const g = S.groups.find(x => x.id === modal.g), id = modal.m, nm = name(g, id), you = id === me(g);
  const { rows, paid, owes, net } = explainRows(g, id);
  const exp = rows.filter(r => !r.e.settle), pays = rows.filter(r => r.e.settle);
  const sumP = exp.reduce((a, r) => a + r.p, 0), sumS = exp.reduce((a, r) => a + r.s, 0);
  const pSent = pays.reduce((a, r) => a + r.p, 0), pGot = pays.reduce((a, r) => a + r.s, 0);
  const how = e => { if (e.settle) return 'payment'; if (e.items) return 'by receipt items'; return ({ equal: `split equally ${Object.keys(e.values).length} ways`, exact: 'exact amounts', percent: 'by percent', shares: e.unit ? 'by ' + e.unit : 'by shares' })[e.type] || ''; };
  const line = (l, v, cls = '', bold) => `<div class="sumrow ${bold ? 'tot' : ''}"><span>${l}</span><b class="num ${cls}">${v}</b></div>`;
  return `<div class="modal" data-a="closemodal"><div class="mpanel" style="width:min(720px,calc(100% - 32px))" role="dialog" aria-label="How ${esc(nm)}'s balance is worked out">
    <div class="mhd">${av(nm, 1)}<b class="grow" style="font-size:15px">Why ${you ? 'your' : esc(nm) + "'s"} balance is ${net > 0 ? '+' : net < 0 ? '−' : ''}${esc(formatMoney(Math.abs(net), g.cur))}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd" style="max-height:62vh;overflow:auto;padding:0">
      <div class="explain-sum">${line(`${you ? 'You' : esc(nm)} paid for the group`, esc(formatMoney(sumP, g.cur)))}${line(`${you ? 'Your' : esc(nm) + "'s"} fair share of everything`, '− ' + esc(formatMoney(sumS, g.cur)))}${pSent ? line('Payments sent', '+ ' + esc(formatMoney(pSent, g.cur))) : ''}${pGot ? line('Payments received', '− ' + esc(formatMoney(pGot, g.cur))) : ''}${line(net > 0 ? 'Gets back' : net < 0 ? 'Owes' : 'Settled', esc(formatMoney(Math.abs(net), g.cur)), net > 0 ? 'pos' : net < 0 ? 'neg' : '', true)}</div>
      <table class="xt"><thead><tr><th>Date</th><th>What</th><th>How it was split</th><th class="n">Paid</th><th class="n">Share</th><th class="n">Effect</th></tr></thead><tbody>
      ${rows.map(({ e, p, s }) => `<tr><td>${sdate(e.date)}</td><td class="ell">${e.settle ? (p ? 'Paid ' + esc(name(g, Object.keys(e.values)[0])) : 'From ' + esc(name(g, mainPayer(e)))) : esc(e.desc)}${e.origCur ? ` <span class="faint">${esc(fmtCur(e.origAmount, e.origCur))}</span>` : ''}</td><td class="faint">${how(e)}</td><td class="n">${p ? esc(formatMoney(p, g.cur)) : '—'}</td><td class="n">${s ? esc(formatMoney(s, g.cur)) : '—'}</td><td class="n ${p - s > 0 ? 'pos' : p - s < 0 ? 'neg' : ''}">${p - s > 0 ? '+' : p - s < 0 ? '−' : ''}${esc(formatMoney(Math.abs(p - s), g.cur))}</td></tr>`).join('') || `<tr><td colspan="6" class="faint" style="text-align:center;padding:20px">No expenses involve ${esc(nm)} yet.</td></tr>`}
      </tbody></table></div>
    <div class="mft"><span class="faint grow">Every split is rounded to the cent, and the cents always add up to the total.</span><button class="gbtn" data-a="sharegroup">${ms('link')} Share with the group</button></div></div></div>`;
}

// ---------- 3. Share with people who have no account ----------
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function packGroup(g) {
  const data = { v: 1, n: g.name, c: g.cur, t: Date.now(), m: g.members.map((m, i) => [m.id, i === 0 ? (S.me.name && S.me.name !== 'You' ? S.me.name : 'Organizer') : m.name]),
    e: g.expenses.map(e => [e.desc, e.amount, payersOf(e), e.type, e.values, Math.round(e.date / 6e4), catOf(e.cat).label, e.settle ? 1 : 0, e.method || '', e.origCur ? [e.origCur, e.origAmount] : 0]),
    d: g.trip && g.trip.start ? g.trip.start : '' };
  const raw = new TextEncoder().encode(JSON.stringify(data));
  if (window.CompressionStream) {
    const cs = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return 'z' + b64u(new Uint8Array(await new Response(cs).arrayBuffer()));
  }
  let s = ''; for (let i = 0; i < raw.length; i += 8192) s += String.fromCharCode(...raw.subarray(i, i + 8192));
  return 'j' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function makeShareLink(g) { return (S.settings.shareBase || (OWESTAR_SITE + '/view')).replace(/[#?].*$/, '') + '#' + await packGroup(g); }
async function openShare(g) {
  modal = { kind: 'share', g: g.id, link: '' }; render();
  modal.link = await makeShareLink(g); if (modal && modal.kind === 'share') render();
}
function shareModal() {
  const g = S.groups.find(x => x.id === modal.g), link = modal.link;
  let qr = '';
  if (link && window.qrcode && link.length < 2300) { try { const q = qrcode(0, 'L'); q.addData(link); q.make(); qr = q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }); } catch (e) { /* link too long for a QR code */ } }
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Share ${esc(g.name)}"><div class="mhd">${badge(g, 26)}<b class="grow" style="font-size:15px">Share ${esc(g.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="row" style="align-items:flex-start;gap:18px">${qr ? `<div style="width:150px;flex:none;background:#fff;border-radius:14px;padding:8px;border:1px solid var(--line)">${qr}</div>` : ''}
      <div class="grow"><div style="font-weight:650;margin-bottom:4px">No app, no account, no invite.</div><div class="muted" style="margin-bottom:12px">Anyone with this link sees the group's expenses, who owes whom, and exactly how every balance was worked out, in any web browser.</div>
      <label class="flabel" for="sh-name">Your name, as friends will see it</label><input class="field" id="sh-name" placeholder="e.g. Jamie" value="${esc(S.me.name && S.me.name !== 'You' ? S.me.name : '')}" style="margin-bottom:10px">
      <input class="field" readonly value="${esc(link || 'Making the link…')}" aria-label="Share link" style="font-size:12.5px;margin:0" onfocus="this.select()"></div></div>
      <div class="faint" style="margin-top:12px">The link holds a snapshot of the group. Share it again after big changes. Nothing is uploaded: the data is inside the link itself.</div></div>
    <div class="mft"><button class="gbtn" data-a="copysummary">${ms('notes')} Copy text summary</button><button class="gbtn pro" data-a="copyshare" ${link ? '' : 'disabled'}>${ms('content_copy')} Copy link</button></div></div></div>`;
}

// ---------- 4. Trips: expenses live on the trip's days ----------
function tripHeader(g, t) {
  if (!g.trip || !g.trip.start) return null;
  const st = new Date(g.trip.start + 'T00:00'), d = new Date(t); d.setHours(0, 0, 0, 0);
  const n = Math.round((d - st) / day) + 1, end = g.trip.end ? Math.round((new Date(g.trip.end + 'T00:00') - st) / day) + 1 : null;
  const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  if (n < 1) return 'Before the trip';
  if (end && n > end) return 'After the trip';
  return `Day ${n} · ${label}`;
}
function tripLabel(g) {
  if (!g.trip || !g.trip.start) return '';
  const st = new Date(g.trip.start + 'T00:00'), f = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (!g.trip.end) return 'Trip from ' + f(st);
  const en = new Date(g.trip.end + 'T00:00'); return `${f(st)} – ${f(en)} · ${Math.round((en - st) / day) + 1} days`;
}

// ---------- 5. Any currency, settled in one ----------
const CURRENCIES = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$', NZD: 'NZ$', JPY: '¥', CNY: 'CN¥', INR: '₹', MXN: 'MX$', BRL: 'R$', CHF: 'CHF ', SEK: 'kr ', NOK: 'kr ', DKK: 'kr ', PLN: 'zł ', CZK: 'Kč ', HUF: 'Ft ', TRY: '₺', THB: '฿', SGD: 'S$', HKD: 'HK$', KRW: '₩', PHP: '₱', IDR: 'Rp ', VND: '₫', ZAR: 'R ', AED: 'AED ', ILS: '₪', ISK: 'kr ' };
const SYMBOL_TO_CODE = { '$': 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₹': 'INR', '₩': 'KRW', '₺': 'TRY', '฿': 'THB', '₱': 'PHP', '₪': 'ILS', '₫': 'VND' };
const groupCode = g => g.code || SYMBOL_TO_CODE[g.cur.trim()] || 'USD';
const fmtCur = (cents, code) => formatMoney(cents, CURRENCIES[code] || code + ' ');
async function fxRate(from, to) {
  if (DESK && DESK.fx) return DESK.fx(from, to);
  const r = await fetch(`https://api.frankfurter.app/latest?from=${from}&to=${to}`); const j = await r.json(); return j.rates[to];
}

// ---------- 6. Bring your groups from Splitwise ----------
// Splitwise's CSV export: Date, Description, Category, Cost, Currency, then one column per person with
// that person's net effect for the row (positive = they paid more than their share). The last row is
// "Total balance". We rebuild each row so every person's balance matches Splitwise to the cent.
function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
function importSplitwise(text, groupName) {
  const rows = parseCSV(text.replace(/^﻿/, ''));
  const head = rows[0] ? rows[0].map(h => h.trim()) : [];
  const idx = n => head.findIndex(h => h.toLowerCase() === n);
  const iD = idx('date'), iDesc = idx('description'), iCat = idx('category'), iCost = idx('cost'), iCur = idx('currency');
  if (iD < 0 || iDesc < 0 || iCost < 0) throw new Error('This does not look like a Splitwise export (needs Date, Description and Cost columns).');
  const first = Math.max(iD, iDesc, iCat, iCost, iCur) + 1, people = head.slice(first).filter(Boolean);
  if (!people.length) throw new Error('No people found in the file.');
  const ids = people.map(() => 'p_' + uid());
  const cur = rows.slice(1).map(r => r[iCur]).find(Boolean) || 'USD';
  const g = { id: uid(), name: groupName || 'Imported from Splitwise', code: CURRENCIES[cur] ? cur : 'USD', cur: CURRENCIES[cur] || '$', icon: 1, color: 1, members: people.map((n, i) => ({ id: ids[i], name: n.trim() })), expenses: [] };
  let n = 0, skipped = 0;
  for (const r of rows.slice(1)) {
    if (/total balance/i.test(r[iDesc] || '') || !r[iD]) continue;
    const nets = people.map((p, i) => Math.round((parseFloat(String(r[first + i] || '0').replace(/[^0-9.-]/g, '')) || 0) * 100));
    const pos = nets.reduce((a, v) => a + (v > 0 ? v : 0), 0), neg = -nets.reduce((a, v) => a + (v < 0 ? v : 0), 0);
    if (!pos || pos !== neg) { skipped++; continue; }
    const payers = {}, values = {}; nets.forEach((v, i) => { if (v > 0) payers[ids[i]] = v; if (v < 0) values[ids[i]] = -v; });
    const cost = Math.round((parseFloat(String(r[iCost]).replace(/[^0-9.-]/g, '')) || 0) * 100);
    const isPay = /payment/i.test(r[iCat] || '') || /^payment$/i.test((r[iDesc] || '').trim());
    const d = new Date(r[iD]); const date = isNaN(d) ? Date.now() : d.getTime() + 12 * 36e5;
    g.expenses.push({ id: uid(), desc: isPay ? 'Payment' : (r[iDesc] || 'Expense').trim(), amount: pos, payers, type: 'exact', values, date, cat: isPay ? 'general' : guessCategory((r[iDesc] || '') + ' ' + (r[iCat] || '')), settle: isPay || undefined, method: isPay ? 'other' : undefined, notes: cost && cost !== pos && !isPay ? `Imported from Splitwise · full bill ${fmtCur(cost, g.code)}` : 'Imported from Splitwise' });
    n++;
  }
  return { g, n, skipped };
}
function claimMe(g, id) { const i = g.members.findIndex(m => m.id === id); const [m] = g.members.splice(i, 1); m.name = 'You'; g.members.unshift(m); }
