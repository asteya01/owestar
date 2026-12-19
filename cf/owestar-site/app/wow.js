/* wow.js: reasons to switch from Splitwise.
   1. Import from Splitwise: a proper guided importer (several files at once, or a sample), on Home, in the demo finale and in Settings.
   2. See the magic: 12 IOUs become 3 payments, drawn before and after.
   3. Badges and streaks.            4. Who carries the group (paid vs fair share).
   5. A shareable recap picture.     6. Vibes: full looks (glow, tinted surfaces, gradient buttons).
   7. In-app dropdowns: <select> menus open inside the app, in the app's own theme, never as a floating OS box.
   Actions use data-w (not data-a) so nothing here can collide with the app's own click handling. */

const WOW = { mg: 0, cg: 0, drag: false };

// ---------------------------------------------------------------- styles
(function () {
  const s = document.createElement('style'); s.id = 'wow-css';
  s.textContent = `
.wowp{max-width:460px}
.wowp .mbd{padding-top:4px}
.wow-lede{color:var(--t2,#555);margin:0 0 14px;font-size:14.5px;line-height:1.45}
.wow-steps{display:grid;gap:8px;margin:0 0 14px;padding:0;list-style:none}
.wow-steps li{display:flex;gap:12px;align-items:flex-start;padding:11px 12px;border:1px solid var(--line,#ddd);border-radius:12px;background:var(--s1,#fff);font-size:14px;line-height:1.4;color:var(--t1,#111)}
.wow-steps li b.n{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12.5px;background:var(--p-soft,#eee);color:var(--p-ink,#333)}
.wow-steps li small{display:block;color:var(--t3,#888);font-size:12.5px;margin-top:2px}
.wow-drop{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;border:1.5px dashed var(--line2,#ccc);border-radius:14px;padding:20px 14px;background:var(--s2,#f3f3f3);cursor:pointer;transition:border-color .2s,background .2s,transform .35s var(--spring,ease)}
.wow-drop:hover,.wow-drop.over{border-color:var(--p);background:var(--p-soft,#eee)}
.wow-drop.over{transform:scale(1.015)}
.wow-drop .ms{font-size:28px;color:var(--p)}
.wow-drop b{font-size:15px;color:var(--t1)}.wow-drop span.s{font-size:12.5px;color:var(--t3)}
.wow-or{display:flex;align-items:center;gap:10px;margin:12px 0;color:var(--t3,#888);font-size:12.5px}
.wow-or:before,.wow-or:after{content:"";flex:1;height:1px;background:var(--line,#ddd)}
.wow-keep{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;color:var(--t3,#888);font-size:12.5px}
.wow-keep span{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;background:var(--s2,#f3f3f3)}
.wow-keep .ms{font-size:14px;color:var(--pos,#16794A)}
.wow-chips{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}
.wow-chips .chip{padding:4px 12px}
.wow-svg{width:100%;height:auto;display:block;margin:2px 0 4px}
.wow-svg text{font-family:inherit}
.wow-edge{stroke-dasharray:220;stroke-dashoffset:220;animation:wowdraw .8s var(--settle,ease) forwards;animation-delay:var(--d,0s)}
@keyframes wowdraw{to{stroke-dashoffset:0}}
.wow-node{animation:wowpop .5s var(--spring,ease) both;animation-delay:var(--d,0s);transform-box:fill-box;transform-origin:center}
@keyframes wowpop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
.wow-count{display:flex;align-items:center;justify-content:center;gap:16px;margin:2px 0 6px}
.wow-count>div{text-align:center}.wow-count b{display:block;font-size:52px;font-weight:600;letter-spacing:-.045em;line-height:1;font-variant-numeric:tabular-nums;color:var(--t3,#888)}
.wow-count .g b{color:var(--p)}.wow-count span{font-size:12.5px;color:var(--t3,#888)}.wow-count i{font-style:normal;font-size:26px;color:var(--t3,#888)}
.wow-cap{text-align:center;color:var(--t2,#555);font-size:14px;margin:0 0 12px;line-height:1.45}
.wow-cap b{color:var(--t1,#111)}
.wow-win{display:flex;align-items:center;gap:8px;justify-content:center;margin:0 0 12px;padding:8px 12px;border-radius:12px;background:var(--p-soft,#eee);color:var(--p-ink,#333);font-size:13.5px;font-weight:500}
.wow-badges{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px}
.wow-bd{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:14px 8px 12px;border:1px solid var(--line,#ddd);border-radius:14px;background:var(--s1,#fff)}
.wow-bd .ring{position:relative;width:54px;height:54px;display:grid;place-items:center}
.wow-bd .ring svg{position:absolute;inset:0;transform:rotate(-90deg)}
.wow-bd .ring .ms{font-size:24px;color:var(--t3,#999)}
.wow-bd b{font-size:13.5px;color:var(--t1)}.wow-bd small{font-size:12px;color:var(--t3,#888);line-height:1.3}
.wow-bd.on{background:linear-gradient(160deg,var(--p-soft,#eee),var(--s1,#fff))}.wow-bd.on .ring .ms{color:var(--p)}
.wow-bd:not(.on){opacity:.82}
.wow-streak{display:flex;align-items:center;gap:12px;padding:12px 14px;margin:0 0 12px;border-radius:14px;background:linear-gradient(135deg,var(--p),color-mix(in srgb,var(--p) 55%,#ff9a3d));color:#fff}
.wow-streak b{font-size:30px;letter-spacing:-.03em;line-height:1}.wow-streak span{font-size:13px;opacity:.92}
.wow-carry .cr{display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center;padding:8px 0}
.wow-carry .cr+.cr{border-top:1px solid var(--line,#eee)}
.wow-carry .bars2{grid-column:2;display:grid;gap:3px}
.wow-carry .b2{height:7px;border-radius:9px;background:var(--p);transform-origin:left;animation:wowgrow .7s var(--settle,ease) both}
.wow-carry .b2.fair{background:var(--line2,#ccc);height:5px}
@keyframes wowgrow{from{transform:scaleX(0)}}
.wow-carry .who{font-weight:600;font-size:14px}.wow-carry .amt2{font-size:12.5px;color:var(--t3,#888);text-align:right}
.wow-carry .pill2{font-size:11.5px;padding:2px 8px;border-radius:99px;background:var(--p-soft,#eee);color:var(--p-ink,#333);margin-left:6px;font-weight:500}
.wow-recap img{width:100%;height:auto;border-radius:14px;display:block;box-shadow:0 18px 40px -18px #0008}
.wow-vibes{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 10px;margin:0 -2px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch}
.wow-v{position:relative;flex:none;width:104px;scroll-snap-align:start;text-align:left;border:2px solid transparent;border-radius:16px;padding:0;background:none;cursor:pointer;color:var(--t1)}
.wow-v .pv{display:block;height:84px;border-radius:14px;border:1px solid var(--line,#ddd);position:relative;overflow:hidden;background:radial-gradient(90% 70% at 10% 0,color-mix(in srgb,var(--vg1) 40%,transparent),transparent 70%),radial-gradient(80% 60% at 100% 0,color-mix(in srgb,var(--vg2) 34%,transparent),transparent 70%),var(--vb)}
.wow-v .pv i{position:absolute;left:10px;right:10px;border-radius:7px;background:var(--vs)}
.wow-v .pv i:nth-child(1){top:30px;height:14px}.wow-v .pv i:nth-child(2){top:50px;height:14px;right:34px}
.wow-v .pv em{position:absolute;right:10px;bottom:10px;width:18px;height:18px;border-radius:50%;background:var(--vp);box-shadow:0 4px 10px -3px var(--vp)}
.wow-v .pv u{position:absolute;left:10px;top:10px;width:34px;height:8px;border-radius:9px;background:var(--vp);opacity:.9;text-decoration:none}
.wow-v b{display:flex;align-items:center;gap:6px;font-size:12.5px;margin:6px 4px 0;font-weight:600}
.wow-v b small{font-size:10.5px;padding:1px 6px;border-radius:99px;background:var(--p-soft,#eee);color:var(--p-ink,#333);font-weight:600}
.wow-v.on{border-color:var(--p)}
.wow-v:focus-visible{outline:2px solid var(--p);outline-offset:2px}
/* vibes: glow, tinted surfaces, gradient buttons */
#app[class*="vibe-"]{background:radial-gradient(90% 40% at 8% -6%,color-mix(in srgb,var(--vg1) 24%,transparent),transparent 70%),radial-gradient(80% 36% at 104% 0,color-mix(in srgb,var(--vg2) 20%,transparent),transparent 72%),var(--bg)}
#app[class*="vibe-"] .gbtn.pro,#app[class*="vibe-"] .qa.on{background:linear-gradient(135deg,var(--p),color-mix(in srgb,var(--p) 52%,var(--vg2)));color:#fff;border-color:transparent}
#app[class*="vibe-"] .qacts .qa{background:linear-gradient(180deg,color-mix(in srgb,var(--p) 7%,var(--s1)),var(--s1));border-color:color-mix(in srgb,var(--p) 16%,var(--line))}
#app[class*="vibe-"] .card,#app[class*="vibe-"] .stat{border-color:color-mix(in srgb,var(--p) 12%,var(--line))}
#app[class*="vibe-"] .qhero{background:linear-gradient(120deg,var(--t1) 30%,color-mix(in srgb,var(--p) 75%,var(--t1)));-webkit-background-clip:text;background-clip:text;color:transparent}
#app[class*="vibe-"] .qhero .cents{-webkit-text-fill-color:var(--t2)}
/* in-app dropdown */
.wsel{position:fixed;z-index:99999;min-width:140px;max-height:min(320px,60vh);overflow:auto;padding:6px;border-radius:14px;background:var(--s1,#fff);color:var(--t1,#111);border:1px solid var(--line2,#ddd);box-shadow:0 22px 50px -16px #000a,0 2px 0 var(--line,#eee);font:500 14px/1.3 "DM Sans",system-ui,sans-serif;animation:wselin .22s var(--spring,ease) both;transform-origin:var(--ox,50%) var(--oy,0)}
@keyframes wselin{from{opacity:0;transform:scale(.94) translateY(-4px)}}
.wsel.dk{background:rgba(18,18,26,.96);color:#fff;border-color:rgba(255,255,255,.18);backdrop-filter:blur(18px)}
.wsel button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 10px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer;min-height:38px}
.wsel button:hover,.wsel button.hi{background:var(--p-soft,rgba(120,120,255,.15))}
.wsel.dk button:hover,.wsel.dk button.hi{background:rgba(255,255,255,.12)}
.wsel button .ck{width:18px;flex:none;color:var(--p,#7c5cff);font-size:16px}
.wsel button[aria-selected=true]{font-weight:700}
@media (prefers-reduced-motion:reduce){.wsel,.wow-edge,.wow-node,.wow-carry .b2{animation:none!important;stroke-dashoffset:0}}
`;
  document.head.appendChild(s);
})();

