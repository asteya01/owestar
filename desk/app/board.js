// Leaderboard section, levels, weekly quests, Who pays? roulette, Nudge writer and the trophy shelf.
// Everything is worked out on this device from your own groups. Loaded after perks.js.
Object.assign(ICONS, {
  local_fire_department: ['0 -960 960 960', '<path d="M240-400q0 52 21 98.5t60 81.5q-1-5-1-9v-9q0-32 12-60t35-51l113-111 113 111q23 23 34.5 51t11.5 60v9q0 4-1 9 39-35 60-81.5t21-98.5q0-50-18.5-94.5T648-574q-20 13-42 19.5t-45 6.5q-62 0-107.5-41T401-690q-39 33-69 68.5t-50.5 72Q261-513 250.5-475T240-400Zm240 52-57 56q-11 11-17 25t-6 29q0 32 23.5 55t56.5 23q33 0 56.5-23t23.5-55q0-16-6-29.5T537-292l-57-56Zm0-492v132q0 34 23.5 57t57.5 23q18 0 33.5-7.5T622-658l18-22q74 42 117 117t43 163q0 134-93 227T480-80q-134 0-227-93t-93-227q0-129 86.5-245T480-840Z"/>'],
  shuffle: ['0 -960 960 960', '<path d="M560-160v-80h104L537-367l57-57 126 126v-102h80v240H560Zm-344 0-56-56 504-504H560v-80h240v240h-80v-104L216-160Zm151-377L160-744l56-56 207 207-56 56Z"/>'],
});
FEATS.pro.push(['groups', 'Group league', 'Rank whole groups against each other'], ['campaign', 'Every nudge tone', 'Pirate, formal invoice, dad joke and more']);
FEATS.max.push(['emoji_events', 'Trophy shelf', 'Every month’s champion, kept forever']);
Object.assign(PRO_WHY, {
  groupleague: ['The group league is part of Pro', 'See which of your groups is the most on top of it, and the champion of each.', 'groups', 'pro'],
  tones: ['More nudge tones are part of Pro', 'Pirate, formal invoice and dad joke join Gentle and Funny.', 'campaign', 'pro'],
  trophies: ['The trophy shelf is part of Max', 'Keep the champion of every month, with their points.', 'emoji_events', 'max'],
});
NAV.push(['board', 'Leaderboard', 'emoji_events']); TOP.push('board');

const BD_LEVELS = [[0, 'New splitter'], [120, 'Penny pincher'], [320, 'Tab tamer'], [650, 'Bill whisperer'], [1100, 'Ledger legend'], [1800, 'Square master'], [2800, 'Owestar elite']];
let bdTab = 'friends', bdSeen = '';
const bdKey = (g, mid) => mid === me(g) ? 'me' : String((g.members.find(m => m.id === mid) || {}).name || '?').trim().toLowerCase();
const bdName = (g, mid) => mid === me(g) ? 'You' : (g.members.find(m => m.id === mid) || {}).name || '?';
function bdStats(from, to) {
  const out = {}, ent = (k, n) => out[k] || (out[k] = { k, name: k === 'me' ? 'You' : n, exp: 0, pay: 0, sq: 0, pts: 0 });
  S.groups.forEach(g => {
    g.members.forEach(m => ent(bdKey(g, m.id), m.name));
    g.expenses.forEach(e => { const d = +e.date || 0; if (d < from || d >= to) return;
      Object.keys(payersOf(e)).forEach(mid => { const o = ent(bdKey(g, mid), bdName(g, mid)); if (e.settle) o.pay++; else o.exp++; }); });
    if (to > Date.now() && from <= Date.now()) { try { if (g.expenses.filter(e => !e.settle).length >= 2 && !settlePlan(g).length) g.members.forEach(m => ent(bdKey(g, m.id), m.name).sq++); } catch (e) { } }
  });
  Object.values(out).forEach(o => o.pts = o.exp * 10 + o.pay * 30 + o.sq * 100);
  return out;
}
const bdMonth = off => { const n = new Date(); return [new Date(n.getFullYear(), n.getMonth() + off, 1).getTime(), new Date(n.getFullYear(), n.getMonth() + off + 1, 1).getTime()]; };
const bdWeekStart = () => { const n = new Date(); n.setHours(0, 0, 0, 0); n.setDate(n.getDate() - ((n.getDay() + 6) % 7)); return n.getTime(); };
function bdMe() { const a = bdStats(0, 8.64e15).me || { exp: 0, pay: 0, sq: 0, pts: 0 }, xp = a.pts + (S.xpBonus || 0); let lv = 0; BD_LEVELS.forEach((l, i) => { if (xp >= l[0]) lv = i; });
  const cur = BD_LEVELS[lv][0], nxt = BD_LEVELS[lv + 1]; return { xp, lv, name: BD_LEVELS[lv][1], cur, nxt, pct: nxt ? Math.round((xp - cur) / (nxt[0] - cur) * 100) : 100 }; }
