// Home engagement: a "next up" nudge, an at-a-glance strip, a streak, and a tip of the day.
// Wraps home(); adds nothing to storage except S.settings.tipSeen (which tips were dismissed today).
const HOME_TIPS = [
  ['bolt', 'Type it like a text', 'Press Quick add and write “dinner 42 with Sam”. Owestar works out the rest.', 'quick', 'Try Quick add'],
  ['document_scanner', 'Scan a receipt', 'Snap a bill and tap the items each person had. No maths at the table.', 'scan', 'Scan a bill'],
  ['link', 'Invite by link', 'Friends join in a browser with no account. Everyone sees the same balances.', 'invite', 'Invite friends'],
  ['event_repeat', 'Never chase rent again', 'Add rent or a subscription once and Owestar reminds you each month.', 'bills', 'Add a bill'],
  ['payments', 'Pay in one tap', 'Venmo, PayPal or Cash App opens with the amount filled in. Then tap “Yes, record it”.', 'owe', 'Settle up'],
  ['currency_exchange', 'Travelling?', 'Lock one exchange rate for the whole trip so every expense uses the same one.', 'groups', 'Open a group'],
  ['lock', 'Back up your account key', 'It is the only way to get your data back on a new phone. Save it somewhere safe.', 'settings', 'Open Settings'],
];
function homeStats() {
  const d = new Date(), m0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime(), p0 = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
  let n = 0, nPrev = 0, paid = 0; const wk = new Set(); const weekOf = t => Math.floor((t - 3 * 864e5) / (7 * 864e5));
  S.groups.forEach(g => g.expenses.forEach(e => {
    if (e.settle) { if (e.date >= m0) paid++; } else { if (e.date >= m0) n++; else if (e.date >= p0) nPrev++; }
    wk.add(weekOf(e.date));
  }));
  let w = weekOf(Date.now()), streak = 0; if (!wk.has(w)) w--; while (wk.has(w)) { streak++; w--; }
  const square = S.groups.filter(g => g.expenses.length && !(netBalances(g)[me(g)] || 0)).length;
  return { n, nPrev, paid, streak, square };
}
function homeNudge() {
  if (!S.groups.length) return null;
  const real = S.groups.reduce((a, g) => a + g.expenses.filter(e => !e.settle).length, 0);
  if (!real) return { icon: 'add_circle', t: 'Add your first expense', s: 'It takes about ten seconds. Type it, scan it or tap it in.', a: [['quickadd', 'Add expense', 1], ['scan', 'Scan a bill']] };
  const nets = S.friends.map(f => [f, friendBal(f)]).filter(([, b]) => b.net);
  const owedMe = nets.filter(([, b]) => b.net > 0).sort((a, b) => b[1].net - a[1].net)[0];
  const iOwe = nets.filter(([, b]) => b.net < 0).sort((a, b) => a[1].net - b[1].net)[0];
  const amt = b => esc(totals(Object.fromEntries(Object.entries(b.tot).map(([c, v]) => [c, Math.abs(v)]))));
  if (iOwe) return { icon: 'south_west', neg: 1, t: `You owe ${esc(iOwe[0].name)} ${amt(iOwe[1])}`, s: 'Pay in one tap and the balance squares itself.', a: [['payfriend', 'Pay ' + esc(iOwe[0].name), 1, iOwe[0].id]] };
  if (owedMe) return { icon: 'north_east', pos: 1, t: `${esc(owedMe[0].name)} owes you ${amt(owedMe[1])}`, s: 'A friendly nudge usually does it. Open their page to remind them.', a: [['friend', 'Open ' + esc(owedMe[0].name), 1, owedMe[0].id]] };
  const solo = S.groups.find(g => !g.share && g.members.length > 1 && !(typeof isDemoGroup === 'function' && isDemoGroup(g)));
  if (solo && !S.settings.nudgeInvite) return { icon: 'link', t: `Bring friends into ${esc(solo.name)}`, s: 'Share a link or QR. They see live balances with no account.', a: [['ginvite', 'Invite', 1, solo.id], ['hidenudge', 'Not now']] };
  if (!(S.sync && S.sync.key)) return { icon: 'lock', t: 'Keep your data safe', s: 'Turn on sync so a lost phone is never a lost tab.', a: [['nav', 'Open Settings', 1, 'settings']] };
  return { icon: 'verified', pos: 1, t: 'Everyone’s square', s: 'Nothing to chase today. Next dinner, you’ll be ready.', a: [['quickadd', 'Add expense']] };
}
function homeCards() {
  if (!S.groups.length) return typeof pipOn === 'function' && pipOn() ? `<section class="hnext hello"><span class="hnic haspip">${pip(64, 'cheer')}</span><div class="grow"><b>Hi, I’m Pip.</b><span>Make a group and I’ll keep the tally. Trips, rent, dinners, anything shared.</span><div class="hnact"><button class="gbtn pro sm" data-a="newgroup">${ms('add')} Make a group</button><button class="gbtn ghost sm" data-a="demostart">See how it works</button></div></div></section>` : '';
  const nd = homeNudge(); if (!nd) return '';
  const st = homeStats(), btn = ([a, l, pri, id]) => `<button class="gbtn ${pri ? 'pro' : 'ghost'} sm" data-a="${a}" ${a === 'ginvite' ? `data-g="${id}"` : a === 'nav' ? `data-v="${id}"` : id ? `data-id="${id}"` : ''}>${esc(l)}</button>`;
  const delta = st.n - st.nPrev, cell = (n, l) => `<div class="hcell"><b class="num">${n}</b><span>${l}</span></div>`;
  const tip = HOME_TIPS[Math.floor(Date.now() / 864e5) % HOME_TIPS.length];
  const tipBtn = tip[3] === 'invite' ? (S.groups[0] ? `<button class="lnk" data-a="ginvite" data-g="${S.groups[0].id}">${esc(tip[4])}</button>` : '') : tip[3] === 'bills' ? (S.groups.length ? `<button class="lnk" data-a="newbill" data-k="bill">${esc(tip[4])}</button>` : '') : tip[3] === 'groups' || tip[3] === 'settings' || tip[3] === 'owe' ? `<button class="lnk" data-a="nav" data-v="${tip[3]}">${esc(tip[4])}</button>` : `<button class="lnk" data-a="${tip[3]}">${esc(tip[4])}</button>`;
  return `<section class="hnext ${nd.pos ? 'pos' : nd.neg ? 'neg' : ''}"><span class="hnic ${typeof pipOn === 'function' && pipOn() ? 'haspip' : ''}">${typeof pipOn === 'function' && pipOn() ? pip(52, nd.pos ? 'cheer' : '') : ms(nd.icon, 22)}</span><div class="grow"><b>${nd.t}</b><span>${nd.s}</span><div class="hnact">${nd.a.map(btn).join('')}</div></div></section>
  <section class="hglance" aria-label="This month">${cell(st.n, st.n === 1 ? 'expense this month' : 'expenses this month')}${cell(st.paid, st.paid === 1 ? 'payment settled' : 'payments settled')}${st.square ? cell(st.square, st.square === 1 ? 'group square' : 'groups square') : cell(S.friends.length, S.friends.length === 1 ? 'friend' : 'friends')}${st.streak > 1 ? cell(st.streak + ' wk', 'keeping up') : cell(delta >= 0 ? '+' + delta : '−' + Math.abs(delta), 'vs last month')}</section>
  <section class="htip">${ms(tip[0], 20)}<div class="grow"><b>${esc(tip[1])}</b><span>${esc(tip[2])}</span></div>${tipBtn}</section>`;
}
{
  const _h = home;
  home = function () {
    let h = _h.apply(this, arguments); if (typeof h !== 'string') return h;
    let cards = ''; try { cards = homeCards(); } catch (e) { return h; }
    if (!cards) return h;
    return h.replace(/(<div class="dash">\s*<div class="col">)/, m => m + cards);
  };
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a=hidenudge]'); if (t) { S.settings.nudgeInvite = true; save(); render(); } });
}