// ---------------------------------------------------------------- shared bits
Object.assign(PRO_WHY, {
  'Vibes': ['Pick a Vibe', 'Sunset Pop, Berry Cream, Ocean Glass and Neon Arcade are full looks with glow and tinted surfaces. They come with Pro.', 'palette', 'pro'],
  'Vibes Max': ['Max Vibes', 'Gold Leaf and Aurora Borealis are Max-only looks.', 'palette', 'max'],
});
const wowModal = (label, body, w) => `<div class="modal wowm" data-a="closemodal"><div class="mpanel wowp" role="dialog" aria-label="${esc(label)}"${w ? ` style="max-width:${w}px"` : ''}>${body}</div></div>`;
const wowHead = (icon, title) => `<div class="mhd">${ms(icon, 20)}<b class="grow">${esc(title)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>`;
function wowOpen(html) { modal = { kind: 'html', html }; render(); }
const wowLive = () => !(typeof DEMO !== 'undefined' && DEMO.on) && !S.demoMode;
const wowExps = g => g.expenses.filter(e => !e.settle);

// ---------------------------------------------------------------- 1. import from Splitwise
const WOW_SAMPLE = `Date,Description,Category,Cost,Currency,Maya,Leo,You
2026-11-02,Beach house,Rent,600.00,USD,400.00,-200.00,-200.00
2026-11-02,Groceries,Groceries,90.00,USD,-30.00,60.00,-30.00
2026-11-03,Dinner at Marlo's,Dining out,132.00,USD,-44.00,-44.00,88.00
2026-11-04,Gas,Gas/fuel,48.00,USD,-16.00,-16.00,32.00
2026-11-05,Kayak rental,Entertainment,75.00,USD,-25.00,50.00,-25.00
2026-11-06,Payment,Payment,100.00,USD,-100.00,100.00,0.00
`;
function wowImportOpen() {
  wowOpen(() => wowModal('Import from Splitwise', `${wowHead('swap_horiz', 'Bring your groups from Splitwise')}
    <div class="mbd">
      <p class="wow-lede">Every balance comes across to the cent, with the people, dates and categories. About a minute, and Splitwise keeps your original.</p>
      <ol class="wow-steps">
        <li><b class="n">1</b><div>In Splitwise on the web, open a group and choose <b>Export as spreadsheet</b>.<small>Do it for each group you want. Splitwise gives you a .csv file.</small></div></li>
        <li><b class="n">2</b><div>Drop the file or files here.<small>Several at once is fine.</small></div></li>
        <li><b class="n">3</b><div>Tell Owestar which person is you.<small>That's it. Your friends can join with a link.</small></div></li>
      </ol>
      <label class="wow-drop${WOW.drag ? ' over' : ''}" id="wow-drop" tabindex="0">${ms('upload_file', 28)}<b>Choose your Splitwise file</b><span class="s">or drag it onto this box</span><input type="file" id="wow-file" accept=".csv,text/csv" multiple hidden></label>
      <div class="wow-or">no export handy?</div>
      <button class="gbtn wide-btn" data-w="swsample" style="width:100%">${ms('auto_awesome', 18)} Try it with a sample trip</button>
      <div class="wow-keep"><span>${ms('check', 14)} Balances match to the cent</span><span>${ms('check', 14)} Payments kept</span><span>${ms('check', 14)} Nothing leaves your device</span></div>
    </div>`));
}
function wowImportRun(files) {
  const list = [...files]; let groups = 0, exps = 0, last = null;
  const finish = () => { if (!groups) return render(); S.welcomed = true; save(); go({ v: 'group', g: last }); say(`Imported ${exps} expense${exps === 1 ? '' : 's'} into ${groups} group${groups === 1 ? '' : 's'}`); try { burst('settle', innerWidth / 2, innerHeight / 3); } catch (e) {} };
  const next = async () => {
    const f = list.shift(); if (!f) return finish();
    try {
      const text = typeof f.text === 'function' ? await f.text() : f.body, nm = String(f.name || '').replace(/\.csv$/i, '').replace(/[_-]+/g, ' ').replace(/\s*\d{4}.*$/, '').trim();
      const { g, n, skipped } = importSplitwise(text, nm || undefined);
      modal = null;
      sheet = { title: `Which one is you in “${g.name}”?`, head: `<div class="faint" style="padding:0 18px 8px">${n} expense${n === 1 ? '' : 's'}${skipped ? `, ${skipped} rows skipped` : ''}</div>`, opts: g.members.map(m => ({ html: `${av(m.name, 1)}<span>${esc(m.name)}</span>`, fn: () => { claimMe(g, m.id); S.groups.unshift(g); syncFriends(); groups++; exps += n; last = g.id; save(); setTimeout(next); } })) };
      render();
    } catch (e) { say(e.message || 'That file did not work.'); setTimeout(next); }
  };
  next();
}

