/* "Pick your own items": after scanning a receipt, send one link. Everyone opens it on their phone (no app,
   no account), taps what they had, and the split on this screen fills itself in live.
   The receipt and the picks travel end-to-end encrypted through the same server as Messages, and expire in 3 days. */

const CLAIM_TTL = 3 * 864e5;
const siteBase = () => (S.settings.shareBase || (OWESTAR_SITE + '/view')).replace(/\/view(\.html)?([#?].*)?$/, '').replace(/[#?].*$/, '').replace(/\/+$/, '');
const claimServer = () => (S.settings.chatServer || (S.sync && S.sync.server) || (typeof OWESTAR_SERVER !== 'undefined' && OWESTAR_SERVER) || '').replace(/\/+$/, '');

async function startClaim() {
  if (!SC || !SC.result) return;
  const srv = claimServer();
  if (!srv) { say('Set up Messages first (Settings → Messages). Item picking uses the same server.'); return; }
  const g = S.groups.find(x => x.id === SC.g), r = SC.result;
  const secret = bytesToB64u(crypto.getRandomValues(new Uint8Array(24)));
  const C = SC.claim = { id: 'claim_' + uid(), secret, srv, room: await roomOf(secret), picks: {}, state: 'connecting', posted: false };
  const blob = bytesToB64u(new TextEncoder().encode(JSON.stringify({ s: srv, k: secret, m: r.merchant || '' })));
  C.link = `${siteBase()}/claim#${blob}`;
  C.setup = { k: 'claimset', v: 1, merchant: r.merchant || 'The bill', cur: g.cur || '$', from: myName() || 'A friend',
    items: r.items.filter(it => it.price > 0).map((it, i) => ({ i: r.items.indexOf(it), n: it.name, p: it.price })),
    tax: r.tax, tip: r.tip, fees: r.fees, discount: r.discount, total: r.total || 0, people: g.members.map(m => m.id === me(g) ? (myName() || 'You') : m.name) };
  claimConnect(C);
  render();
}
function claimConnect(C) {
  const ws = new WebSocket(C.srv.replace(/^http/, 'ws') + `/r/${C.room}/ws`); C.ws = ws;
  ws.onopen = async () => {
    C.state = 'open';
    ws.send(JSON.stringify({ t: 'hello', dev: S.devId, v: APP_VERSION, since: 0 }));
    if (!C.posted) { C.posted = true; const sealed = await seal(C, C.setup); ws.send(JSON.stringify({ t: 'msg', id: uid() + uid(), ttl: CLAIM_TTL, ...sealed })); }
    if (route.v === 'scan') render();
  };
  ws.onmessage = async e => {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    const rows = m.t === 'hist' ? m.msgs : m.t === 'msg' ? [m] : [];
    let changed = false;
    for (const r of rows) { let p; try { p = await open_(C, r.iv, r.c); } catch (x) { continue; } if (p.k === 'claimpick' && p.name) { const k = String(p.name).toLowerCase(); if (!C.picks[k] || C.picks[k].ts <= r.ts) { C.picks[k] = { name: String(p.name).slice(0, 40), picks: (p.picks || []).map(Number), ts: r.ts }; changed = true; } } }
    if (changed) { applyClaims(C); if (route.v === 'scan') render(); }
  };
  ws.onclose = () => { C.state = 'closed'; if (SC && SC.claim === C && !C.done) setTimeout(() => SC && SC.claim === C && claimConnect(C), 3000); };
}
// Who matches which group member: exact name first, then first-name match.
function claimMember(g, nm) {
  const n = nm.trim().toLowerCase(), meName = (myName() || '').toLowerCase();
  if (n && n === meName) return me(g);
  const m = g.members.find(x => x.name.toLowerCase() === n) || g.members.find(x => x.name.toLowerCase().split(' ')[0] === n.split(' ')[0]);
  return m ? m.id : null;
}
function applyClaims(C) {
  if (!SC || !SC.result) return;
  const g = S.groups.find(x => x.id === SC.g), r = SC.result, byItem = {};
  Object.values(C.picks).forEach(p => { const id = claimMember(g, p.name); if (!id) return; p.picks.forEach(i => { (byItem[i] = byItem[i] || new Set()).add(id); }); });
  r.items.forEach((it, i) => { if (byItem[i] && byItem[i].size) it.who = [...byItem[i]]; });
  const n = Object.keys(C.picks).length; SC.note = `${n} ${n === 1 ? 'person has' : 'people have'} picked their items. Items nobody picked stay shared by everyone.`;
}
function claimCard(g) {
  const C = SC.claim;
  if (!C) return `<div class="card claimcta"><div class="row" style="gap:12px;align-items:flex-start">${ms('ads_click', 22)}<div class="grow"><b>Let everyone pick their own</b><div class="muted" style="margin-top:2px">Send one link. Each person taps what they had on their phone, no app needed, and the split fills in here.</div></div><button class="gbtn pro sm" data-a="scclaim">${ms('link')} Get link</button></div></div>`;
  const who = Object.values(C.picks), matched = who.map(p => [p, claimMember(g, p.name)]);
  return `<div class="card claimcta on"><div class="row" style="gap:12px;align-items:flex-start">${ms('ads_click', 22)}<div class="grow"><b>${who.length ? `${who.length} of ${g.members.length} have picked` : 'Waiting for picks…'}</b><div class="muted" style="margin-top:2px">${C.state === 'open' ? 'Live. Picks show up here as people tap.' : 'Connecting…'} The link works for 3 days.</div></div></div>
    <div class="claimlink"><input class="field" readonly value="${esc(C.link)}" aria-label="Item picking link" onclick="this.select()"><button class="gbtn sm" data-a="scclaimcopy">${ms('content_copy')} Copy</button>${chatFor(g.id) ? `<button class="gbtn sm" data-a="scclaimchat">${ms('chat_bubble')} Send to chat</button>` : ''}</div>
    ${who.length ? `<div class="claimwho">${matched.map(([p, id]) => `<span class="cw ${id ? '' : 'unk'}" title="${id ? '' : 'Not in this group'}">${av(p.name, 1)}${esc(p.name)} · ${p.picks.length} item${p.picks.length === 1 ? '' : 's'}${id ? '' : ' · not in group'}</span>`).join('')}</div>` : ''}</div>`;
}
function claimClose() { const C = SC && SC.claim; if (C) { C.done = true; try { C.ws && C.ws.close(); } catch (e) { /* closed */ } } }