function bdStreak() { const wk = 6048e5, act = new Set(); S.groups.forEach(g => g.expenses.forEach(e => { if (Object.keys(payersOf(e)).includes(me(g))) act.add(Math.floor(((+e.date || 0) - 3456e5) / wk)); }));
  let w = Math.floor((Date.now() - 3456e5) / wk), n = 0; if (!act.has(w)) w--; while (act.has(w)) { n++; w--; } return n; }
function bdQuests() { const ws = bdWeekStart(); S.quests = S.quests && S.quests.wk === ws ? S.quests : { wk: ws, done: {} };
  const a = bdStats(ws, 8.64e15).me || { exp: 0, pay: 0, sq: 0 };
  return [['log3', 'receipt_long', 'Log 3 expenses', 3, Math.min(3, a.exp), 40], ['settle1', 'swap_horiz', 'Settle up once', 1, Math.min(1, a.pay), 60], ['square1', 'check_circle', 'Get a group square', 1, Math.min(1, a.sq), 80]]; }

const bdFeel = r => r === 1 ? 'joy' : r === 2 ? 'glee' : 'proud';
function bdPodium(list, sample) {
  const top = list.slice(0, 3).map((u, i) => ({ ...u, rank: i + 1 })), order = top.length === 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
  const col = u => `<div class="lb-col r${u.rank}"><div class="lb-who"><div class="lb-pip">${pipFeel(u.rank === 1 ? 128 : 104, bdFeel(u.rank))}</div><b class="lb-name">${esc(u.name)}</b><span class="lb-pts" data-to="${u.pts}">0</span></div><div class="lb-blk"><i class="lb-shine"></i><span class="lb-num">${u.rank}</span></div></div>`;
  return `<div class="lb" id="lb"><div class="lb-rays" aria-hidden="true"></div><span class="lb-tw t1"></span><span class="lb-tw t2"></span><span class="lb-tw t3"></span><span class="lb-tw t4"></span><span class="lb-tw t5"></span><div class="lb-row">${order.map(col).join('')}</div><div class="lb-floor"></div></div>${sample ? '<div class="faint" style="text-align:center;margin-top:6px;font-size:12px">A sample board. Yours fills in as you add groups and friends.</div>' : ''}`;
}
const bdTone = (id, n, amt, grp) => ({
  gentle: `Hey ${n}, quick one: you owe me ${amt} from ${grp}. Whenever you get a chance. Thank you!`,
  funny: `${n}! ${amt} is looking for its way home and says it misses me. Could you send it back from ${grp}?`,
  pirate: `Ahoy ${n}! Ye owe this captain ${amt} in doubloons from ${grp}. Pay up before we make ye walk the plank.`,
  formal: `Dear ${n}, a friendly reminder that ${amt} remains outstanding for ${grp}. Kindly settle at your earliest convenience. Regards.`,
  dad: `Hi ${n}, I'm owed ${amt} from ${grp}. I'd say it's time to get square. Get it? Square. I'll see myself out.`,
}[id]);
const BD_TONES = [['gentle', 'Gentle', 0], ['funny', 'Funny', 0], ['pirate', 'Pirate', 1], ['formal', 'Formal invoice', 1], ['dad', 'Dad joke', 1]];