// ---------------------------------------------------------------- 2. see the magic
function wowRaw(g) {
  let n = 0; const pairs = new Set();
  for (const e of wowExps(g)) {
    let sh; try { sh = splitAmount(e.amount, e.type, e.values); } catch (x) { continue; }
    const pay = Object.keys(payersOf(e));
    for (const k in sh) { if (!sh[k]) continue; for (const p of pay) { if (p === k) continue; n++; pairs.add(k < p ? k + '|' + p : p + '|' + k); } }
  }
  return { n, pairs: [...pairs].map(s => s.split('|')) };
}
function wowMagicGraph(g, plan, raw) {
  const nodes = g.members.slice(0, 8), N = nodes.length, R = 62;
  const at = (i, cx) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [cx + R * Math.cos(a), 100 + R * Math.sin(a)]; };
  const idx = {}; nodes.forEach((m, i) => (idx[m.id] = i));
  const L = (id) => at(idx[id], 100), Rr = (id) => at(idx[id], 300);
  const left = raw.pairs.filter(([a, b]) => a in idx && b in idx).map(([a, b]) => { const p = L(a), q = L(b); return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="currentColor" stroke-opacity=".38" stroke-width="1.3"/>`; }).join('');
  const right = plan.filter(t => t.from in idx && t.to in idx).map((t, i) => {
    const p = Rr(t.from), q = Rr(t.to), dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const x1 = p[0] + ux * 16, y1 = p[1] + uy * 16, x2 = q[0] - ux * 19, y2 = q[1] - uy * 19, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    return `<g><line class="wow-edge" style="--d:${(.35 + i * .14).toFixed(2)}s" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--p)" stroke-width="2.4" stroke-linecap="round" marker-end="url(#wowar)"/><text class="wow-node" style="--d:${(.7 + i * .14).toFixed(2)}s" x="${mx.toFixed(1)}" y="${(my - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--t1)" stroke="var(--bg)" stroke-width="3" paint-order="stroke">${esc(formatMoney(t.amount, g.cur))}</text></g>`;
  }).join('');
  const dots = cx => nodes.map((m, i) => { const [x, y] = at(i, cx); return `<g class="wow-node" style="--d:${(i * .05).toFixed(2)}s"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="14" fill="${avColor(m.name)}" stroke="var(--s1)" stroke-width="2"/><text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${esc((m.name || '?').trim().charAt(0).toUpperCase())}</text></g>`; }).join('');
  return `<svg class="wow-svg" viewBox="0 0 400 200" role="img" aria-label="${raw.n} IOUs become ${plan.length} payments" style="color:var(--t3,#888)"><defs><marker id="wowar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1 9 5 1 9z" fill="var(--p)"/></marker></defs>${left}${dots(100)}<path d="M180 100h40m-8-8 8 8-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${right}${dots(300)}</svg>`;
}
function wowMagicBody() {
  const gs = S.groups.filter(g => g.members.length > 1 && g.expenses.length);
  if (!gs.length) return `${wowHead('auto_awesome', 'See the magic')}<div class="mbd" style="text-align:center;padding:24px 8px">${typeof pip === 'function' ? pip(84, 'think') : ''}<p class="wow-lede" style="margin-top:12px">Add a couple of expenses to a group and I'll show you how few payments it takes to get everyone square.</p></div>`;
  if (WOW.mg >= gs.length) WOW.mg = 0;
  const g = gs[WOW.mg], raw = wowRaw(g), plan = simplifyDebts(netBalances(g));
  const allB = gs.reduce((a, x) => a + wowRaw(x).n, 0), allA = gs.reduce((a, x) => a + simplifyDebts(netBalances(x)).length, 0);
  const sq = !plan.length;
  return `${wowHead('auto_awesome', 'See the magic')}<div class="mbd">
    ${gs.length > 1 ? `<div class="wow-chips" role="group" aria-label="Group">${gs.map((x, i) => `<button class="chip" data-w="magicg" data-i="${i}" aria-pressed="${i === WOW.mg}">${esc(x.name)}</button>`).join('')}</div>` : ''}
    ${wowMagicGraph(g, plan, raw)}
    <div class="wow-count"><div><b>${raw.n}</b><span>IOU${raw.n === 1 ? '' : 's'} before</span></div><i>→</i><div class="g"><b>${plan.length}</b><span>payment${plan.length === 1 ? '' : 's'} with Owestar</span></div></div>
    <p class="wow-cap">${sq ? `<b>${esc(g.name)}</b> is all square. Nobody owes anybody.` : raw.n > plan.length ? `<b>${esc(g.name)}</b> settles in ${plan.length} payment${plan.length === 1 ? '' : 's'} instead of ${raw.n}.` : `<b>${esc(g.name)}</b> is already as simple as it gets.`}</p>
    ${allB - allA > 0 && gs.length > 1 ? `<div class="wow-win">${ms('bolt', 16)} Across everything you share: ${allB - allA} fewer payments</div>` : ''}
    <div class="actions" style="display:flex;gap:8px;flex-wrap:wrap"><button class="gbtn grow" data-w="grecap" data-id="${g.id}">${ms('ios_share', 18)} Share a recap</button><button class="gbtn pro grow" data-w="gosettle" data-id="${g.id}" ${plan.length ? '' : 'disabled'}>${ms('handshake', 18)} Settle up</button></div></div>`;
}
function wowMagic() { wowOpen(() => wowModal('See the magic', wowMagicBody(), 480)); }

