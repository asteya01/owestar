/* Time savers: a default split per group, expenses that repeat on their own, and adding shared costs straight
   from a bank statement. */

// ---------- repeating expenses ----------
const EVERY = { week: ['Every week', 7], twoweeks: ['Every 2 weeks', 14], month: ['Every month', 0], year: ['Every year', 0] };
function nextDate(ts, every) {
  const d = new Date(ts);
  if (every === 'month') d.setMonth(d.getMonth() + 1); else if (every === 'year') d.setFullYear(d.getFullYear() + 1); else d.setDate(d.getDate() + EVERY[every][1]);
  return d.getTime();
}
// Adds any repeats that came due while the app was closed (at most a year's worth, so nothing runs away).
function runRepeats() {
  let added = 0;
  S.groups.forEach(g => (g.repeats || []).forEach(r => {
    let guard = 0;
    while (r.next <= Date.now() && guard++ < 60) {
      if (g.expenses.some(x => x.id === 'r' + r.id + '-' + r.next)) { r.next = nextDate(r.next, r.every); continue; }   // another device already added this one
      g.expenses.push({ id: 'r' + r.id + '-' + r.next, desc: r.desc, amount: r.amount, payers: r.payers, type: r.type, values: r.values, unit: r.unit || null, adj: r.adj || null, date: r.next, cat: r.cat, notes: '', repeatOf: r.id, hist: [{ ts: Date.now(), by: 'Owestar', what: `Added automatically (${EVERY[r.every][0].toLowerCase()})` }] });
      r.next = nextDate(r.next, r.every); added++;
    }
  }));
  if (added) { save(); setTimeout(() => say(`Added ${plural(added, 'repeating expense')}`), 1200); if (route.v !== 'welcome') render(); }
}
setInterval(runRepeats, 36e5);
function repeatsModal(g) {
  const list = g.repeats || [];
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Repeating expenses" style="max-width:520px"><div class="mhd">${ms('event_repeat', 20)}<b class="grow">Repeating in ${esc(g.name)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd">${(g.repeats || []).length ? g.repeats.map(r => `<div class="lrow">${tile(r.cat, 34)}<div class="grow"><div class="t">${esc(r.desc)} · <span class="num">${esc(formatMoney(r.amount, g.cur))}</span></div><div class="s">${EVERY[r.every][0]} · next ${esc(sdate(r.next))}</div></div><button class="gbtn sm danger" data-a="repstop" data-id="${r.id}">Stop</button></div>`).join('') : `<div class="muted">Nothing repeats yet. When you add an expense, choose <b>Repeat</b> under Details, like groceries every week or Netflix every month.</div>`}</div></div></div>` };
  render();
}

// ---------- default split per group ----------
function applyDefaultSplit(g) {
  const d = g.defSplit; if (!d) return false;
  form.type = d.type; form.v = { ...(d.v || {}) };
  form.inc = Object.fromEntries(g.members.map(m => [m.id, d.inc ? !!d.inc[m.id] : true]));
  form.usingDef = true;
  return true;
}
const defLabel = (g, d) => { const inc = g.members.filter(m => !d.inc || d.inc[m.id]); return d.type === 'equal' ? `Equally between ${inc.map(m => m.name).join(', ')}` : d.type === 'percent' ? inc.map(m => `${m.name} ${d.v[m.id] || 0}%`).join(' · ') : d.type === 'shares' ? inc.map(m => `${m.name} ${d.v[m.id] || 0} share${+d.v[m.id] === 1 ? '' : 's'}`).join(' · ') : `${(HOW[d.type] || [d.type])[0]}`; };

// ---------- bank statement import ----------
// Works with the CSV export from almost any bank: finds the date, description and amount columns by itself.
function parseStatement(text) {
  const rows = parseCSV(String(text).replace(/^﻿/, '').replace(/;/g, m => m)), sep = rows.length && rows[0].length === 1 && /;/.test(text) ? ';' : ',';
  const R = sep === ';' ? parseCSV(String(text).replace(/^﻿/, '').replace(/,/g, '.').replace(/;/g, ',')) : rows;
  if (R.length < 2) throw new Error('That file has no rows.');
  const head = R[0].map(h => h.trim().toLowerCase()), body = R.slice(1).filter(r => r.length >= 2);
  const isDate = v => /\d/.test(v) && !isNaN(dateOf(v)), isAmt = v => /^[-+(]?\s*[$€£₹¥]?\s*-?[\d.,]+\)?\s*$/.test(String(v).trim()) && /\d/.test(v);
  const score = (i, f) => body.slice(0, 30).filter(r => r[i] != null && f(r[i])).length;
  const cols = head.map((h, i) => i);
  let iDate = cols.find(i => /date|posted|booking|fecha|datum/.test(head[i])); if (iDate == null) iDate = cols.sort((a, b) => score(b, isDate) - score(a, isDate))[0];
  let iAmt = [...cols].find(i => /^amount|amount$|betrag|importe|montant|valor|debit amount|value/.test(head[i]) && score(i, isAmt) > 0);
  const iDebit = cols.find(i => /debit|withdrawal|paid out|money out|outflow/.test(head[i])), iCredit = cols.find(i => /credit|deposit|paid in|money in|inflow/.test(head[i]));
  if (iAmt == null && iDebit == null) iAmt = [...cols].filter(i => i !== iDate).sort((a, b) => score(b, isAmt) - score(a, isAmt))[0];
  let iDesc = cols.find(i => /desc|payee|merchant|narrative|details|memo|name|concepto|verwendungszweck|libell/.test(head[i]) && i !== iDate && i !== iAmt);
  if (iDesc == null) iDesc = cols.filter(i => i !== iDate && i !== iAmt).sort((a, b) => body.reduce((s, r) => s + String(r[b] || '').length, 0) - body.reduce((s, r) => s + String(r[a] || '').length, 0))[0];
  const num = v => { let s = String(v || '').trim(); const neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s); s = s.replace(/[^\d.,]/g, ''); if (/,\d{1,2}$/.test(s) && !/\.\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = Math.round(parseFloat(s) * 100); return isNaN(n) ? 0 : neg ? -n : n; };
  const out = body.map((r, k) => {
    let amt = iAmt != null ? num(r[iAmt]) : -(num(r[iDebit]) || 0) + (iCredit != null ? num(r[iCredit]) : 0);
    return { k, date: dateOf(r[iDate]), desc: String(r[iDesc] || '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Bank payment', amount: amt };
  }).filter(x => x.amount && !isNaN(x.date));
  // spending is whichever sign most rows have (banks disagree on this)
  const neg = out.filter(x => x.amount < 0).length >= out.filter(x => x.amount > 0).length;
  return out.map(x => ({ ...x, spend: neg ? x.amount < 0 : x.amount > 0, amount: Math.abs(x.amount) })).filter(x => x.spend).sort((a, b) => b.date - a.date);
}
function dateOf(v) {
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1], m[2] - 1, +m[3], 12).getTime();
  if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/))) { let y = +m[3]; if (y < 100) y += 2000; const a = +m[1], b = +m[2]; const us = (navigator.language || 'en-US') === 'en-US'; const [mo, d] = a > 12 ? [b, a] : b > 12 ? [a, b] : us ? [a, b] : [b, a]; return new Date(y, mo - 1, d, 12).getTime(); }
  const t = Date.parse(s); return isNaN(t) ? NaN : t;
}
function statementModal(g, rows) {
  modal = { kind: 'html', st: { g: g.id, rows, pick: {} }, html: () => {
    const st = modal.st, G_ = S.groups.find(x => x.id === st.g), n = Object.values(st.pick).filter(Boolean).length;
    return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Add from bank statement" style="max-width:640px"><div class="mhd">${ms('account_balance', 20)}<b class="grow">Pick the shared ones</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
      <div class="mbd"><div class="row" style="gap:8px;margin-bottom:10px"><span class="muted grow">${st.rows.length} payments found. Tick the ones to split. You paid, and they're split ${G_.defSplit ? 'the group’s default way' : 'equally'} in <b>${esc(G_.name)}</b>.</span><button class="gbtn sm" data-a="stgroup">${ms('swap_horiz')} Group</button></div>
        <div class="strows">${st.rows.slice(0, 300).map(r => `<label class="strow ${st.pick[r.k] ? 'on' : ''}"><input type="checkbox" data-st="${r.k}" ${st.pick[r.k] ? 'checked' : ''}><span class="faint num" style="width:62px">${esc(new Date(r.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</span><span class="grow ell">${esc(r.desc)}</span><b class="num">${esc(formatMoney(r.amount, G_.cur))}</b></label>`).join('')}</div></div>
      <div class="mft"><span class="faint grow">${n} selected</span><button class="gbtn pro" data-a="stadd" ${n ? '' : 'disabled'}>${ms('check')} Add ${n || ''} expense${n === 1 ? '' : 's'}</button></div></div></div>`;
  } };
  render();
}
function statementAdd() {
  const st = modal.st, g = S.groups.find(x => x.id === st.g), who = (typeof myName === 'function' && myName()) || 'You';
  const picks = st.rows.filter(r => st.pick[r.k]);
  picks.forEach(r => {
    const d = g.defSplit, inc = g.members.filter(m => !d || !d.inc || d.inc[m.id]).map(m => m.id);
    const type = d && d.type !== 'exact' ? d.type : 'equal', values = type === 'equal' ? Object.fromEntries(inc.map(id => [id, 1])) : Object.fromEntries(inc.map(id => [id, +d.v[id] || 0]));
    g.expenses.push({ id: uid(), desc: r.desc, amount: r.amount, payers: { [me(g)]: r.amount }, type, values, date: r.date, cat: guessCategory(r.desc, S.customCats), notes: 'From bank statement', hist: [{ ts: Date.now(), by: who, what: 'Added from a bank statement' }] });
  });
  modal = null; save(); go({ v: 'group', g: g.id }); say(`Added ${plural(picks.length, 'expense')} from your statement`);
}
function saversClick(a, t) {
  if (extrasClick(a, t)) return true;
  if (a === 'repstop') { const g = G() || S.groups.find(x => (x.repeats || []).some(r => r.id === t.dataset.id)); if (g) { g.repeats = (g.repeats || []).filter(r => r.id !== t.dataset.id); save(); render(); say('Stopped. Past expenses stay.'); } return true; }
  if (a === 'stadd') { statementAdd(); return true; }
  if (a === 'stgroup') { const st = modal.st; sheet = { title: 'Add them to which group?', opts: S.groups.map(x => ({ html: `${badge(x, 26)}<span>${esc(x.name)}</span>`, fn: () => { st.g = x.id; } })) }; render(); return true; }
  if (a === 'stimport') { document.getElementById('stfile')?.click(); return true; }
  if (a === 'defclear') { const g = G(); if (g) { delete g.defSplit; form.usingDef = false; save(); render(); say('Default split removed'); } return true; }
  return false;
}
function saversChange(t) {
  if (extrasChange(t)) return true;
  if (t.dataset && t.dataset.st != null && modal && modal.st) { modal.st.pick[t.dataset.st] = t.checked; render(); return true; }
  if (t.id === 'stfile' && t.files.length) {
    const f = t.files[0], g = (route.g && S.groups.find(x => x.id === route.g)) || S.groups[0]; t.value = '';
    if (!g) { say('Make a group first.'); return true; }
    f.text().then(txt => { try { const rows = parseStatement(txt); if (!rows.length) throw new Error('No payments found in that file.'); statementModal(g, rows); } catch (e) { say(e.message || 'Couldn’t read that file. Export it from your bank as CSV.'); } });
    return true;
  }
  if (t.id === 'f-def') { form.makeDef = t.checked; return true; }
  if (t.id === 'f-repeat') { form.repeat = t.value; return true; }
  return false;
}