function boardScreen() {
  const [f0, t0] = bdMonth(0), st = bdStats(f0, t0), people = Object.values(st).sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name)), mine = bdMe(), streak = bdStreak(), qs = bdQuests(), hasData = S.groups.length > 0;
  const sample = !hasData || people.length < 2, list = sample ? [{ name: 'User1', pts: 2480 }, { name: 'User2', pts: 1960 }, { name: 'User3', pts: 1520 }] : people;
  const fastest = Math.max(0, ...people.map(p => p.pay)), busiest = Math.max(0, ...people.map(p => p.exp));
  const tag = p => { const f = p.k === 'me' ? null : friendByName(p.name), b = f ? friendBal(f) : null, v = b ? Object.values(b.tot)[0] : 0, t = [];
    if (fastest && p.pay === fastest) t.push('Quickest to pay'); if (busiest && p.exp === busiest) t.push('Logs the most'); if (p.sq) t.push('Square'); if (v > 0) t.push('Owes you'); return t.slice(0, 2).join(' · ') || 'Getting started'; };
  const rows = people.map((p, i) => { const f = p.k === 'me' ? null : friendByName(p.name), owes = f && Object.values(friendBal(f).tot).some(v => v > 0);
    return `<div class="bd-row${p.k === 'me' ? ' me' : ''}"><span class="bd-rk">${i + 1}</span>${av(p.name, 1)}<div class="grow"><b>${esc(p.name)}</b><div class="faint">${tag(p)}</div></div>${owes ? `<button class="gbtn sm" data-b="nudge" data-n="${esc(p.name)}">${ms('campaign', 14)} Nudge</button>` : ''}<b class="bd-pts">${p.pts.toLocaleString()}</b></div>`; }).join('');
  const gl = S.groups.map(g => { let pts = 0; try { g.members.forEach(m => { const x = st[bdKey(g, m.id)]; if (x) pts += x.pts; }); } catch (e) { } let sq = false; try { sq = g.expenses.filter(e => !e.settle).length >= 2 && !settlePlan(g).length; } catch (e) { } return { g, pts, sq }; }).sort((a, b) => b.pts - a.pts);
  const league = isPro() ? gl.map((x, i) => `<div class="bd-row"><span class="bd-rk">${i + 1}</span>${badge(x.g, 30)}<div class="grow"><b>${esc(x.g.name)}</b><div class="faint">${x.g.members.length} people${x.sq ? ' · Square' : ''}</div></div><b class="bd-pts">${x.pts.toLocaleString()}</b></div>`).join('') || '<div class="faint">No groups yet.</div>'
    : `<div class="bd-lock"><div class="bd-blur">${gl.slice(0, 3).map((x, i) => `<div class="bd-row"><span class="bd-rk">${i + 1}</span>${badge(x.g, 30)}<div class="grow"><b>${esc(x.g.name)}</b></div><b class="bd-pts">${x.pts}</b></div>`).join('') || '<div class="bd-row"><b>Lake trip</b></div><div class="bd-row"><b>Flat 4B</b></div>'}</div><div class="bd-cta"><button class="gbtn pro" data-b="league">${ms('lock', 16)} Unlock with Pro</button></div></div>`;
  const shelf = [-1, -2, -3].map(o => { const [a, b] = bdMonth(o), s = Object.values(bdStats(a, b)).sort((x, y) => y.pts - x.pts)[0]; return `<div class="bd-tro">${ms('emoji_events', 22)}<div class="grow"><b>${new Date(a).toLocaleString(undefined, { month: 'long', year: 'numeric' })}</b><div class="faint">${s && s.pts ? `${esc(s.name)} · ${s.pts.toLocaleString()} points` : 'No champion yet'}</div></div></div>`; }).join('');
  const trophies = isMax() ? shelf : `<div class="bd-lock"><div class="bd-blur">${shelf}</div><div class="bd-cta"><button class="gbtn pro" data-b="trophies">${ms('lock', 16)} Unlock with Max</button></div></div>`;
  const quest = q => { const done = !!S.quests.done[q[0]], ready = q[4] >= q[3]; return `<div class="bd-q"><span class="bd-qi">${ms(q[1], 20)}</span><div class="grow"><b>${q[2]}</b><div class="bd-bar"><i style="width:${Math.round(q[4] / q[3] * 100)}%"></i></div></div>${done ? `<span class="bd-done">${ms('check_circle', 18)} Done</span>` : ready ? `<button class="gbtn pro sm" data-b="claim" data-q="${q[0]}">Claim +${q[5]}</button>` : `<span class="faint">${q[4]}/${q[3]} · +${q[5]} XP</span>`}</div>`; };
  const month = new Date(f0).toLocaleString(undefined, { month: 'long' });
  return bar('Leaderboard', false, '') + body(`${wide() ? '' : large('Leaderboard')}
  <div class="card bd-you"><div class="bd-lvl">${ms('military_tech' in ICONS ? 'military_tech' : 'emoji_events', 30)}<div class="grow"><div class="faint">Level ${mine.lv + 1}</div><b class="bd-lname">${mine.name}</b></div><div class="bd-streak" title="Weeks in a row with something logged or settled">${ms('local_fire_department', 20)}<b>${streak}</b><span>wk streak</span></div></div>
    <div class="bd-bar big"><i style="width:${mine.pct}%"></i></div><div class="faint" style="margin-top:6px">${mine.nxt ? `${mine.xp} XP · ${mine.nxt[0] - mine.xp} to ${mine.nxt[1]}` : `${mine.xp} XP · top level`}</div></div>
  <div class="seg bd-seg" role="group"><button data-b="tab" data-t="friends" aria-pressed="${bdTab === 'friends'}">Friends</button><button data-b="tab" data-t="groups" aria-pressed="${bdTab === 'groups'}">${isPro() ? '' : ms('lock', 13)} Groups</button></div>
  ${bdTab === 'groups' ? `<div class="card" style="margin-top:12px"><div class="bd-h">Group league · ${month}</div>${league}</div>` : `<div class="bd-sub">${month}: who is keeping things square</div>${bdPodium(list, sample)}${sample ? '' : `<div class="card" style="margin-top:14px">${rows}</div>`}`}
  <div class="card" style="margin-top:14px"><div class="bd-h">This week’s quests</div>${qs.map(quest).join('')}</div>
  <div class="bd-play"><button class="card bd-tile" data-b="roulette"><span class="bd-qi">${ms('shuffle', 22)}</span><b>Who pays?</b><span class="faint">A fair spin that favours whoever has paid least</span></button><button class="card bd-tile" data-b="nudge"><span class="bd-qi">${ms('campaign', 22)}</span><b>Nudge writer</b><span class="faint">The right words for asking for money back</span></button></div>
  <div class="card" style="margin-top:14px"><div class="bd-h">Trophy shelf</div>${trophies}</div>
  <div class="card faint" style="margin-top:14px;font-size:13px">${ms('bolt', 14)} How points work: 10 for each expense you log, 30 for each payment, 100 when a group is fully square. Quests add XP. Everything is worked out on your device.</div>`);
}