// ---------------------------------------------------------------- 3. badges and streaks
function wowDays() {
  const days = new Set(); (S.groups || []).forEach(g => g.expenses.forEach(e => { const d = new Date(e.date); if (!isNaN(d)) days.add(d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate()); }));
  let streak = 0; const d = new Date(); const key = x => x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate();
  if (!days.has(key(d))) d.setDate(d.getDate() - 1);
  while (days.has(key(d))) { streak++; d.setDate(d.getDate() - 1); }
  return { streak, active: days.size };
}
function wowBadgeList() {
  const gs = S.groups || [], ex = gs.flatMap(g => wowExps(g)), st = gs.flatMap(g => g.expenses.filter(e => e.settle));
  const cur = new Set(gs.map(g => g.code || g.cur)), d = wowDays();
  const biggest = Math.max(0, ...gs.map(g => g.members.length)), longest = Math.max(0, ...gs.map(g => wowExps(g).length));
  return [
    ['first', 'receipt_long', 'First expense', 'Add your first expense', ex.length, 1],
    ['ten', 'bolt', 'Ten down', 'Add 10 expenses', ex.length, 10],
    ['fifty', 'celebration', 'Fifty strong', 'Add 50 expenses', ex.length, 50],
    ['square', 'handshake', 'Squared up', 'Settle a payment', st.length, 1],
    ['crew', 'groups', 'Full table', 'A group of 5 or more', biggest, 5],
    ['trip', 'flight', 'Trip pro', '10 expenses in one group', longest, 10],
    ['world', 'public', 'Globe trotter', 'Use 2 currencies', cur.size, 2],
    ['scan', 'document_scanner', 'Receipt hero', 'Scan 3 receipts', ex.filter(e => e.items || e.receipt).length, 3],
    ['auto', 'schedule', 'On autopilot', '3 repeating bills', (S.bills || []).length, 3],
    ['s3', 'trending_up', 'Three-day streak', 'Log something 3 days running', d.streak, 3],
    ['s7', 'star', 'Week of it', 'Log something 7 days running', d.streak, 7],
    ['pay5', 'savings', 'Always paid up', 'Settle 5 payments', st.length, 5],
  ].map(([id, icon, name, desc, v, t]) => ({ id, icon, name, desc, v: Math.min(v, t), t, on: v >= t }));
}
function wowBadgesBody() {
  const L = wowBadgeList(), n = L.filter(b => b.on).length, d = wowDays();
  const ring = b => { const r = 25, c = 2 * Math.PI * r, f = b.on ? 1 : b.v / b.t; return `<svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="${r}" fill="none" stroke="var(--line2,#ddd)" stroke-width="3"/><circle cx="27" cy="27" r="${r}" fill="none" stroke="var(--p)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}"/></svg>`; };
  return `${wowHead('workspace_premium', 'Badges')}<div class="mbd">
    <div class="wow-streak">${ms('bolt', 28)}<div><b>${d.streak}-day streak</b><br><span>${d.streak ? 'Keep logging to grow it.' : 'Add an expense today to start one.'} ${n} of ${L.length} badges.</span></div></div>
    <div class="wow-badges">${L.map(b => `<div class="wow-bd${b.on ? ' on' : ''}"><div class="ring">${ring(b)}${ms(b.on ? b.icon : b.icon, 24)}</div><b>${esc(b.name)}</b><small>${b.on ? 'Unlocked' : `${b.v} of ${b.t} · ${esc(b.desc)}`}</small></div>`).join('')}</div></div>`;
}
function wowBadges() { wowOpen(() => wowModal('Badges', wowBadgesBody(), 520)); }
{ const _s = save; save = function () {
    try { if (S && S.welcomed && wowLive() && S.groups) { const on = wowBadgeList().filter(b => b.on).map(b => b.id), had = S.badges; S.badges = on;
        if (had) { const fresh = on.filter(x => !had.includes(x)); if (fresh.length) { const b = wowBadgeList().find(x => x.id === fresh[0]); let tries = 0; const show = () => { try { if (document.querySelector('.toast') && tries++ < 14) return setTimeout(show, 700); say(`Badge unlocked: ${b.name}`, null, { icon: 'workspace_premium', noUndo: true }); burst('settle', innerWidth / 2, innerHeight / 3); } catch (e) {} }; setTimeout(show, 900); } } } } catch (e) {}
    return _s.apply(this, arguments); }; }

