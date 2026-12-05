/* Owestar notifications: new messages, bills due, weekly balance nudges and reminders you set.
   Owestar asks before turning them on, and respects quiet hours. */
S.settings.notify = Object.assign({ asked: false, on: false, messages: true, bills: true, nudges: true, quiet: true, qFrom: 22, qTo: 8 }, S.settings.notify || {});
S.reminders = S.reminders || [];
S.notified = S.notified || {};
const NOTE_ROUTES = {};

function quietNow() { const n = S.settings.notify, h = new Date().getHours(); if (!n.quiet) return false; return n.qFrom > n.qTo ? (h >= n.qFrom || h < n.qTo) : (h >= n.qFrom && h < n.qTo); }
function notify(title, body, routeTo, tag, force) {
  const n = S.settings.notify; if (!n.on && !force) return;
  if (quietNow() && !force) return;
  const id = tag || uid(); NOTE_ROUTES[id] = routeTo;
  if (DESK && DESK.notify) { DESK.notify({ title, body, tag: id }); return; }
  if (window.Notification && Notification.permission === 'granted') {
    try { const x = new Notification(title, { body, tag: id, icon: 'logo.png' }); x.onclick = () => { window.focus(); if (routeTo) go(routeTo); x.close(); }; } catch (e) { /* not allowed here */ }
  }
}
if (DESK && DESK.onNotifyClick) DESK.onNotifyClick(id => { const r = NOTE_ROUTES[id]; if (r) { modal = null; go(r); } });
function notifyMessage(c, p) {
  if (!S.settings.notify.messages) return;
  const body = p.k === 'text' ? p.text : p.k === 'snap' ? 'sent you a Peek' : p.k === 'photo' ? (p.caption ? 'Photo: ' + p.caption : 'sent a photo') : p.k === 'poll' ? 'Poll: ' + p.q : p.k === 'voice' ? 'sent a voice note' : p.k === 'expense' ? `added ${p.desc} · ${formatMoney(p.amount, p.cur)}` : p.k === 'request' ? `requested ${formatMoney(p.amount, p.cur)}` : p.k === 'paid' ? `paid ${p.to} ${formatMoney(p.amount, p.cur)}` : '';
  notify(c.kind === 'duo' ? (p.n || c.name) : c.name, c.kind === 'duo' ? body : `${p.n || 'Someone'}: ${body}`, { v: 'chat', c: c.id }, 'chat-' + c.id);
}

