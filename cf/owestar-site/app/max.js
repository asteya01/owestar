/* Owestar Max extras: Max Family, monthly budgets, the subscription check-up, paying in parts and the yearly statement.
   (Year in review, Max themes and a year of Recently deleted live in pro.js and undo.js.) */

const MX = { fam: null, famBusy: false, famErr: '' };
const curMain = () => (S.groups[0] && S.groups[0].cur) || '$';
const M$ = (c, cur) => formatMoney(c, cur || curMain());
const thisMonth = () => { const n = new Date(); return [n.getFullYear(), n.getMonth()]; };

// ---------- Max Family: share Max with up to 5 people ----------
async function familyLoad(force) {
  if (!isMax() || S.pro.family || !S.pro.id || (MX.fam && !force)) return;
  try { MX.fam = await proApi('family/list', { id: S.pro.id }); } catch (e) { MX.fam = { max: 5, members: [], offline: true }; }
  if (route.v === 'pro') render();
}
function familyCard() {
  const preview = typeof PRO_PREVIEW !== 'undefined' && PRO_PREVIEW && S.settings.proPreview !== false;
  if (S.pro.family && !preview) return `<div class="card fam"><div class="row" style="gap:12px">${ms('family_restroom', 24)}<div class="grow"><b>You’re in a Max Family</b><div class="muted">Someone shares their Max with you. Everything in Max is yours while their plan is active.</div></div></div>
    <button class="lnk" data-a="famleave" style="margin-top:10px">Leave the family</button></div>`;
  if (!isMax()) return '';
  const f = preview ? { max: 5, members: [{ code: 'FAM-DEMO-PRVW-0001', joined: true, name: 'Priya', at: Date.now() - 864e5 * 9 }, { code: 'FAM-DEMO-PRVW-0002', joined: false, name: '', at: Date.now() - 864e5 }] } : MX.fam;
  if (!f) { familyLoad(); return `<div class="card fam"><div class="shimmer">Loading your family…</div></div>`; }
  const left = f.max - f.members.length;
  return `<div class="card fam"><div class="row" style="gap:12px;align-items:flex-start">${ms('family_restroom', 24)}<div class="grow"><b>Max Family</b><div class="muted">Share everything in Max with up to ${f.max} people. They don’t pay anything.${preview ? ' (Preview: made-up family.)' : ''}</div></div><span class="pill">${f.members.length}/${f.max}</span></div>
    <div class="famlist">${f.members.map(m => `<div class="famrow">${av(m.joined ? (m.name || 'Joined') : '?', 1)}<div class="grow"><b>${m.joined ? esc(m.name || 'Family member') : 'Invite waiting'}</b><div class="faint num">${m.joined ? 'Joined ' + new Date(m.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : esc(m.code)}</div></div>
      ${m.joined ? '' : `<button class="gbtn sm" data-a="famshare" data-c="${esc(m.code)}">${ms('ios_share', 16)} Send</button>`}<button class="iconbtn" data-a="famremove" data-c="${esc(m.code)}" aria-label="Remove">${ms('close', 18)}</button></div>`).join('')}</div>
    ${MX.famErr ? `<div class="err">${esc(MX.famErr)}</div>` : ''}
    ${left > 0 ? `<button class="gbtn pro max" data-a="faminvite" ${MX.famBusy ? 'disabled' : ''} style="margin-top:10px">${ms('person_add', 18)} Invite someone</button>` : '<div class="faint" style="margin-top:8px">Your family is full. Remove someone to invite another person.</div>'}</div>`;
}
async function familyJoin(code) {
  PRO.busy = true; PRO.err = ''; render();
  try {
    if (!S.pro.id) { S.pro.id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); save(); }
    const j = await proApi('family/join', { id: S.pro.id, code, name: S.me.name !== 'You' ? S.me.name : '' });
    Object.assign(S.pro, { pro: true, plan: 'max', family: true, status: j.status, until: j.until, checked: Date.now() }); save();
    if (typeof welcomePro === 'function') welcomePro();
  } catch (e) { PRO.err = { unknown_code: 'We couldn’t find that family invite. Check the code.', code_used: 'That invite was already used by someone else. Ask for a new one.', owner_not_max: 'That family’s Max isn’t active right now.', own_code: 'That’s your own invite. Send it to someone else.', no_server: 'Connect to the Owestar server first.' }[e.message] || 'Couldn’t join right now. Try again.'; }
  finally { PRO.busy = false; render(); }
}