function bdRoulette() {
  const gs = S.groups.filter(g => g.members.length > 1); if (!gs.length) { say('Make a group first, then Owestar can pick who pays.'); return; }
  window.bdRl = window.bdRl || { gid: gs[0].id, res: null };
  wowOpen(() => { const R = window.bdRl, g = gs.find(x => x.id === R.gid) || gs[0];
    return wowModal('Who pays?', `${wowHead('shuffle', 'Who pays?')}<div class="mbd" style="text-align:center"><div class="bd-chips">${gs.map(x => `<button class="chip" data-b="rlg" data-g="${x.id}" aria-pressed="${x.id === g.id}">${esc(x.name)}</button>`).join('')}</div>
      <div class="bd-slot" id="bd-spin">${R.res ? esc(R.res.name) : '?'}</div><div class="muted" style="min-height:44px;margin:6px 0 12px">${R.res ? esc(R.res.why) : 'Everyone has a chance, but whoever has covered the least has the best odds.'}</div>
      <button class="gbtn pro" data-b="spin" style="min-height:46px;width:100%">${ms('shuffle', 18)} ${R.res ? 'Spin again' : 'Spin'}</button></div>`, 420); });
}
function bdSpin() {
  const R = window.bdRl, g = S.groups.find(x => x.id === R.gid); if (!g) return; const paid = {}, due = {};
  g.members.forEach(m => { paid[m.id] = 0; due[m.id] = 0; });
  g.expenses.forEach(e => { if (e.settle) return; Object.entries(payersOf(e)).forEach(([id, a]) => { if (id in paid) paid[id] += a; }); g.members.forEach(m => { due[m.id] += share(e, m.id); }); });
  const w = g.members.map(m => ({ m, d: due[m.id] - paid[m.id] })), tot = w.reduce((s, x) => s + Math.max(x.d, 0) + 100, 0); let r = Math.random() * tot, pick = w[0];
  for (const x of w) { r -= Math.max(x.d, 0) + 100; if (r <= 0) { pick = x; break; } }
  const nm = pick.m.id === me(g) ? 'You' : pick.m.name, cur = g.cur, why = pick.d > 100 ? `${nm === 'You' ? 'You are' : nm + ' is'} ${formatMoney(pick.d, cur)} behind on paying ${nm === 'You' ? 'your' : 'their'} share, so the spin leaned that way.` : 'Everyone is about even, so this one was a straight coin flip.';
  const el = document.getElementById('bd-spin'), names = g.members.map(m => m.id === me(g) ? 'You' : m.name), calm = matchMedia('(prefers-reduced-motion: reduce)').matches || S.settings.calm; let i = 0, t = 0;
  const done = () => { R.res = { name: nm, why }; try { haptic('success'); } catch (e) { } render(); if (!calm && typeof burst === 'function') { const b = document.getElementById('bd-spin'); if (b) { const q = b.getBoundingClientRect(); burst('add', q.left + q.width / 2, q.top + q.height / 2); } } };
  if (calm || !el) return done();
  const step = () => { t += 1; i = (i + 1) % names.length; el.textContent = names[i]; try { haptic('tick'); } catch (e) { } if (t < 16) setTimeout(step, 60 + t * t * 1.6); else done(); }; step();
}
function bdNudge(name) {
  const cand = S.friends.map(f => { const b = friendBal(f), e = Object.entries(b.tot).find(([, v]) => v > 0); return { f, cur: e && e[0], v: e ? e[1] : 0 }; }), owing = cand.filter(c => c.v > 0);
  if (!cand.length) { say('Add a friend first, then you can nudge them.'); return; }
  window.bdNg = { who: (cand.find(c => c.f.name === name) || owing[0] || cand[0]).f.name, tone: 'gentle', txt: '' };
  wowOpen(() => { const N = window.bdNg, c = cand.find(x => x.f.name === N.who) || cand[0], amt = c.v ? formatMoney(c.v, c.cur) : 'what we split', g = S.groups.find(g => g.members.some(m => m.name.toLowerCase() === c.f.name.toLowerCase())), txt = N.txt || bdTone(N.tone, c.f.name, amt, g ? g.name : 'our group');
    return wowModal('Nudge writer', `${wowHead('campaign', 'Nudge writer')}<div class="mbd"><div class="bd-chips">${cand.map(x => `<button class="chip" data-b="ngw" data-n="${esc(x.f.name)}" aria-pressed="${x.f.name === c.f.name}">${esc(x.f.name)}</button>`).join('')}</div>
      <div class="bd-chips">${BD_TONES.map(t => `<button class="chip" data-b="ngt" data-t="${t[0]}" aria-pressed="${N.tone === t[0]}">${!t[2] || isPro() ? '' : ms('lock', 12)} ${t[1]}</button>`).join('')}</div>
      <textarea id="bd-msg" class="field" rows="5" style="width:100%;margin-top:8px">${esc(txt)}</textarea>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="gbtn pro" data-b="ngcopy" style="flex:1;min-height:44px">${ms('content_copy', 16)} Copy</button><button class="gbtn" data-b="ngshare" style="flex:1;min-height:44px">${ms('ios_share', 16)} Share</button></div></div>`, 440); });
}
window.addEventListener('click', e => {
  const hb = e.target.closest && e.target.closest('[data-w=board]'); if (hb) { e.preventDefault(); e.stopImmediatePropagation(); modal = null; go({ v: 'board' }); return; }
  const b = e.target.closest && e.target.closest('[data-b]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const k = b.dataset.b;
  if (k === 'tab') { if (b.dataset.t === 'groups' && !isPro()) { needPro('groupleague'); return; } bdTab = b.dataset.t; return render(); }
  if (k === 'league') { needPro('groupleague'); return; } if (k === 'trophies') { needPro('trophies'); return; }
  if (k === 'claim') { const q = bdQuests().find(x => x[0] === b.dataset.q); if (q && q[4] >= q[3] && !S.quests.done[q[0]]) { S.quests.done[q[0]] = 1; S.xpBonus = (S.xpBonus || 0) + q[5]; save(); try { haptic('success'); } catch (x) { } if (typeof burst === 'function') { const r = b.getBoundingClientRect(); burst('settle', r.left + r.width / 2, r.top); } say(`+${q[5]} XP. Nice.`); render(); } return; }
  if (k === 'roulette') return bdRoulette(); if (k === 'rlg') { window.bdRl = { gid: b.dataset.g, res: null }; return render(); } if (k === 'spin') return bdSpin();
  if (k === 'nudge') return bdNudge(b.dataset.n);
  if (k === 'ngw') { window.bdNg.who = b.dataset.n; window.bdNg.txt = ''; return render(); }
  if (k === 'ngt') { const t = BD_TONES.find(x => x[0] === b.dataset.t); if (t[2] && !isPro()) { needPro('tones'); return; } window.bdNg.tone = t[0]; window.bdNg.txt = ''; return render(); }
  const ta = document.getElementById('bd-msg'), txt = ta ? ta.value : '';
  if (k === 'ngcopy') { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => say('Copied. Paste it into your chat.'), () => { ta.select(); say('Select and copy the text.'); }); }
  if (k === 'ngshare') { if (navigator.share) navigator.share({ text: txt }).catch(() => { }); else (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.resolve()).then(() => say('Copied. Paste it into your chat.')); }
}, true);
{ const _r = render; render = function () { const r = _r.apply(this, arguments); if (route.v === 'board') { const lb = document.getElementById('lb'); if (lb && !lb.classList.contains('on')) { const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || S.settings.calm; setTimeout(() => { lb.classList.add('on'); lb.querySelectorAll('.lb-pts').forEach(el => { const to = +el.dataset.to, t0 = performance.now(), d = calm ? 1 : 1200, delay = calm ? 0 : 700; const tick = t => { const k = Math.min(1, Math.max(0, (t - t0 - delay) / d)); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString() + ' pts'; if (k < 1 && document.body.contains(el)) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }, 40); } } return r; }; }
document.head.insertAdjacentHTML('beforeend', `<style id="board-css">
.bd-you{margin-bottom:12px}.bd-lvl{display:flex;gap:12px;align-items:center;margin-bottom:10px;color:var(--p-ink,var(--p))}.bd-lname{font-size:20px;letter-spacing:-.01em;color:var(--t1)}
.bd-streak{display:flex;align-items:center;gap:4px;padding:6px 10px;border-radius:99px;background:color-mix(in srgb,#FF8A3D 16%,transparent);color:#C2500A;font-size:13px}.bd-streak b{font-size:16px}.bd-streak span:last-child{font-size:12px;font-weight:600}
.bd-bar{height:8px;border-radius:99px;background:var(--s3);overflow:hidden;margin-top:6px}.bd-bar.big{height:10px}.bd-bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--p),var(--g1,var(--p)));transition:width .6s var(--spring,ease)}
.bd-seg{width:100%;display:flex}.bd-seg button{flex:1}.bd-sub{text-align:center;font-weight:700;margin:14px 0 4px}.bd-h{font-weight:700;margin-bottom:8px}
.bd-row{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}.bd-row:last-child{border:0}.bd-row.me{background:linear-gradient(90deg,var(--p-soft),transparent);margin:0 -8px;padding-left:8px;padding-right:8px;border-radius:12px}
.bd-rk{width:22px;text-align:center;font-weight:700;color:var(--t3)}.bd-pts{font-variant-numeric:tabular-nums}
.bd-q{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}.bd-q:last-child{border:0}.bd-qi{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--p-soft);color:var(--p-ink,var(--p));flex:none}
.bd-done{display:flex;gap:4px;align-items:center;color:#16794A;font-weight:700;font-size:13px}
.bd-play{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}.bd-tile{display:flex;flex-direction:column;gap:6px;align-items:flex-start;text-align:left;cursor:pointer;margin:0}.bd-tile .faint{font-size:13px}
.bd-tro{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line);color:#B8860B}.bd-tro:last-child{border:0}.bd-tro b{color:var(--t1)}
.bd-lock{position:relative;overflow:hidden}.bd-blur{filter:blur(6px);opacity:.55;pointer-events:none}.bd-cta{position:absolute;inset:0;display:grid;place-items:center}
.bd-chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-bottom:12px}.bd-slot{font-size:34px;font-weight:800;letter-spacing:-.02em;padding:22px 10px;border-radius:18px;background:var(--p-soft);color:var(--p-ink,var(--p));margin:6px 0}
@media (max-width:420px){.bd-play{grid-template-columns:1fr}}
</style>`);