// ---------- permission ----------
function notifPermModal() {
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Turn on notifications"><div class="mbd permcard" style="padding:30px 26px 18px">
    <div class="permicon">${ms('notifications_active', 38)}</div>
    <h2>Turn on notifications?</h2>
    <div class="muted" style="font-size:14.5px">Owestar can tell you when friends message you, when a bill is due, and when someone still owes you.</div>
    <div class="permlist">
      <div>${ms('chat_bubble', 18)}<span>New messages and snaps from your chats</span></div>
      <div>${ms('event_repeat', 18)}<span>Rent, bills and subscriptions the day before they're due</span></div>
      <div>${ms('savings', 18)}<span>A weekly nudge about money that's still owed</span></div>
      <div>${ms('bedtime', 18)}<span>Never between 10pm and 8am. Change any of this in Settings.</span></div>
    </div></div>
    <div class="mft"><button class="gbtn" data-a="notifno">Not now</button><button class="gbtn pro" data-a="notifyes">${ms('notifications_active')} Turn on</button></div></div></div>`;
}
async function enableNotifications() {
  S.settings.notify.asked = true;
  let ok = true;
  if (!DESK && window.Notification) { try { ok = (await Notification.requestPermission()) === 'granted'; } catch (e) { ok = false; } }
  S.settings.notify.on = ok; save(); modal = null; render();
  if (ok) notify(VOICE.on[0], VOICE.on[1], { v: 'settings' }, 'welcome', true);
  else say('Your browser blocked notifications. Allow them in the site settings to turn them on.');
}
function maybeAskNotifications() {
  if (S.settings.notify.asked || !S.welcomed || modal) return;
  if (S.chats.length || S.bills.length) { modal = { kind: 'html', html: notifPermModal }; render(); }
}

// ---------- reminders ----------
function weekKey(d) { const t = new Date(d); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.toISOString().slice(0, 10); }
function fireOnce(key, fn) { if (S.notified[key]) return; S.notified[key] = Date.now(); save(); fn(); }
function checkReminders() {
  if (S.demoMode) return;                       // the demo never sends real notifications
  const n = S.settings.notify; if (!n.on || quietNow()) return;
  const now = new Date();
  if (n.bills) S.bills.forEach(b => {
    const g = S.groups.find(x => x.id === b.g); if (!g) return;
    const due = new Date(now.getFullYear(), now.getMonth(), b.due); if (due < new Date(now.getFullYear(), now.getMonth(), now.getDate())) due.setMonth(due.getMonth() + 1);
    const days = Math.round((due - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / day);
    if (days > 1) return;
    const who = b.who && b.who.length ? b.who : g.members.map(m => m.id), mine = splitAmount(b.amount, 'equal', Object.fromEntries(who.map(id => [id, 1])))[me(g)] || 0;
    fireOnce(`bill:${b.id}:${mKey(due)}:${days}`, () => notify(VOICE.billTitle(b.label, days), VOICE.billBody(formatMoney(mine, g.cur), g.name, days, b.logged.includes(mKey(due))), { v: 'rent' }, 'bill-' + b.id));
  });
  if (n.nudges && now.getHours() >= 10) {
    const wk = weekKey(now);
    if (typeof isPro === 'function' && !isPro()) return;   // automatic reminders are part of Pro
    S.friends.forEach(f => { const bl = friendBal(f); if (!bl.net) return;
      const abs = totals(Object.fromEntries(Object.entries(bl.tot).map(([c, v]) => [c, Math.abs(v)])));
      S.nudged = S.nudged || {}; const nn = S.nudged[f.id] || 0; if (nn > 3) return;
      fireOnce(`nudge:${f.id}:${wk}`, () => { S.nudged[f.id] = nn + 1; save(); bl.net > 0
        ? notify(VOICE.owedTitle(f.name, abs), VOICE.owedBody(f.name, abs, nn), { v: 'friend', f: f.id }, 'nudge-' + f.id)
        : notify(VOICE.oweTitle(f.name, abs), VOICE.oweBody(f.name, abs, nn), { v: 'friend', f: f.id }, 'nudge-' + f.id); }); });
  }
  const due = S.reminders.filter(r => r.at <= Date.now());
  due.forEach(r => { notify('Reminder', r.text, r.route, 'rem-' + r.id, true); });
  if (due.length) { S.reminders = S.reminders.filter(r => r.at > Date.now()); save(); if (route.v === 'settings') render(); }
}
function remindSheet(text, routeTo) {
  const at = h => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(h); if (d <= new Date()) d.setDate(d.getDate() + 1); return d.getTime(); };
  const nextMon = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); d.setHours(9, 0, 0, 0); return d.getTime(); };
  const opts = [['In 1 hour', Date.now() + 36e5], ['This evening (7pm)', at(19)], ['Tomorrow morning (9am)', (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); })()], ['Next Monday (9am)', nextMon()], ['In 2 weeks', Date.now() + 14 * day]];
  sheet = { title: 'Remind me about this…', opts: opts.map(([l, t]) => ({ icon: 'alarm', html: `<span class="grow">${l}</span><span class="faint">${new Date(t).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</span>`, fn: () => { S.reminders.push({ id: uid(), at: t, text, route: routeTo }); save(); if (!S.settings.notify.on) { modal = { kind: 'html', html: notifPermModal }; } say(`Reminder set for ${new Date(t).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}`); } })) };
  render();
}
function notifySettings() {
  const n = S.settings.notify, row = (k, t, d) => `<div class="setrow"><div class="grow"><div class="st">${t}</div>${d ? `<div class="sd">${d}</div>` : ''}</div><button class="toggle" data-a="ntoggle" data-k="${k}" aria-pressed="${!!n[k]}" aria-label="${esc(t)}"><i></i></button></div>`;
  const hr = h => new Date(2000, 0, 1, h).toLocaleTimeString('en-US', { hour: 'numeric' });
  return `<div class="sec">Notifications</div><div class="card setgroup">
    <div class="setrow"><div class="si" style="--c:#E5476F">${ms('notifications_active')}</div><div class="grow"><div class="st">Notifications</div><div class="sd">${n.on ? 'On' : 'Off'}${DESK ? '' : ' · in this browser'}</div></div>${n.on ? `<button class="gbtn sm" data-a="ntest">Send a test</button><button class="toggle" data-a="ntoggle" data-k="on" aria-pressed="true" aria-label="Notifications"><i></i></button>` : `<button class="gbtn pro sm" data-a="notifyes">Turn on</button>`}</div>
    ${n.on ? row('messages', 'Messages and snaps', '') + row('bills', 'Bills and subscriptions', 'The day before and the day they are due') + row('nudges', 'Weekly balance nudges', 'Who still owes you, and who you owe') + `<div class="setrow"><div class="grow"><div class="st">Quiet hours</div><div class="sd">${n.quiet ? `No notifications from ${hr(n.qFrom)} to ${hr(n.qTo)}` : 'Off'}</div></div>${n.quiet ? `<select class="field" id="nq-from" style="width:auto;margin:0">${[20, 21, 22, 23, 0].map(h => `<option value="${h}" ${n.qFrom === h ? 'selected' : ''}>${hr(h)}</option>`).join('')}</select><span class="faint">to</span><select class="field" id="nq-to" style="width:auto;margin:0">${[6, 7, 8, 9, 10].map(h => `<option value="${h}" ${n.qTo === h ? 'selected' : ''}>${hr(h)}</option>`).join('')}</select>` : ''}<button class="toggle" data-a="ntoggle" data-k="quiet" aria-pressed="${!!n.quiet}" aria-label="Quiet hours"><i></i></button></div>` : ''}
    ${DESK ? `<div class="setrow"><div class="grow"><div class="st">Keep running in the background</div><div class="sd">Closing the window keeps Owestar running${PLATFORM === 'linux' ? '' : ' in the tray'} so notifications still arrive.</div></div><button class="toggle" data-a="bgtoggle" aria-pressed="${S.settings.bg !== false}" aria-label="Keep running"><i></i></button></div>
    <div class="setrow"><div class="grow"><div class="st">Open at login</div><div class="sd">Start quietly in the background when you sign in.</div></div><button class="toggle" data-a="logintoggle" aria-pressed="${!!S.settings.atLogin}" aria-label="Open at login"><i></i></button></div>${typeof deskSettingsRows === 'function' ? deskSettingsRows() : ''}` : ''}
    ${S.reminders.length ? `<div class="setrow"><div class="grow"><div class="st">Your reminders</div>${S.reminders.slice().sort((a, b) => a.at - b.at).map(r => `<div class="row" style="padding:6px 0">${ms('alarm', 16)}<span class="grow ell">${esc(r.text)}</span><span class="faint">${new Date(r.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span><button class="icon del" style="opacity:1" data-a="delrem" data-id="${r.id}" aria-label="Delete reminder">${ms('close', 16)}</button></div>`).join('')}</div></div>` : ''}
  </div>`;
}
function notifyClick(a, t) {
  if (a === 'notifyes') { enableNotifications(); return true; }
  if (a === 'notifno') { S.settings.notify.asked = true; save(); modal = null; render(); say('You can turn notifications on any time in Settings.'); return true; }
  if (a === 'ntoggle') { const k = t.dataset.k; S.settings.notify[k] = !S.settings.notify[k]; save(); render(); return true; }
  if (a === 'ntest') { notify(VOICE.test[0], VOICE.test[1], { v: 'settings' }, 'test', true); return true; }
  if (a === 'bgtoggle') { S.settings.bg = S.settings.bg === false; save(); if (DESK && DESK.setBackground) DESK.setBackground(S.settings.bg !== false); render(); return true; }
  if (a === 'logintoggle') { S.settings.atLogin = !S.settings.atLogin; save(); if (DESK && DESK.setLogin) DESK.setLogin(S.settings.atLogin); render(); return true; }
  if (a === 'delrem') { S.reminders = S.reminders.filter(r => r.id !== t.dataset.id); save(); render(); return true; }
  if (a === 'remindfriend') { const f = S.friends.find(x => x.id === t.dataset.id), b = friendBal(f); remindSheet(b.net > 0 ? `Ask ${f.name} for the ${formatMoney(b.net, b.cur)} they owe you` : b.net < 0 ? `Pay ${f.name} ${formatMoney(-b.net, b.cur)}` : `Check in with ${f.name}`, { v: 'friend', f: f.id }); return true; }
  if (a === 'remindbill') { const b = S.bills.find(x => x.id === t.dataset.id); remindSheet(`${b.label} is coming up`, { v: 'rent' }); return true; }
  return false;
}
function notifyInput(t) {
  if (t.id === 'nq-from') { S.settings.notify.qFrom = +t.value; save(); return true; }
  if (t.id === 'nq-to') { S.settings.notify.qTo = +t.value; save(); return true; }
  return false;
}
setInterval(checkReminders, 30000);
setTimeout(checkReminders, 4000);