// ---------- Monthly budgets ----------
function spentByCat(y, m) {
  const cur = curMain(), out = { all: 0 };
  S.groups.forEach(g => { if (g.cur !== cur) return; g.expenses.forEach(e => { if (e.settle) return; const d = new Date(e.date); if (d.getFullYear() !== y || d.getMonth() !== m) return;
    const sh = share(e, me(g)); out.all += sh; out[e.cat || 'general'] = (out[e.cat || 'general'] || 0) + sh; }); });
  return out;
}
function budgetsCard() {
  const B = S.budgets || {}, keys = Object.keys(B), [y, m] = thisMonth(), sp = spentByCat(y, m);
  const dayOf = new Date().getDate(), days = new Date(y, m + 1, 0).getDate();
  const bar = k => { const lim = B[k], used = sp[k] || 0, pct = lim ? used / lim : 0, cls = pct >= 1 ? 'over' : pct >= .8 ? 'warn' : '', pace = dayOf / days;
    return `<button class="bgrow" data-a="budgetedit" data-k="${esc(k)}">${k === 'all' ? `<span class="bgic">${ms('savings', 18)}</span>` : tile(k, 30)}<div class="grow"><div class="row"><b class="grow">${k === 'all' ? 'Everything' : esc(catOf(k).label)}</b><span class="num ${cls}">${esc(M$(used))} <span class="faint">of ${esc(M$(lim))}</span></span></div>
      <div class="bgbar ${cls}"><i style="width:${Math.min(100, pct * 100).toFixed(1)}%"></i><em style="left:${(pace * 100).toFixed(1)}%" title="Where you’d be at an even pace"></em></div>
      ${typeof meterHTML === 'function' ? `<div class="mtr-cap tight"><span style="left:${Math.max(14, Math.min(86, pace * 100)).toFixed(1)}%">Now: day ${dayOf} of ${days}</span></div>` : ''}
      <div class="faint" style="font-size:12px">${pct >= 1 ? `${esc(M$(used - lim))} over` : `${esc(M$(lim - used))} left · ${esc(M$(Math.max(0, lim - used) / Math.max(1, days - dayOf + 1)))} a day for the rest of ${MONTHS[m]}`}</div></div></button>`; };
  return `<div class="card budgets"><div class="row" style="margin-bottom:6px"><b class="grow">${ms('savings', 18)} Monthly budgets</b>${isMax() ? '' : '<span class="gold max">Max</span>'}<button class="lnk" data-a="budgetedit" data-k="">${ms('add', 16)} Add</button></div>
    ${keys.length ? keys.map(bar).join('') : `<div class="muted" style="padding:6px 0 4px">Set a monthly limit for everything, or just food and going out. Owestar tells you at 80% and when you go over.</div>`}</div>`;
}
function budgetEditor(k) {
  if (!needMax('budgets')) return;
  const B = S.budgets || {}, cats = ['all', ...new Set([...QUICK_CATS, ...Object.keys(CATS)])].filter(c => c !== 'general');
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Monthly budget" style="max-width:420px"><div class="mhd"><b>Monthly budget</b></div>
    <div class="mbd"><label class="flabel" for="bg-cat">For</label><select class="field" id="bg-cat">${cats.map(c => `<option value="${c}" ${c === (k || 'all') ? 'selected' : ''}>${c === 'all' ? 'Everything I spend' : esc(catOf(c).label)}</option>`).join('')}</select>
      <label class="flabel" for="bg-amt">Limit each month (${esc(curMain())})</label><input class="field num" id="bg-amt" inputmode="decimal" placeholder="e.g. 400" value="${k && B[k] ? (B[k] / 100).toFixed(2).replace(/\.00$/, '') : ''}">
      <div class="faint">Counts your share of every expense this month, across all your groups.</div></div>
    <div class="mft">${k && B[k] ? `<button class="gbtn" data-a="budgetdel" data-k="${esc(k)}">Remove</button>` : ''}<span class="grow"></span><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro" data-a="budgetsave">Save</button></div></div></div>` };
  render(); setTimeout(() => document.getElementById('bg-amt')?.focus(), 40);
}
function budgetWatch() {                                             // 80% and over: once each per month
  if (S.demoMode || !isMax() || !S.budgets) return;
  const [y, m] = thisMonth(), sp = spentByCat(y, m);
  Object.entries(S.budgets).forEach(([k, lim]) => { const pct = (sp[k] || 0) / lim, lvl = pct >= 1 ? 100 : pct >= .8 ? 80 : 0; if (!lvl) return;
    const key = `budget:${k}:${y}-${m}:${lvl}`; S.fired = S.fired || {}; if (S.fired[key]) return; S.fired[key] = Date.now(); save();
    const what = k === 'all' ? 'your monthly budget' : `your ${catOf(k).label.toLowerCase()} budget`;
    const t = lvl === 100 ? `You’re over ${what}` : `80% of ${what} is gone`, b = lvl === 100 ? `${M$(sp[k] - lim)} over for ${MONTHS[m]}.` : `${M$(lim - sp[k])} left for the rest of ${MONTHS[m]}.`;
    say(`${t}. ${b}`, null, { icon: 'savings', noUndo: true, ms: 5000 });
    if (typeof notify === 'function' && S.settings.notify && S.settings.notify.on) try { notify(t, b, { v: 'total' }, 'budget-' + k); } catch (e) {} });
}