// ---------------------------------------------------------------- 4. who carries the group
function wowCarryData(g) {
  const paid = {}, owed = {};
  wowExps(g).forEach(e => { const p = payersOf(e); for (const k in p) add(paid, k, p[k]); let s; try { s = splitAmount(e.amount, e.type, e.values); } catch (x) { return; } for (const k in s) add(owed, k, s[k]); });
  const tp = Object.values(paid).reduce((a, v) => a + v, 0) || 1, to = Object.values(owed).reduce((a, v) => a + v, 0) || 1, mx = Math.max(1, ...g.members.map(m => Math.max(paid[m.id] || 0, owed[m.id] || 0)));
  return g.members.map(m => ({ m, p: paid[m.id] || 0, o: owed[m.id] || 0, pp: Math.round((paid[m.id] || 0) / tp * 100), op: Math.round((owed[m.id] || 0) / to * 100), mx })).sort((a, b) => (b.p - b.o) - (a.p - a.o));
}
function wowCarryHTML() {
  const gs = S.groups.filter(g => g.members.length > 1 && wowExps(g).length); if (!gs.length) return '';
  if (WOW.cg >= gs.length) WOW.cg = 0;
  const g = gs[WOW.cg], rows = wowCarryData(g), top = rows[0], lead = top && top.p - top.o > 0 ? `${esc(top.m.name)} fronted the most: ${top.pp}% of the spend on a ${top.op}% share.` : 'Everyone is paying their way.';
  return `<div class="card wow-carry" id="wow-carry"><div class="chead" style="padding:0 0 6px"><h4>Who carries the group</h4></div>
    ${gs.length > 1 ? `<div class="wow-chips">${gs.map((x, i) => `<button class="chip" data-w="carryg" data-i="${i}" aria-pressed="${i === WOW.cg}">${esc(x.name)}</button>`).join('')}</div>` : ''}
    <div class="muted" style="font-size:13.5px;margin:0 0 4px">${lead}</div>
    ${rows.map(r => { const d = r.p - r.o; return `<div class="cr">${av(r.m.name, 1)}<div><span class="who">${esc(r.m.name)}</span>${d > 0 ? `<span class="pill2">fronted ${esc(formatMoney(d, g.cur))} extra</span>` : d < 0 ? `<span class="pill2" style="background:var(--s2);color:var(--t2)">owes in ${esc(formatMoney(-d, g.cur))}</span>` : ''}</div><div class="amt2 num">${esc(formatMoney(r.p, g.cur))} paid</div><div class="bars2"><div class="b2" style="width:${(r.p / r.mx * 100).toFixed(1)}%"></div><div class="b2 fair" style="width:${(r.o / r.mx * 100).toFixed(1)}%"></div></div><div class="amt2 num">${esc(formatMoney(r.o, g.cur))} fair share</div></div>`; }).join('')}</div>`;
}

