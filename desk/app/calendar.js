// Owestar Calendar + progress meters.
// The calendar gathers everything dated in the app (bills, expenses, payments, trips, repeats) plus your own
// events and deadlines (S.events). Deadlines get a meter: the bar is how far along you are, the black tick is where today falls.
Object.assign(ICONS, {
  chevron_left: ['0 -960 960 960', '<path d="M560-240 320-480l240-240 56 56-184 184 184 184-56 56Z"/>'],
  flag: ['0 -960 960 960', '<path d="M200-120v-680h560l-80 200 80 200H280v280h-80Zm80-360h376l-48-120 48-120H280v240Z"/>'],
  view_agenda: ['0 -960 960 960', '<path d="M120-440v-80h720v80H120Zm0 200v-80h720v80H120Zm0-400v-80h720v80H120Z"/>'],
  grid_view: ['0 -960 960 960', '<path d="M120-520v-320h320v320H120Zm0 400v-320h320v320H120Zm400-400v-320h320v320H520Zm0 400v-320h320v320H520ZM200-600h160v-160H200v160Zm400 0h160v-160H600v160Zm0 400h160v-160H600v160Zm-400 0h160v-160H200v160Z"/>'],
});
S.events = S.events || [];
const pad2 = n => String(n).padStart(2, '0'), isoYMD = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`, parseISO = s => new Date(s + 'T00:00');
const dayDiff = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
const todayISO = () => isoDay(Date.now());
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ---- the meter: a bar for how far along you are, a black tick for where today falls, a caption under the tick ----
function meterHTML({ fill = 0, pace = null, label = '', tone = '' }) {
  const f = Math.max(0, Math.min(1, fill)), p = pace == null ? f : Math.max(0, Math.min(1, pace)), c = Math.max(14, Math.min(86, p * 100));
  return `<div class="mtr"><div class="mtr-bar ${tone}" role="img" aria-label="${esc(label)}"><i style="width:${(f * 100).toFixed(1)}%"></i>${pace == null ? '' : `<em style="left:${(p * 100).toFixed(1)}%"></em>`}</div><div class="mtr-cap"><span style="left:${c.toFixed(1)}%">${esc(label)}</span></div></div>`;
}
function spanInfo(start, end) {                         // where is today inside start..end
  const total = dayDiff(start, end) + 1, n = dayDiff(start, todayISO()) + 1;
  return { total, n, before: n < 1, after: n > total, pace: Math.max(0, Math.min(1, (Math.min(Math.max(n, 1), total) - .5) / total)) };
}
function eventMeter(ev) {
  if (!ev.end) return '';
  const s = spanInfo(ev.start, ev.end), has = ev.kind === 'deadline' && typeof ev.progress === 'number';
  const prog = has ? ev.progress / 100 : null, behind = has && prog < s.pace - .08 && !s.before;
  const label = s.before ? `Starts in ${plural(-s.n + 1, 'day')}` : s.after ? (has && ev.progress >= 100 ? 'Done' : `${plural(s.n - s.total, 'day')} past the deadline`) : `Now: day ${s.n} of ${s.total}`;
  return meterHTML({ fill: has ? prog : Math.max(0, Math.min(1, s.n / s.total)), pace: s.before ? 0 : s.after ? 1 : s.pace, label, tone: behind || (s.after && !(has && ev.progress >= 100)) ? 'warn' : '' });
}
function tripMeter(g) {
  if (!g.trip || !g.trip.start || !g.trip.end) return '';
  const s = spanInfo(g.trip.start, g.trip.end); if (s.before || s.after) return '';
  return meterHTML({ fill: s.n / s.total, pace: null, label: `Day ${s.n} of ${s.total}${s.total - s.n ? ` · ${plural(s.total - s.n, 'day')} left` : ' · last day'}` });
}

// ---- gather everything dated ----
function calCollect(from, to) {                         // from/to are ISO strings, inclusive
  const map = {}, put = (d, it) => { if (d >= from && d <= to) (map[d] = map[d] || []).push(it); };
  S.groups.forEach(g => {
    g.expenses.forEach(e => put(isoDay(e.date), e.settle
      ? { type: 'pay', title: `${name(g, mainPayer(e))} paid ${name(g, Object.keys(e.values)[0])}`, sub: g.name, amt: formatMoney(e.amount, g.cur), icon: 'payments', act: 'open', id: g.id }
      : { type: 'expense', title: e.desc, sub: `${name(g, mainPayer(e))} paid · ${g.name}`, amt: formatMoney(e.amount, g.cur), icon: 'receipt_long', act: 'open', id: g.id, cat: e.cat }));
    if (g.trip && g.trip.start) { const end = g.trip.end || g.trip.start, tot = dayDiff(g.trip.start, end) + 1;
      for (let i = 0; i < tot; i++) { const d = isoDay(parseISO(g.trip.start).getTime() + i * 864e5);
        put(d, { type: 'trip', title: g.name, sub: tot > 1 ? `Trip · day ${i + 1} of ${tot}` : 'Trip', icon: 'flight_takeoff', act: 'open', id: g.id, first: i === 0, last: i === tot - 1 }); } }
    (g.repeats || []).forEach(r => put(isoDay(r.next), { type: 'repeat', title: r.desc, sub: `Repeats · ${g.name}`, amt: formatMoney(r.amount, g.cur), icon: 'event_repeat', act: 'open', id: g.id }));
  });
  const a = parseISO(from), z = parseISO(to);
  for (let y = a.getFullYear(), m = a.getMonth(); new Date(y, m, 1) <= z; m++) { if (m > 11) { m = 0; y++; }
    const dim = new Date(y, m + 1, 0).getDate();
    (S.bills || []).forEach(b => { const g = S.groups.find(x => x.id === b.g), d = Math.min(b.due || 1, dim), done = (b.logged || []).includes(y + '-' + (m + 1));
      put(isoYMD(y, m, d), { type: 'bill', title: b.label, sub: `${b.kind === 'sub' ? 'Subscription' : 'Bill'}${g ? ' · ' + g.name : ''}${done ? ' · split ✓' : ''}`, amt: formatMoney(b.amount, g ? g.cur : '$'), icon: b.kind === 'sub' ? 'smart_toy' : 'home', act: 'nav', id: 'rent' }); });
  }
  (S.events || []).forEach(ev => { const end = ev.end && ev.end >= ev.start ? ev.end : ev.start, tot = dayDiff(ev.start, end) + 1;
    if (ev.kind === 'deadline') put(end, { type: 'deadline', title: ev.title, sub: ev.note || 'Deadline', icon: 'flag', act: 'evedit', id: ev.id, ev });
    else for (let i = 0; i < Math.min(tot, 62); i++) put(isoDay(parseISO(ev.start).getTime() + i * 864e5), { type: 'event', title: ev.title, sub: (tot > 1 ? `Day ${i + 1} of ${tot}` : '') + (ev.note ? (tot > 1 ? ' · ' : '') + ev.note : '') || 'Event', icon: 'event', act: 'evedit', id: ev.id, ev });
  });
  return map;
}

// ---- screen ----
const CAL = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: todayISO(), view: 'month', dir: 0, init: false };
function calGoMonth(delta) { CAL.dir = delta; CAL.m += delta; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } if (CAL.m > 11) { CAL.m = 0; CAL.y++; } render(); }
function calItem(it) {
  const tone = { expense: 'v', pay: 'g', bill: 'o', repeat: 'o', trip: 'g', event: 'b', deadline: 'r' }[it.type];
  return `<div class="lrow tap calit" data-a="${it.act}" ${it.act === 'nav' ? `data-v="${it.id}"` : `data-id="${it.id}"`} tabindex="0" role="button"><span class="calic ${tone}">${ms(it.icon, 18)}</span><div class="grow"><div class="t ell">${esc(it.title)}</div><div class="s ell">${esc(it.sub)}</div></div>${it.amt ? `<div class="amt num" style="font-size:14px">${esc(it.amt)}</div>` : ''}</div>`;
}
function calScreen() {
  S.events = S.events || [];
  const { y, m } = CAL, first = new Date(y, m, 1), start = new Date(y, m, 1 - first.getDay()), weeks = 6;
  const from = isoDay(start.getTime()), to = isoDay(start.getTime() + (weeks * 7 - 1) * 864e5), items = calCollect(from, to), today = todayISO();
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), iso = isoYMD(d.getFullYear(), d.getMonth(), d.getDate()), its = items[iso] || [];
    const kinds = [...new Set(its.filter(x => x.type !== 'trip').map(x => x.type))].slice(0, 3), trip = its.find(x => x.type === 'trip');
    cells += `<button class="calday ${d.getMonth() !== m ? 'out' : ''} ${iso === today ? 'today' : ''} ${iso === CAL.sel ? 'sel' : ''} ${d.getDay() % 6 === 0 ? 'wk' : ''}" data-a="calday" data-d="${iso}" aria-label="${esc(d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}${its.length ? ', ' + its.length + ' items' : ''}" ${iso === CAL.sel ? 'aria-pressed="true"' : ''}>${trip ? `<i class="caltrip ${trip.first ? 'f' : ''} ${trip.last ? 'l' : ''}"></i>` : ''}<span class="cdn">${d.getDate()}</span><span class="cdots">${kinds.map(k => `<i class="cd ${k}"></i>`).join('')}</span></button>`;
  }
  const selItems = items[CAL.sel] || (CAL.sel >= from && CAL.sel <= to ? [] : Object.values(calCollect(CAL.sel, CAL.sel))[0] || []);
  const selDate = parseISO(CAL.sel), selLabel = CAL.sel === today ? 'Today' : selDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  // the meters: deadlines and events that are running, plus trips that are on right now
  const running = [...(S.events || []).filter(ev => ev.end && ev.end >= ev.start && (ev.kind === 'deadline' ? !(ev.progress >= 100) || ev.end >= today : ev.end >= today) && ev.start <= isoDay(Date.now() + 60 * 864e5)).map(ev => ({ t: ev.title, k: ev.kind === 'deadline' ? 'Deadline' : 'Event', m: eventMeter(ev), act: `data-a="evedit" data-id="${ev.id}"`, end: ev.end })),
    ...S.groups.filter(g => g.trip && g.trip.start && g.trip.end && tripMeter(g)).map(g => ({ t: g.name, k: 'Trip', m: tripMeter(g), act: `data-a="open" data-id="${g.id}"`, end: g.trip.end }))].sort((a, b) => a.end < b.end ? -1 : 1);
  const meters = running.length ? `<div class="card calmeters">${chead('On the clock')}${running.map(r => `<div class="calmeter tap" ${r.act} tabindex="0" role="button"><div class="row"><b class="grow ell">${esc(r.t)}</b><span class="pill">${r.k}</span></div>${r.m}</div>`).join('')}</div>` : '';
  let agenda = '';
  if (CAL.view === 'list') {
    const lf = today, lt = isoDay(Date.now() + 45 * 864e5), up = calCollect(lf, lt), days = Object.keys(up).sort();
    agenda = days.length ? days.map(d => { const its = up[d].filter(x => x.type !== 'trip' || x.first); return its.length ? `<div class="calagd"><div class="calagh">${esc(d === today ? 'Today' : parseISO(d).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }))}</div><div class="card flush">${its.map(calItem).join('')}</div></div>` : ''; }).join('')
      : empty('event', 'Nothing in the next 45 days', 'Bills, trips and your own events show up here.', `<button class="gbtn pro sm" data-a="caladd">${ms('add')} Add event</button>`);
  } else {
    agenda = `<div class="calagh">${esc(selLabel)}</div><div class="card flush">${selItems.length ? selItems.map(calItem).join('') : empty('event', 'Nothing planned', 'Add a plan, a deadline or a reminder for this day.', `<button class="gbtn pro sm" data-a="caladd" data-d="${CAL.sel}">${ms('add')} Add to ${esc(selLabel === 'Today' ? 'today' : 'this day')}</button>`)}</div>`;
  }
  const extra = `<button class="gbtn ghost sm" data-a="caltoday">Today</button><button class="icon" data-a="caladd" aria-label="Add event" title="Add event">${ms('add')}</button>`;
  return bar('Calendar', false, extra) + body(`<div class="calwrap"><div class="calhead"><div class="caltitle"><b>${MONTHS[m]}</b> <span>${y}</span></div><div class="calseg" role="group" aria-label="View"><button data-a="calview" data-k="month" aria-pressed="${CAL.view === 'month'}">${ms('grid_view', 18)}<span>Month</span></button><button data-a="calview" data-k="list" aria-pressed="${CAL.view === 'list'}">${ms('view_agenda', 18)}<span>Agenda</span></button></div><div class="calnav"><button class="icon" data-a="calprev" aria-label="Previous month">${ms('chevron_left')}</button><button class="icon" data-a="calnext" aria-label="Next month">${ms('chevron_right')}</button></div></div>
    <div class="calcard"><div class="calwk">${DOW.map(d => `<span>${d}</span>`).join('')}</div><div class="calgrid ${CAL.dir > 0 ? 'inr' : CAL.dir < 0 ? 'inl' : ''}" data-calgrid>${cells}</div>
    <div class="callegend"><span><i class="cd expense"></i>Expense</span><span><i class="cd bill"></i>Bill</span><span><i class="cd pay"></i>Payment</span><span><i class="cd event"></i>Event</span><span><i class="cd deadline"></i>Deadline</span></div></div>
    ${meters}<div class="calagenda">${agenda}</div></div>`);
}
(function () { const _r = render; render = function () { const r = _r.apply(this, arguments); CAL.dir = 0; return r; }; })();

// ---- editor ----
function evEditor(id, date, kind, draft) {
  const ev0 = id ? S.events.find(x => x.id === id) : null, d0 = date || CAL.sel || todayISO(), k = kind || (ev0 ? ev0.kind : 'event');
  const ev = draft ? { ...(ev0 || {}), title: draft.title, start: draft.start || d0, end: draft.end, note: draft.note, progress: draft.prog === undefined ? (ev0 || {}).progress : parseInt(draft.prog, 10) } : ev0;
  CAL.form = { id: id || '', kind: k };
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="${ev ? 'Edit' : 'New'} plan" style="max-width:440px"><div class="mhd"><b>${ev ? 'Edit' : 'Add to your calendar'}</b></div>
    <div class="mbd"><div class="calseg full" role="group" aria-label="Type"><button data-a="evkind" data-k="event" aria-pressed="${CAL.form.kind === 'event'}">${ms('event', 18)}<span>Event</span></button><button data-a="evkind" data-k="deadline" aria-pressed="${CAL.form.kind === 'deadline'}">${ms('flag', 18)}<span>Deadline</span></button></div>
      <label class="flabel" for="ev-title">What is it?</label><input class="field" id="ev-title" maxlength="80" placeholder="${CAL.form.kind === 'deadline' ? 'e.g. Logo project due' : 'e.g. Ski weekend'}" value="${esc(ev ? ev.title : '')}">
      <div class="row" style="gap:10px"><div class="grow"><label class="flabel" for="ev-start">${CAL.form.kind === 'deadline' ? 'Starts' : 'Date'}</label><input class="field" type="date" id="ev-start" value="${esc(ev ? ev.start : d0)}"></div><div class="grow"><label class="flabel" for="ev-end">${CAL.form.kind === 'deadline' ? 'Due' : 'Ends (optional)'}</label><input class="field" type="date" id="ev-end" value="${esc(ev ? ev.end || '' : CAL.form.kind === 'deadline' ? isoDay(parseISO(d0).getTime() + 4 * 864e5) : '')}"></div></div>
      ${CAL.form.kind === 'deadline' ? `<label class="flabel" for="ev-prog">How far along? <b id="ev-pv">${ev && typeof ev.progress === 'number' ? ev.progress : 0}%</b></label><input type="range" id="ev-prog" min="0" max="100" step="5" value="${ev && typeof ev.progress === 'number' ? ev.progress : 0}" style="width:100%" oninput="document.getElementById('ev-pv').textContent=this.value+'%'"><div class="faint">The bar shows your progress. The black tick shows where today falls between the start and the due date.</div>` : ''}
      <label class="flabel" for="ev-note">Note (optional)</label><input class="field" id="ev-note" maxlength="120" value="${esc(ev ? ev.note || '' : '')}"></div>
    <div class="mft">${ev ? `<button class="gbtn" data-a="evdel" data-id="${ev.id}">Delete</button>` : ''}<span class="grow"></span><button class="gbtn" data-a="closemodal">Cancel</button><button class="gbtn pro" data-a="evsave">Save</button></div></div></div>` };
  render(); setTimeout(() => document.getElementById('ev-title')?.focus(), 40);
}
function evSnapshot() { const g = i => (document.getElementById(i) || {}).value; return { title: g('ev-title'), start: g('ev-start'), end: g('ev-end'), note: g('ev-note'), prog: g('ev-prog') }; }
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (!/^(cal|ev)/.test(a)) return;
  if (a === 'calprev') calGoMonth(-1); else if (a === 'calnext') calGoMonth(1);
  else if (a === 'caltoday') { const n = new Date(); CAL.dir = (n.getFullYear() * 12 + n.getMonth()) - (CAL.y * 12 + CAL.m); CAL.y = n.getFullYear(); CAL.m = n.getMonth(); CAL.sel = todayISO(); render(); }
  else if (a === 'calday') { const d = t.dataset.d, dt = parseISO(d); CAL.sel = d; if (dt.getMonth() !== CAL.m) { CAL.dir = dt > new Date(CAL.y, CAL.m, 1) ? 1 : -1; CAL.m = dt.getMonth(); CAL.y = dt.getFullYear(); } render(); if (typeof haptic === 'function') haptic('select'); }
  else if (a === 'calview') { CAL.view = t.dataset.k; render(); }
  else if (a === 'caladd') { e.stopPropagation(); evEditor('', t.dataset.d); }
  else if (a === 'evedit') { e.stopPropagation(); evEditor(t.dataset.id); }
  else if (a === 'evkind') { e.stopPropagation(); const s = evSnapshot(); evEditor(CAL.form.id, s.start, t.dataset.k, s); }
  else if (a === 'evsave') {
    e.stopPropagation(); const s = evSnapshot(), kind = CAL.form.kind, title = (s.title || '').trim();
    if (!title) { say('Give it a name first.'); return; } if (!/^\d{4}-\d{2}-\d{2}$/.test(s.start || '')) { say('Pick a date.'); return; }
    let start = s.start, end = /^\d{4}-\d{2}-\d{2}$/.test(s.end || '') ? s.end : '';
    if (kind === 'deadline' && !end) { say('Pick a due date.'); return; } if (end && end < start) [start, end] = [end, start];
    const rec = { title, start, end, note: (s.note || '').trim(), kind, upd: Date.now() }; if (kind === 'deadline') rec.progress = Math.max(0, Math.min(100, parseInt(s.prog, 10) || 0));
    if (CAL.form.id) Object.assign(S.events.find(x => x.id === CAL.form.id) || {}, rec, kind === 'deadline' ? {} : { progress: undefined }); else S.events.push({ id: uid(), ...rec });
    save(); modal = null; CAL.sel = start; const d = parseISO(start); CAL.y = d.getFullYear(); CAL.m = d.getMonth(); render(); say(CAL.form.id ? 'Saved' : kind === 'deadline' ? 'Deadline added' : 'Added to your calendar'); if (typeof haptic === 'function') haptic('success');
  } else if (a === 'evdel') {
    e.stopPropagation(); const id = t.dataset.id, i = S.events.findIndex(x => x.id === id); if (i < 0) return; const was = S.events[i]; S.events.splice(i, 1); S.tomb = S.tomb || {}; S.tomb['v:' + id] = Date.now(); save(); modal = null; render();
    say('Removed', () => { S.events.push(was); delete S.tomb['v:' + id]; save(); render(); });
  }
}, true);
document.addEventListener('keydown', e => {
  if (route.v !== 'cal' || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') || modal) return;
  if (e.key === 'ArrowLeft') { calGoMonth(-1); e.preventDefault(); } else if (e.key === 'ArrowRight') { calGoMonth(1); e.preventDefault(); }
});
{ let x0 = null, y0 = 0; document.addEventListener('touchstart', e => { const g = e.target.closest && e.target.closest('[data-calgrid]'); x0 = g ? e.touches[0].clientX : null; y0 = g ? e.touches[0].clientY : 0; }, { passive: true });
  document.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) calGoMonth(dx < 0 ? 1 : -1); }, { passive: true }); }

// ---- meters elsewhere: trips in the group header, and the home page quick actions ----
{ const _g = group; group = function () { const h = _g.apply(this, arguments); if (typeof h !== 'string') return h; const g = S.groups.find(x => x.id === route.g); const m = g ? tripMeter(g) : ''; return m ? h.replace(/(<div class="tripchip">[\s\S]*?<\/div>)/, c => c + m) : h; }; }
{ const _h = home; home = function () { let h = _h.apply(this, arguments); if (typeof h !== 'string') return h;
    h = h.split('Split rent</button>').join('Split rent</button>').replace(/(<button class="qa" data-a="nav" data-v="rent">[^]*?Split rent<\/button>)/g, c => c + `<button class="qa" data-a="nav" data-v="cal">${ms('calendar_month', 18)} Calendar</button>`);
    return h.replace('<button class="icon" data-a="saverstart"', `<button class="icon" data-a="nav" data-v="cal" aria-label="Calendar" title="Calendar">${ms('calendar_month')}</button><button class="icon" data-a="saverstart"`); }; }