// ---------- Subscription check-up ----------
function subsCheckup() {
  if (!needMax('subs')) return;
  const bills = (S.bills || []).filter(b => S.groups.some(g => g.id === b.g)), now = new Date();
  const perYear = b => b.amount * (b.period === 'yearly' ? 1 : b.period === 'weekly' ? 52 : 12);
  const mineOf = b => { const g = S.groups.find(x => x.id === b.g), who = b.who && b.who.length ? b.who : g.members.map(x => x.id); return [g, who, splitAmount(b.amount, 'equal', Object.fromEntries(who.map(id => [id, 1])))[me(g)] || 0]; };
  const nextDue = b => { const d = new Date(now.getFullYear(), now.getMonth(), b.due || 1); if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setMonth(d.getMonth() + 1); return d; };
  let total = 0, mine = 0; const rows = bills.map(b => { const [g, who, sh] = mineOf(b), yr = perYear(b), mineYr = sh * (yr / b.amount); total += yr; mine += mineYr; return { b, g, who, yr, mineYr, due: nextDue(b), alone: who.length === 1 && who[0] === me(g) }; }).sort((a, b) => b.mineYr - a.mineYr);
  const soon = rows.filter(r => (r.due - now) / 864e5 <= 30).sort((a, b) => a.due - b.due), alone = rows.filter(r => r.alone && r.b.kind === 'sub');
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel subcheck" role="dialog" aria-label="Subscription check-up" style="max-width:520px">
    <div class="mhd"><b>${ms('event_repeat', 20)} Subscription check-up</b><span class="grow"></span><button class="iconbtn" data-a="closemodal" aria-label="Close">${ms('close', 18)}</button></div>
    <div class="mbd">${rows.length ? `<div class="stats" style="margin-bottom:16px"><div class="stat"><div class="k">All of them, a year</div><div class="stat-v num">${esc(M$(total))}</div></div><div class="stat"><div class="k">Your share, a year</div><div class="stat-v num">${esc(M$(mine))}</div></div><div class="stat"><div class="k">Renewing in 30 days</div><div class="stat-v num">${soon.length}</div></div></div>
      ${alone.length ? `<div class="card tip">${ms('lightbulb', 20)}<div class="grow"><b>You pay ${alone.length === 1 ? 'this one' : 'these'} alone</b><div class="muted">${alone.map(r => esc(r.b.label)).join(', ')}. Split ${alone.length === 1 ? 'it' : 'them'} with the people who use ${alone.length === 1 ? 'it' : 'them'} and save up to ${esc(M$(alone.reduce((a, r) => a + r.yr, 0) / 2))} a year.</div></div></div>` : ''}
      <div class="sec">What each one really costs you</div>
      ${rows.map(r => `<div class="lrow">${tile(r.b.kind === 'sub' ? 'streaming' : (r.b.label && /rent/i.test(r.b.label) ? 'rent' : 'utilities'), 34)}<div class="grow"><div class="t ell">${esc(r.b.label)}</div><div class="s">${esc(r.g.name)} · ${esc(M$(r.b.amount, r.g.cur))} ${r.b.period || 'monthly'} · next ${r.due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div></div><div style="text-align:right"><b class="num">${esc(M$(r.mineYr, r.g.cur))}</b><div class="faint" style="font-size:12px">your year</div></div></div>`).join('')}
      ${soon.length ? `<div class="sec">Coming up</div><div class="muted">${soon.map(r => `${esc(r.b.label)} on ${r.due.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}`).join(' · ')}</div>` : ''}`
      : `<div class="muted">Add rent, bills or subscriptions under Rent &amp; subs, and the check-up shows what each one really costs you in a year.</div>`}</div></div></div>` };
  render();
}

// ---------- Pay in parts ----------
function payPlan(fid) {
  if (!needMax('plan')) return;
  const f = S.friends.find(x => x.id === fid); if (!f) return;
  const b = friendBal(f), cur = Object.keys(b.tot).find(c => b.tot[c]) || curMain(), amt = Math.abs(b.tot[cur] || 0), owe = b.net < 0;
  if (!amt) return say('You’re square with ' + f.name + '.');
  MX.plan = { fid, n: 3, every: 'week' };
  const html = () => { const P = MX.plan, part = Math.ceil(amt / P.n), when = i => { const d = new Date(); d.setHours(9, 0, 0, 0); if (P.every === 'week') d.setDate(d.getDate() + 7 * i); else d.setMonth(d.getMonth() + i); return d; };
    return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Pay in parts" style="max-width:440px"><div class="mhd"><b>${ms('calendar_month', 20)} ${owe ? `Pay ${esc(f.name)} in parts` : `Let ${esc(f.name)} pay in parts`}</b></div>
    <div class="mbd"><div class="muted" style="margin-bottom:12px">${owe ? 'You owe' : `${esc(f.name)} owes you`} <b class="num">${esc(formatMoney(amt, cur))}</b>. Split it into smaller payments and Owestar reminds ${owe ? 'you' : 'you to nudge them'} before each one.</div>
      <div class="seg inline" role="group" aria-label="Parts">${[2, 3, 4, 6].map(n => `<button data-a="planset" data-n="${n}" aria-pressed="${P.n === n}">${n} parts</button>`).join('')}</div>
      <div class="seg inline" role="group" aria-label="How often" style="margin-top:8px"><button data-a="planset" data-e="week" aria-pressed="${P.every === 'week'}">Weekly</button><button data-a="planset" data-e="month" aria-pressed="${P.every === 'month'}">Monthly</button></div>
      <ol class="planlist">${Array.from({ length: P.n }, (_, i) => `<li><span class="num">${esc(formatMoney(i === P.n - 1 ? amt - part * (P.n - 1) : part, cur))}</span><span class="faint">${i ? when(i).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Today'}</span></li>`).join('')}</ol></div>
    <div class="mft"><span class="grow"></span><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro max" data-a="plansave">Set up ${P.n} reminders</button></div></div></div>`; };
  MX.planInfo = { f, amt, cur, owe }; modal = { kind: 'html', html }; render();
}
function payPlanSave() {
  const P = MX.plan, { f, amt, cur, owe } = MX.planInfo, part = Math.ceil(amt / P.n);
  S.reminders = S.reminders || [];
  for (let i = 0; i < P.n; i++) { const d = new Date(); d.setHours(9, 0, 0, 0); if (P.every === 'week') d.setDate(d.getDate() + 7 * i); else d.setMonth(d.getMonth() + i); if (!i) d.setTime(Date.now() + 6e4);
    const a = formatMoney(i === P.n - 1 ? amt - part * (P.n - 1) : part, cur);
    S.reminders.push({ id: uid(), at: d.getTime(), text: owe ? `Part ${i + 1} of ${P.n}: pay ${f.name} ${a}` : `Part ${i + 1} of ${P.n}: ${f.name} pays you ${a}`, route: { v: 'friend', f: f.id }, plan: f.id }); }
  save(); modal = null; render(); say(`${P.n} payment reminders set, ${P.every === 'week' ? 'one a week' : 'one a month'}.`, null, { icon: 'calendar_month' });
}

// ---------- Yearly statement ----------
function statementRows(y) {
  const out = []; S.groups.forEach(g => g.expenses.forEach(e => { if (e.settle || new Date(e.date).getFullYear() !== y) return; out.push({ g, e, paid: payersOf(e)[me(g)] || 0, mine: share(e, me(g)) }); }));
  return out.sort((a, b) => a.e.date - b.e.date);
}
function statementCSV() {
  if (!needMax('statement')) return;
  const y = new Date().getFullYear(), q = s => `"${String(s).replace(/"/g, '""')}"`, c = n => (n / 100).toFixed(2);
  const lines = [['Date', 'Group', 'Description', 'Category', 'Currency', 'Total', 'You paid', 'Your share'].join(',')]
    .concat(statementRows(y).map(r => [new Date(r.e.date).toISOString().slice(0, 10), q(r.g.name), q(r.e.desc), q(catOf(r.e.cat).label), q(r.g.cur), c(r.e.amount), c(r.paid), c(r.mine)].join(',')));
  download(`Owestar statement ${y}.csv`, lines.join('\n'), 'text/csv'); say('Saved your ' + y + ' statement spreadsheet');
}
async function statementPDF() {
  if (!needMax('statement')) return;
  const y = new Date().getFullYear(), rows = statementRows(y), cur = curMain(), M = n => esc(formatMoney(n, cur));
  const mine = rows.filter(r => r.g.cur === cur), byCat = {}, byGroup = {}, byMonth = Array(12).fill(0);
  mine.forEach(r => { byCat[r.e.cat || 'general'] = (byCat[r.e.cat || 'general'] || 0) + r.mine; byGroup[r.g.name] = (byGroup[r.g.name] || 0) + r.mine; byMonth[new Date(r.e.date).getMonth()] += r.mine; });
  const tot = mine.reduce((a, r) => a + r.mine, 0), paid = mine.reduce((a, r) => a + r.paid, 0);
  const tbl = (o, lab) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(lab ? lab(k) : k)}</td><td class="n">${M(v)}</td><td class="n">${tot ? (v / tot * 100).toFixed(0) : 0}%</td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Owestar statement ${y}</title><style>@page{margin:18mm}body{font:12px/1.5 "DM Sans",system-ui,sans-serif;color:#141317;margin:0}h1{font-size:26px;letter-spacing:-.02em;margin:0}h2{font-size:14px;margin:24px 0 8px}.s{color:#5c5966}.k{display:flex;gap:28px;margin:18px 0}.k b{display:block;font-size:20px}table{width:100%;border-collapse:collapse}td,th{padding:5px 6px;border-bottom:1px solid #eee;text-align:left}th{font-size:11px;color:#5c5966;font-weight:600}.n{text-align:right;font-variant-numeric:tabular-nums}.star{color:#5E43C8}</style></head><body>
    <div class="s"><span class="star" style="display:inline-flex;vertical-align:middle;margin-right:6px">${owMark(18)}</span> owestar · statement</div><h1>${y} statement${S.me.name && S.me.name !== 'You' ? ' for ' + esc(S.me.name) : ''}</h1><div class="s">Your share of every expense in ${S.groups.length} group${S.groups.length === 1 ? '' : 's'}, made ${new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}. Amounts in ${esc(cur)}${rows.length !== mine.length ? '; other currencies are listed below but not totalled' : ''}.</div>
    <div class="k"><div><span class="s">Your share</span><b>${M(tot)}</b></div><div><span class="s">You paid</span><b>${M(paid)}</b></div><div><span class="s">Expenses</span><b>${rows.length}</b></div></div>
    <h2>By category</h2><table>${tbl(byCat, k => catOf(k).label)}</table><h2>By group</h2><table>${tbl(byGroup)}</table>
    <h2>By month</h2><table>${byMonth.map((v, i) => v ? `<tr><td>${MONTHS[i]}</td><td class="n">${M(v)}</td></tr>` : '').join('')}</table>
    <h2>Every expense</h2><table><tr><th>Date</th><th>Group</th><th>Description</th><th>Category</th><th class="n">Total</th><th class="n">You paid</th><th class="n">Your share</th></tr>${rows.map(r => `<tr><td>${new Date(r.e.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</td><td>${esc(r.g.name)}</td><td>${esc(r.e.desc)}</td><td>${esc(catOf(r.e.cat).label)}</td><td class="n">${esc(formatMoney(r.e.amount, r.g.cur))}</td><td class="n">${esc(formatMoney(r.paid, r.g.cur))}</td><td class="n">${esc(formatMoney(r.mine, r.g.cur))}</td></tr>`).join('')}</table></body></html>`;
  if (DESK && DESK.savePdf) { say('Making your PDF…'); try { if (await DESK.savePdf(html, `Owestar statement ${y}`)) say('Statement saved'); } catch (e) { say('Couldn’t make the PDF. Try again.'); } return; }
  const w = window.open('', '_blank'); if (!w) { download(`Owestar statement ${y}.html`, html, 'text/html'); return say('Saved the statement. Open it and print to PDF.'); }
  w.document.open(); w.document.write(html); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
}

// ---------- Where they show up ----------
{ const _ts = totalScreen; totalScreen = function () {
    const out = _ts.apply(this, arguments);
    const extra = `${budgetsCard()}<div class="card maxrow"><div class="row" style="gap:12px"><span class="rcic">${ms('receipt_long', 20)}</span><div class="grow"><div class="ft">Your ${new Date().getFullYear()} statement</div><div class="muted">Every expense this year, for taxes and records</div></div>${isMax() ? '' : '<span class="gold max">Max</span>'}</div><div class="stmtbtns"><button class="gbtn sm" data-a="stmtpdf">${ms('picture_as_pdf', 16)} PDF</button><button class="gbtn sm" data-a="stmtcsv">${ms('table_view', 16)} Spreadsheet</button></div></div>`;
    return out.replace('<div class="stats"', extra + '<div class="stats"');
  }; }
{ const _rs = rentScreen; rentScreen = function () {
    const out = _rs.apply(this, arguments);
    const btn = `<button class="card maxrow" data-a="subcheck" style="width:100%;text-align:left;cursor:pointer;margin-bottom:16px"><div class="row" style="gap:12px"><span class="rcic">${ms('event_repeat', 20)}</span><div class="grow"><div class="ft">Subscription check-up</div><div class="muted">What each one really costs you in a year, and what to split</div></div>${isMax() ? ms('arrow_forward', 18) : '<span class="gold max">Max</span>'}</div></button>`;
    const i = out.indexOf('<div class="stats"'); return i < 0 ? out : out.slice(0, i) + btn + out.slice(i);
  }; }
{ const _ps = proScreen; proScreen = function () {
    const out = _ps.apply(this, arguments), fc = familyCard(); if (!fc) return out;
    const at = ['<div class="card profeat">', '<div class="row" style="justify-content:space-between'].map(s => out.indexOf(s)).filter(i => i >= 0).sort((a, b) => a - b)[0];
    return at == null ? out : out.slice(0, at) + fc + out.slice(at);
  }; }

document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  const stop = () => { e.stopPropagation(); e.preventDefault(); };
  if (a === 'budgetedit') { stop(); budgetEditor(t.dataset.k || ''); }
  else if (a === 'budgetsave') { stop(); const k = document.getElementById('bg-cat').value, raw = document.getElementById('bg-amt').value, c = typeof calcCents === 'function' ? calcCents(raw) : null, v = c != null ? c : Math.round(parseFloat(String(raw).replace(/[^0-9.]/g, '')) * 100);
    if (!v || v <= 0) return say('Type a monthly limit, like 400.'); S.budgets = { ...(S.budgets || {}), [k]: v }; save(); modal = null; render(); budgetWatch(); }
  else if (a === 'budgetdel') { stop(); const k = t.dataset.k, was = S.budgets[k]; delete S.budgets[k]; save(); modal = null; render(); say('Budget removed', () => { S.budgets[k] = was; save(); render(); }); }
  else if (a === 'subcheck') { stop(); subsCheckup(); }
  else if (a === 'stmtcsv') { stop(); statementCSV(); }
  else if (a === 'stmtpdf') { stop(); statementPDF(); }
  else if (a === 'payplan') { stop(); payPlan(t.dataset.id); }
  else if (a === 'planset') { stop(); if (t.dataset.n) MX.plan.n = +t.dataset.n; if (t.dataset.e) MX.plan.every = t.dataset.e; render(); }
  else if (a === 'plansave') { stop(); payPlanSave(); }
  else if (a === 'faminvite') { stop(); if (!needMax('family')) return; if (PRO_PREVIEW && S.settings.proPreview !== false) return say('Preview: in the real app this makes a one-time invite code to send.');
    MX.famBusy = true; MX.famErr = ''; render();
    proApi('family/invite', { id: S.pro.id }).then(j => { MX.fam = j; const c = j.members[j.members.length - 1]; familyShare(c.code); }).catch(e => { MX.famErr = e.message === 'family_full' ? 'Your family is full.' : 'Couldn’t make an invite. Check your connection.'; }).finally(() => { MX.famBusy = false; render(); }); }
  else if (a === 'famshare') { stop(); familyShare(t.dataset.c); }
  else if (a === 'famremove') { stop(); if (PRO_PREVIEW && S.settings.proPreview !== false) return say('Preview: this would remove them from your family.');
    sheet = { title: 'Remove this person from your Max Family? They go back to the free plan.', opts: [{ icon: 'close', label: 'Remove', danger: true, fn: () => proApi('family/remove', { id: S.pro.id, code: t.dataset.c }).then(j => { MX.fam = j; render(); }).catch(() => say('Couldn’t remove them. Try again.')) }] }; render(); }
  else if (a === 'famleave') { stop(); sheet = { title: 'Leave this Max Family? You go back to the free plan.', opts: [{ icon: 'logout', label: 'Leave', danger: true, fn: () => proApi('family/leave', { id: S.pro.id }).then(() => { Object.assign(S.pro, { pro: false, plan: null, family: false }); save(); render(); say('You left the family.'); }).catch(() => say('Couldn’t leave right now. Try again.')) }] }; render(); }
}, true);
function familyShare(code) {
  const text = `Join my Owestar Max Family, free: open Owestar, go to Premium, and enter ${code}`;
  if (navigator.share) navigator.share({ text }).catch(() => {}); else copy(text, 'Invite copied. Send it to them.');
}
setInterval(budgetWatch, 20000);
{ const _sv = save; save = function () { const r = _sv.apply(this, arguments); clearTimeout(MX.bw); MX.bw = setTimeout(budgetWatch, 600); return r; }; }