// ---------------------------------------------------------------- 5. recap picture
async function wowRecapImage(g) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const a = ACCENTS[S.settings.accent] || ACCENTS[6], p1 = a[2], p2 = a[3], F = '"DM Sans",system-ui,-apple-system,sans-serif';
  let gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#050611'); gr.addColorStop(1, '#10122a'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  const glow = (x, y, r, col, al) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col + al); q.addColorStop(1, col + '00'); c.fillStyle = q; c.fillRect(0, 0, W, H); };
  glow(120, 80, 780, '#8A55FC', '66'); glow(1000, 300, 640, '#4DA8FE', '4D'); glow(600, 1350, 700, p1, '33');
  const exps = wowExps(g), total = exps.reduce((s, e) => s + e.amount, 0), plan = simplifyDebts(netBalances(g)), raw = wowRaw(g);
  const paid = {}; exps.forEach(e => { const p = payersOf(e); for (const k in p) add(paid, k, p[k]); });
  const topId = Object.keys(paid).sort((x, y) => paid[y] - paid[x])[0], topPct = total ? Math.round(paid[topId] / total * 100) : 0;
  const cats = {}; exps.forEach(e => add(cats, e.cat || 'general', e.amount)); const topCat = Object.keys(cats).sort((x, y) => cats[y] - cats[x])[0];
  const ds = exps.map(e => e.date).filter(Boolean).sort(), fmt = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const span = ds.length ? (fmt(ds[0]) === fmt(ds[ds.length - 1]) ? fmt(ds[0]) : fmt(ds[0]) + ' to ' + fmt(ds[ds.length - 1])) : '';
  try { const svg = (typeof owMark === 'function' ? owMark(120, false) : '').match(/<svg[\s\S]*<\/svg>/); if (svg) { const s = svg[0].includes('xmlns') ? svg[0] : svg[0].replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'); const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); }); c.drawImage(img, 70, 66, 96, 96); } } catch (e) {}
  c.fillStyle = '#fff'; c.font = `600 52px ${F}`; c.textBaseline = 'alphabetic'; c.fillText('owestar', 186, 130);
  const wrap = (t, x, y, mw, lh, maxL) => { const w = t.split(' '); let ln = '', n = 0; for (const word of w) { const test = ln ? ln + ' ' + word : word; if (c.measureText(test).width > mw && ln) { c.fillText(ln, x, y + n * lh); ln = word; n++; if (n >= maxL) return; } else ln = test; } c.fillText(ln, x, y + n * lh); };
  c.fillStyle = '#fff'; c.font = `700 112px ${F}`; wrap(g.name, 70, 330, W - 140, 120, 2);
  c.fillStyle = 'rgba(255,255,255,.62)'; c.font = `500 40px ${F}`; c.fillText(span || 'All together', 70, 520);
  c.font = `600 40px ${F}`; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('Spent together', 70, 640);
  const big = formatMoney(total, g.cur); let fs = 210; c.font = `600 ${fs}px ${F}`; while (c.measureText(big).width > W - 140 && fs > 90) { fs -= 8; c.font = `600 ${fs}px ${F}`; }
  gr = c.createLinearGradient(70, 0, W - 70, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, p1); c.fillStyle = gr; c.fillText(big, 64, 640 + fs * .92);
  const pill = (x, y, w, num, lab) => { c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.roundRect(x, y, w, 190, 28); c.fill(); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#fff'; c.font = `700 84px ${F}`; c.fillText(String(num), x + 34, y + 104); c.fillStyle = 'rgba(255,255,255,.65)'; c.font = `500 31px ${F}`; c.fillText(lab, x + 34, y + 150); };
  const pw = (W - 140 - 40) / 3, py = 930; pill(70, py, pw, exps.length, exps.length === 1 ? 'expense' : 'expenses'); pill(70 + pw + 20, py, pw, g.members.length, 'people'); pill(70 + 2 * (pw + 20), py, pw, plan.length || '0', plan.length === 1 ? 'payment left' : 'payments left');
  c.fillStyle = 'rgba(255,255,255,.88)'; c.font = `500 38px ${F}`;
  const lines = []; if (topId && topPct) lines.push(`${name(g, topId)} fronted the most: ${topPct}% of the bill`); if (topCat) lines.push(`Biggest category: ${catOf(topCat).label}`); if (raw.n > plan.length) lines.push(`${raw.n} IOUs squared in ${plan.length} payment${plan.length === 1 ? '' : 's'}`);
  lines.slice(0, 3).forEach((t, i) => c.fillText(t, 70, 1200 + i * 52));
  gr = c.createLinearGradient(70, 0, 500, 0); gr.addColorStop(0, '#8A55FC'); gr.addColorStop(1, '#4DA8FE'); c.fillStyle = gr; c.font = `700 36px ${F}`; c.fillText('Everyone square, every time.', 70, H - 52);
  return cv.toDataURL('image/png');
}
async function wowRecap(id) {
  const g = S.groups.find(x => x.id === id); if (!g) return;
  wowOpen(() => wowModal('Recap', `${wowHead('ios_share', 'Your recap')}<div class="mbd" style="text-align:center;padding:30px">${ms('hourglass_top', 28)}<p class="wow-lede">Drawing it…</p></div>`, 440));
  let url; try { url = await wowRecapImage(g); } catch (e) { modal = null; render(); return say('Couldn’t draw the recap.'); }
  const file = (g.name || 'recap').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'recap';
  wowOpen(() => wowModal('Recap', `${wowHead('ios_share', 'Your recap')}<div class="mbd wow-recap"><img src="${url}" alt="Recap of ${esc(g.name)}"><div class="actions" style="display:flex;gap:8px;margin-top:12px"><a class="gbtn grow" download="${esc(file)} recap.png" href="${url}" style="text-align:center;justify-content:center">${ms('download', 18)} Save</a><button class="gbtn pro grow" data-w="recapshare" data-name="${esc(file)}">${ms('ios_share', 18)} Share</button></div></div>`, 440));
  WOW.recapUrl = url;
}
async function wowRecapShare(nm) {
  try { const b = await (await fetch(WOW.recapUrl)).blob(), f = new File([b], nm + ' recap.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) return void await navigator.share({ files: [f], title: nm });
    if (navigator.share) return void await navigator.share({ title: nm, text: 'Everyone square, every time. owestar' });
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = WOW.recapUrl; a.download = nm + ' recap.png'; document.body.appendChild(a); a.click(); a.remove(); say('Saved your recap');
}

// ---------------------------------------------------------------- 6. vibes
const VIBES = [
  { id: 'paper', n: 'Paper', t: 'free', L: ['#FAFAF8', '#FFFFFF', '#F3F2EF', '#ECEAE6', '#5E43C8', '#8A55FC', '#4DA8FE'], D: ['#0E0E10', '#16161A', '#1D1D21', '#232328', '#A58CF5', '#8A55FC', '#4DA8FE'] },
  { id: 'mint', n: 'Mint Fizz', t: 'free', L: ['#F2FBF6', '#FFFFFF', '#E6F6EC', '#D5EBDD', '#0E8A5F', '#2FD79B', '#7BE0F0'], D: ['#08130E', '#0E1D16', '#13271E', '#1B3328', '#3FD39A', '#2FD79B', '#2E9BFF'] },
  { id: 'ink', n: 'Midnight Ink', t: 'free', L: ['#F3F4FB', '#FFFFFF', '#E9EBF7', '#DADDF0', '#3F49C4', '#6C74FF', '#B692FF'], D: ['#07091A', '#0E1230', '#151A3F', '#1E2452', '#8E9BFF', '#6C74FF', '#C29BFF'] },
  { id: 'sunset', n: 'Sunset Pop', t: 'pro', L: ['#FFF6EF', '#FFFFFF', '#FFEADB', '#F8D9C3', '#E0501F', '#FF9A3D', '#FF4F7A'], D: ['#170D0A', '#22130F', '#2D1A14', '#3B2319', '#FF8A5C', '#FF9A3D', '#FF4F7A'] },
  { id: 'berry', n: 'Berry Cream', t: 'pro', L: ['#FFF4F8', '#FFFFFF', '#FFE6EF', '#F7D3E1', '#C92A62', '#FF6E9C', '#C084FC'], D: ['#18090F', '#241019', '#301723', '#3F2030', '#FF6E9C', '#FF6E9C', '#C084FC'] },
  { id: 'ocean', n: 'Ocean Glass', t: 'pro', L: ['#EEF6FF', '#FFFFFF', '#E0EEFF', '#CFE2F8', '#1E6BFF', '#40A6FF', '#5AC8FA'], D: ['#06111F', '#0C1B2E', '#122640', '#1B3354', '#5AA9FF', '#40A6FF', '#5AE0FA'] },
  { id: 'arcade', n: 'Neon Arcade', t: 'pro', L: ['#F7F1FF', '#FFFFFF', '#EDE0FF', '#DFCBF8', '#8B2EE6', '#C25BFF', '#2EE6D6'], D: ['#09040F', '#130A1E', '#1B0F2B', '#2A1740', '#C77DFF', '#C25BFF', '#2EE6D6'] },
  { id: 'gold', n: 'Gold Leaf', t: 'max', L: ['#FBF6EA', '#FFFFFF', '#F5ECD4', '#EADFBF', '#9A6F0C', '#E2B34A', '#FFB86B'], D: ['#120F07', '#1C170B', '#271F0F', '#352B16', '#E2B34A', '#E2B34A', '#FFB86B'] },
  { id: 'borealis', n: 'Aurora Borealis', t: 'max', L: ['#EDFBF8', '#FFFFFF', '#DDF5F0', '#C8EAE3', '#0E8A8A', '#3FD3B8', '#9DA8FF'], D: ['#04121A', '#0A1D28', '#102937', '#173646', '#3FD3B8', '#3FD3B8', '#8E8BFF'] },
];
const vibeOf = id => VIBES.find(v => v.id === id) || VIBES[0];
(function () {
  const ld = (v, i) => `light-dark(${v.L[i]},${v.D[i]})`;
  const css = VIBES.slice(1).map(v => `#app.vibe-${v.id}{--bg:${ld(v, 0)};--side:${ld(v, 2)};--s1:${ld(v, 1)};--s2:${ld(v, 2)};--s3:color-mix(in srgb,var(--s2) 84%,var(--t1));--line:${ld(v, 3)};--line2:color-mix(in srgb,var(--line) 76%,var(--t1));--p:${ld(v, 4)}!important;--vg1:${ld(v, 5)};--vg2:${ld(v, 6)}}`).join('\n');
  const s = document.createElement('style'); s.id = 'wow-vibes'; s.textContent = css; document.head.appendChild(s);
})();
{ const _t = applyTheme; applyTheme = function () { const r = _t.apply(this, arguments); if (isQuiet() && S.settings.liquid !== false) app.classList.add('lg'); const v = S.settings.vibe; if (v && v !== 'paper' && isQuiet() && VIBES.some(x => x.id === v)) app.classList.add('vibe-' + v); return r; }; }
function wowVibeSection() {
  const cur = S.settings.vibe || 'paper', q = isQuiet();
  const tile = v => `<button class="wow-v${cur === v.id ? ' on' : ''}" data-w="vibe" data-id="${v.id}" aria-pressed="${cur === v.id}" aria-label="${esc(v.n)}" style="--vb:light-dark(${v.L[0]},${v.D[0]});--vs:light-dark(${v.L[1]},${v.D[1]});--vp:light-dark(${v.L[4]},${v.D[4]});--vg1:${v.L[5]};--vg2:${v.L[6]}"><span class="pv"><u></u><i></i><i></i><em></em></span><b>${esc(v.n)}${v.t !== 'free' ? `<small>${v.t === 'max' ? 'Max' : 'Pro'}</small>` : ''}</b></button>`;
  return `<div class="lk-sec"><div class="lk-lab">Vibe <span class="lk-cur">${esc(vibeOf(cur).n)}</span></div><div class="wow-vibes" role="group" aria-label="Vibe">${VIBES.map(tile).join('')}</div><div class="setrow" style="padding:6px 2px 2px"><div class="grow"><div class="st">Liquid glass</div><div class="sd">Frosted, floating surfaces with a bright edge</div></div><button class="toggle" data-w="liquid" aria-pressed="${S.settings.liquid !== false}" aria-label="Liquid glass"><i></i></button></div>${q ? '' : '<div class="faint" style="font-size:12.5px;margin-top:-2px">Vibes dress the Quiet look. Switch Look to Quiet to see them.</div>'}</div>`;
}
if (typeof appearanceCard === 'function') { const _a = appearanceCard; appearanceCard = function () { const h = _a.apply(this, arguments); return typeof h === 'string' ? h.replace('<div class="lk-sec"><div class="lk-lab">Look</div>', wowVibeSection() + '<div class="lk-sec"><div class="lk-lab">Look</div>') : h; }; }

// ---------------------------------------------------------------- 7. in-app dropdowns
let WSEL = null;
function wselClose() { if (!WSEL) return; WSEL.el.remove(); document.removeEventListener('pointerdown', WSEL.off, true); document.removeEventListener('keydown', WSEL.key, true); removeEventListener('resize', WSEL.close); WSEL = null; }
function wselOpen(sel) {
  wselClose();
  const host = sel.closest('#saver') || document.getElementById('app') || document.body, r = sel.getBoundingClientRect(), opts = [...sel.options];
  const el = document.createElement('div'); el.className = 'wsel' + (sel.closest('#saver') ? ' dk' : ''); el.setAttribute('role', 'listbox'); el.setAttribute('aria-label', sel.getAttribute('aria-label') || 'Choose');
  el.innerHTML = opts.map((o, i) => `<button type="button" role="option" data-i="${i}" aria-selected="${o.selected}" ${o.disabled ? 'disabled' : ''}><span class="ck">${o.selected ? ms('check', 16) : ''}</span><span>${esc(o.textContent)}</span></button>`).join('');
  host.appendChild(el);
  const vw = innerWidth, vh = innerHeight, w = Math.max(r.width, 170); el.style.minWidth = w + 'px';
  const eh = Math.min(el.offsetHeight, vh * .6), below = vh - r.bottom - 10, up = below < eh && r.top > below;
  el.style.left = Math.max(8, Math.min(vw - el.offsetWidth - 8, r.right - el.offsetWidth)) + 'px';
  el.style.top = up ? Math.max(8, r.top - eh - 6) + 'px' : Math.min(vh - eh - 8, r.bottom + 6) + 'px'; el.style.setProperty('--oy', up ? '100%' : '0');
  let hi = Math.max(0, sel.selectedIndex); const set = n => { hi = (n + opts.length) % opts.length; [...el.children].forEach((b, i) => b.classList.toggle('hi', i === hi)); el.children[hi] && el.children[hi].scrollIntoView({ block: 'nearest' }); };
  const pick = i => { const o = opts[i]; if (!o || o.disabled) return; wselClose(); if (sel.selectedIndex !== i) { sel.selectedIndex = i; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } sel.focus && sel.focus({ preventScroll: true }); };
  el.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) { e.stopPropagation(); pick(+b.dataset.i); } });
  const off = e => { if (!el.contains(e.target)) { wselClose(); if (e.target === sel) e.stopPropagation(); } };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); wselClose(); sel.focus && sel.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); set(hi + 1); } else if (e.key === 'ArrowUp') { e.preventDefault(); set(hi - 1); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(hi); } };
  document.addEventListener('pointerdown', off, true); document.addEventListener('keydown', key, true); addEventListener('resize', wselClose);
  WSEL = { el, off, key, close: wselClose, sel }; set(hi);
}
const wselOK = t => t && t.tagName === 'SELECT' && !t.multiple && !(t.size > 1) && !t.disabled;
document.addEventListener('mousedown', e => { if (wselOK(e.target) && e.button === 0) { e.preventDefault(); if (WSEL && WSEL.sel === e.target) wselClose(); else wselOpen(e.target); } }, true);
document.addEventListener('click', e => { if (wselOK(e.target)) { e.preventDefault(); e.stopPropagation(); if (e.detail === 0) wselOpen(e.target); } }, true);
document.addEventListener('keydown', e => { if (wselOK(e.target) && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') && !WSEL) { e.preventDefault(); e.stopPropagation(); wselOpen(e.target); } }, true);
document.addEventListener('scroll', e => { if (WSEL && !WSEL.el.contains(e.target)) wselClose(); }, true);

// ---------------------------------------------------------------- wiring: home tiles, group header, Insights card
{ const _h = home; home = function () {
    const h = _h.apply(this, arguments); if (typeof h !== 'string') return h;
    return h.replace(/(<button class="qa" data-a="quickadd">[^]*?Add expense<\/button>)/g, c => c + `<button class="qa" data-w="import">${ms('swap_horiz', 18)} Import Splitwise</button><button class="qa" data-w="magic">${ms('auto_awesome', 18)} See the magic</button><button class="qa" data-w="badges">${ms('workspace_premium', 18)} Badges</button>`);
  }; }
{ const _g = group; group = function () {
    const h = _g.apply(this, arguments); if (typeof h !== 'string') return h; const g = G();
    return h.replace('<button class="icon" data-a="search"', `<button class="icon" data-w="magic" aria-label="See the magic" title="See how few payments it takes">${ms('auto_awesome')}</button><button class="icon" data-w="grecap" data-id="${g ? g.id : ''}" aria-label="Share a recap" title="Share a recap picture">${ms('ios_share')}</button><button class="icon" data-a="search"`);
  }; }
{ const _r = render; render = function () { const r = _r.apply(this, arguments);
    try { if (route.v === 'total' && !document.getElementById('wow-carry')) { const t = app.querySelector('.body .dash.even'), h = wowCarryHTML(); if (t && h) t.insertAdjacentHTML('beforebegin', h); } } catch (e) {}
    return r; }; }

// ---------------------------------------------------------------- clicks
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-w]'); if (!b) return;
  const w = b.dataset.w; e.preventDefault(); e.stopPropagation();
  if (w === 'import') wowImportOpen();
  else if (w === 'swsample') wowImportRun([{ name: 'Beach house sample', body: WOW_SAMPLE }]);
  else if (w === 'magic') wowMagic();
  else if (w === 'magicg') { WOW.mg = +b.dataset.i || 0; render(); }
  else if (w === 'badges') wowBadges();
  else if (w === 'grecap') wowRecap(b.dataset.id);
  else if (w === 'recapshare') wowRecapShare(b.dataset.name || 'Owestar');
  else if (w === 'gosettle') { modal = null; go({ v: 'settle', g: b.dataset.id }); }
  else if (w === 'carryg') { WOW.cg = +b.dataset.i || 0; const c = document.getElementById('wow-carry'); if (c) { c.outerHTML = wowCarryHTML(); } }
  else if (w === 'liquid') { S.settings.liquid = S.settings.liquid === false; save(); applyTheme(); render(); try { haptic('select'); } catch (x) {} }
  else if (w === 'vibe') {
    const v = vibeOf(b.dataset.id);
    if (v.t === 'pro' && !needPro('Vibes')) return; if (v.t === 'max' && !needPro('Vibes Max')) return;
    const wasQ = isQuiet(); if (!wasQ) S.settings.style = 'quiet'; /* Vibes only dress the Quiet look, so choosing one switches to it */
    S.settings.vibe = v.id; save(); applyTheme(); render(); try { haptic('select'); } catch (x) {}
    if (!wasQ) say('Switched to the Quiet look so your vibe shows', () => { S.settings.style = 'auto'; save(); render(); });
  }
}, true);
document.addEventListener('change', e => { if (e.target && e.target.id === 'wow-file' && e.target.files.length) wowImportRun(e.target.files); }, true);
document.addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('#wow-drop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('#wow-drop'); if (d) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('#wow-drop'); if (d && e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); wowImportRun(e.dataTransfer.files); } });
