/* Activity: everything that happened, across every group, newest first. Filter by group, by expenses or payments,
   or search. Also "Mark all paid" on the settle screen, with Undo. */
let ACT = { g: 'all', k: 'all', q: '' };
function activityItems() {
  const out = [];
  S.groups.forEach(g => g.expenses.forEach(e => out.push([g, e])));
  return out.sort((a, b) => b[1].date - a[1].date);
}
function activityScreen() {
  const all = activityItems(), q = ACT.q.trim().toLowerCase();
  const list = all.filter(([g, e]) => (ACT.g === 'all' || g.id === ACT.g) && (ACT.k === 'all' || (ACT.k === 'pay') === !!e.settle) &&
    (!q || (e.desc || '').toLowerCase().includes(q) || g.name.toLowerCase().includes(q) || (e.notes || '').toLowerCase().includes(q) || name(g, mainPayer(e)).toLowerCase().includes(q)));
  const chip = (on, a, v, label) => `<button class="achip ${on ? 'on' : ''}" data-a="${a}" data-v="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
  let last = '', rows = '';
  list.slice(0, 200).forEach(([g, e]) => {
    const d = new Date(e.date), label = rel(e.date) === 'Today' || rel(e.date) === 'Yesterday' ? rel(e.date) : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    if (label !== last) { rows += `<div class="actday">${esc(label)}</div>`; last = label; }
    const f = effect(e, me(g)), who = e.settle ? `${name(g, mainPayer(e))} paid ${name(g, Object.keys(e.values)[0])}` : e.desc;
    rows += `<div class="lrow tap" data-a="openex" data-g="${g.id}" data-id="${e.id}" tabindex="0" role="button">${tile(e.cat, 36, e.settle)}<div class="grow"><div class="t ell">${esc(who)}</div><div class="s ell">${e.settle ? 'Payment' : esc(name(g, mainPayer(e))) + ' paid ' + esc(formatMoney(e.amount, g.cur))} · ${esc(g.name)} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div></div>${f ? `<div class="amt ${f > 0 ? 'pos' : 'neg'}" style="font-size:14px">${f > 0 ? '+' : '−'}${esc(formatMoney(Math.abs(f), g.cur))}</div>` : '<div class="faint" style="font-size:12.5px">not involved</div>'}</div>`;
  });
  return bar('Activity', false, '') + body(`${large('Activity')}
    <div class="actbar"><input class="field" id="act-q" placeholder="Search expenses, people or groups" value="${esc(ACT.q)}" aria-label="Search activity" autocomplete="off"></div>
    <div class="achips" role="group" aria-label="Filter">${chip(ACT.k === 'all', 'actk', 'all', 'Everything')}${chip(ACT.k === 'exp', 'actk', 'exp', 'Expenses')}${chip(ACT.k === 'pay', 'actk', 'pay', 'Payments')}<span class="asep"></span>${chip(ACT.g === 'all', 'actg', 'all', 'All groups')}${S.groups.map(g => chip(ACT.g === g.id, 'actg', g.id, g.name)).join('')}</div>
    <div class="card flush">${rows || empty(q ? 'search_off' : 'receipt_long', q ? 'Nothing found' : 'No activity yet', q ? 'Try a different word, or clear the filters.' : 'Every expense and payment shows up here, newest first.', q || !S.groups.length ? '' : `<button class="gbtn pro sm" data-a="quickadd">${ms('add')} Add expense</button>`)}</div>
    ${list.length > 200 ? `<div class="muted" style="padding:10px 4px">Showing the latest 200 of ${list.length}.</div>` : ''}`);
}
function activityClick(a, t) {
  if (a === 'actk') { ACT.k = t.dataset.v; render(); return true; }
  if (a === 'actg') { ACT.g = t.dataset.v; render(); return true; }
  if (a === 'paidall') {
    const g = G(), tr = settlePlan(g); if (!tr.length) return true;
    const before = g.expenses.length; tr.forEach(x => pay(g, x, 'other')); const added = g.expenses.slice(before).map(e => e.id); save();
    say(`Marked ${tr.length === 1 ? '1 payment' : tr.length + ' payments'} as paid. Everyone is square.`, () => { g.expenses = g.expenses.filter(e => !added.includes(e.id)); save(); render(); });
    return true;
  }
  return false;
}
function activityInput(t) {
  if (t.id === 'act-q') { ACT.q = t.value; const pos = t.selectionStart; render(); const n = document.getElementById('act-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } return true; }
  return false;
}
