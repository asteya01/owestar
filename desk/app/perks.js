// Perks: the extras that make Pro and Max worth it. Loaded after glass.js.
//  Pro: Any colour (the whole app follows it), Spending forecast.
//  Max: Private mode (balances blur until you press), Pip's wardrobe (scarves), Smart rules (your own auto-categories).
Object.assign(ICONS, { rule_f: ICONS.tune });
FEATS.pro.push(['palette', 'Any colour', 'Pick any colour and the whole app follows it'], ['trending_up', 'Spending forecast', 'See where the month is heading before it ends']);
FEATS.max.push(['visibility_off', 'Private mode', 'Balances stay blurred until you press and hold'], ['checkroom', 'Pip’s wardrobe', 'New scarves for Pip, from sunset to rainbow'], ['tune', 'Smart rules', 'Teach Owestar your words: “Uber” is always Transport']);
Object.assign(PRO_WHY, {
  anycolour: ['Any colour is part of Pro', 'Pick any colour at all. Backgrounds, cards, buttons and the demo banner all follow it.', 'palette', 'pro'],
  forecast: ['The spending forecast is part of Pro', 'See what you are on pace to spend by the end of the month, and how that compares with last month.', 'trending_up', 'pro'],
  private: ['Private mode is part of Max', 'Blur every balance and amount. Press and hold to peek, so nobody reads your money over your shoulder.', 'visibility_off', 'max'],
  wardrobe: ['Pip’s wardrobe is part of Max', 'Give Pip a sunset, mint, gold, rose, midnight or rainbow scarf.', 'checkroom', 'max'],
  rules: ['Smart rules are part of Max', 'Teach Owestar your own words. Once you say “Uber” is Transport, every new Uber expense is filed for you.', 'tune', 'max'],
});

// ---------- Any colour (Pro) ----------
const pkHex = () => /^#[0-9a-f]{6}$/i.test(S.settings.customHex || '') && isPro() ? S.settings.customHex : '';
{ const _t = applyTheme; applyTheme = function () { const r = _t.apply(this, arguments), h = pkHex();
  if (h) { app.style.setProperty('--p', h); app.style.setProperty('--g1', `color-mix(in srgb,${h} 70%,#fff)`); app.style.setProperty('--g2', `color-mix(in srgb,${h} 76%,#000)`); }
  app.classList.toggle('hideamt', !!(S.settings.hideAmt && isMax())); return r; }; }

// ---------- Private mode (Max) ----------
document.head.insertAdjacentHTML('beforeend', `<style id="perks-css">
#app.hideamt :is(.bigm,.amt,.stat-v,.lrow .a,.orow .amt,.owe-total,.tprice b){filter:blur(10px);transition:filter .35s var(--settle,ease);cursor:pointer;-webkit-user-select:none;user-select:none}
#app.hideamt :is(.bigm,.amt,.stat-v,.lrow .a,.orow .amt,.owe-total):active,#app.hideamt.peek :is(.bigm,.amt,.stat-v,.lrow .a,.orow .amt,.owe-total){filter:none}
@media (hover:hover){#app.hideamt :is(.bigm,.amt,.stat-v,.lrow .a,.orow .amt,.owe-total):hover{filter:none}}
.pk-fc{display:flex;gap:14px;align-items:center}.pk-fc .big{font-size:26px;font-weight:700;letter-spacing:-.02em}
.pk-fc .bar2{height:8px;border-radius:99px;background:var(--s3);overflow:hidden;margin-top:10px;position:relative}.pk-fc .bar2 i{position:absolute;inset:0 auto 0 0;border-radius:inherit;background:linear-gradient(90deg,var(--p),var(--g1,var(--p)))}
.pk-fc .bar2 b{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--t1);opacity:.7}
.pk-lock{position:relative;overflow:hidden}.pk-lock .pk-blur{filter:blur(7px);opacity:.6;pointer-events:none}.pk-lock .pk-cta{position:absolute;inset:0;display:grid;place-items:center}
.pk-sw{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0 4px}.pk-sw button{width:44px;height:44px;border-radius:14px;border:2px solid transparent;box-shadow:inset 0 1px 1px rgba(255,255,255,.5),0 4px 10px -4px rgba(0,0,0,.4);cursor:pointer}.pk-sw button[aria-pressed=true]{border-color:var(--t1)}
.pk-perk{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}.pk-perk:last-child{border:0}.pk-perk .ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--p-soft);color:var(--p);flex:none}
.pk-tag{font-size:11px;font-weight:700;padding:3px 8px;border-radius:99px;background:var(--p-soft);color:var(--p-ink)}.pk-tag.max{background:linear-gradient(135deg,#F7D774,#C9962A);color:#3a2a00}
.pk-rules input,.pk-rules select{width:100%;margin-top:8px}
</style>`);

// ---------- Pip's wardrobe (Max) ----------
const PK_SCARVES = [['Violet', '', ''], ['Sunset', '#FFB86B', '#FF4F7A'], ['Mint', '#7EE8C4', '#1FAF8A'], ['Gold', '#FFE08A', '#D9A21B'], ['Rose', '#FFC2D4', '#D6336C'], ['Midnight', '#7C88FF', '#262A8A'], ['Ice', '#E8F6FF', '#8FB8E8'], ['Rainbow', '#FF6B6B', '#6B8CFF']];
{ const _p = pip; pip = function () { let h = _p.apply(this, arguments); const i = S.settings.pipScarf | 0, sc = PK_SCARVES[i];
  if (i && sc && typeof h === 'string' && isMax()) { h = h.replace(/(<linearGradient id="pp\d+s"[^>]*>)<stop offset="0" stop-color="#9A6BFF"\/><stop offset="1" stop-color="#4DA8FE"\/>/, (m, a) => `${a}<stop offset="0" stop-color="${sc[1]}"/>${sc[0] === 'Rainbow' ? '<stop offset=".5" stop-color="#7DDC8A"/>' : ''}<stop offset="1" stop-color="${sc[2]}"/>`); }
  return h; }; }

// ---------- Smart rules (Max) ----------
{ const _g = guessCategory; guessCategory = function (text, custom) { if (isMax() && S.rules && S.rules.length) { const t = ' ' + String(text).toLowerCase() + ' '; for (const r of S.rules) if (r.w && t.includes(r.w.toLowerCase()) && CATS[r.cat]) return r.cat; } return _g.apply(this, arguments); }; }

// ---------- Spending forecast (Pro) ----------
function pkForecast() {
  const n = new Date(), cur = S.groups[0] ? S.groups[0].cur : '$', dim = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate(), day = Math.max(n.getDate(), 1);
  let now = 0, prev = 0;
  S.groups.forEach(g => { if (g.cur !== cur) return; g.expenses.forEach(e => { if (e.settle) return; const d = new Date(e.date), sh = share(e, me(g)); if (d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth()) now += sh; else if (d.getFullYear() === (n.getMonth() ? n.getFullYear() : n.getFullYear() - 1) && d.getMonth() === (n.getMonth() + 11) % 12) prev += sh; }); });
  const pace = Math.round(now / day * dim); return { cur, now, prev, pace, day, dim };
}
function pkForecastCard() {
  const f = pkForecast(), ok = isPro(), diff = f.prev ? f.pace - f.prev : 0, mx = Math.max(f.pace, f.prev, 1);
  const body = `<div class="pk-fc"><div class="grow"><div class="muted">On pace to spend</div><div class="big num">${formatMoney(f.pace, f.cur)}</div><div class="faint">${f.prev ? `${diff > 0 ? formatMoney(diff, f.cur) + ' more' : diff < 0 ? formatMoney(-diff, f.cur) + ' less' : 'the same'} than last month` : 'by the end of this month'}. So far ${formatMoney(f.now, f.cur)}.</div></div>${ms('trending_up', 30)}</div><div class="bar2"><i style="width:${Math.min(100, Math.round(f.now / mx * 100))}%"></i><b style="left:${Math.min(98, Math.round(f.prev / mx * 100))}%"></b></div><div class="faint" style="margin-top:6px;font-size:12px">The line is last month’s total. Day ${f.day} of ${f.dim}.</div>`;
  return ok ? `<div class="card pk-card" style="margin-bottom:12px"><div class="st" style="font-weight:700;margin-bottom:8px">Spending forecast</div>${body}</div>`
    : `<div class="card pk-card pk-lock" style="margin-bottom:12px"><div class="pk-blur"><div class="st" style="font-weight:700;margin-bottom:8px">Spending forecast</div>${body}</div><div class="pk-cta"><button class="gbtn pro" data-w="pk" data-k="forecast">${ms('lock', 16)} Unlock with Pro</button></div></div>`;
}
{ const _t = totalScreen; totalScreen = function () { const h = _t.apply(this, arguments); if (typeof h !== 'string' || !S.groups.length) return h; const i = h.indexOf('class="body">'); return i < 0 ? h : h.replace(/(<div class="content">)/, c => c + pkForecastCard()); }; }

// ---------- Perks sheet, Settings rows and the Home tile ----------
const pkRule = (icon, title, sub, tier, btn) => `<div class="pk-perk"><span class="ic">${ms(icon, 20)}</span><div class="grow"><b>${title}</b> <span class="pk-tag ${tier}">${tier === 'max' ? 'Max' : 'Pro'}</span><div class="muted" style="font-size:13px">${sub}</div></div>${btn}</div>`;
function pkPerksOpen() {
  const P = isPro(), M = isMax(), b = (ok, k, label) => `<button class="gbtn sm ${ok ? '' : 'pro'}" data-w="pk" data-k="${k}">${ok ? label : ms('lock', 14) + ' Unlock'}</button>`;
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Perks" style="max-width:480px"><div class="mhd">${ms('workspace_premium', 20)}<b class="grow">Pro and Max perks</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close', 18)}</button></div><div class="mbd" style="max-height:70vh;overflow:auto">
    ${pkRule('palette', 'Any colour', 'The whole app follows the colour you pick.', 'pro', b(P, 'anycolour', 'Pick'))}
    ${pkRule('trending_up', 'Spending forecast', 'Where this month is heading, on Insights.', 'pro', b(P, 'forecast', 'See'))}
    ${pkRule('description', 'Trip reports', 'A clean PDF and spreadsheet for any group.', 'pro', b(P, 'report', 'Open'))}
    ${pkRule('visibility_off', 'Private mode', 'Balances blur until you press and hold.', 'max', b(M, 'private', S.settings.hideAmt ? 'Turn off' : 'Turn on'))}
    ${pkRule('checkroom', 'Pip’s wardrobe', 'Sunset, mint, gold, rose, midnight and rainbow scarves.', 'max', b(M, 'wardrobe', 'Dress Pip'))}
    ${pkRule('tune', 'Smart rules', 'Your own words, filed into your own categories.', 'max', b(M, 'rules', 'Edit'))}
    ${pkRule('family_restroom', 'Max Family', 'Share Max with up to five people.', 'max', b(M, 'family', 'Open'))}
    <div class="faint" style="margin-top:10px">Splitting, scanning, chat and sync are free forever.</div></div></div></div>` }; render();
}
function pkSwatches() { return `<div class="pk-sw">${PK_SCARVES.map((s, i) => `<button data-w="scarf" data-i="${i}" aria-pressed="${(S.settings.pipScarf | 0) === i}" aria-label="${s[0]}" style="background:linear-gradient(135deg,${s[1] || '#9A6BFF'},${s[2] || '#5E43C8'})"></button>`).join('')}</div>`; }
function pkWardrobe() { if (!needPro('wardrobe')) return; modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" style="max-width:380px"><div class="mhd">${ms('checkroom', 20)}<b class="grow">Pip’s wardrobe</b><button class="icon" data-a="closemodal">${ms('close', 18)}</button></div><div class="mbd" style="text-align:center">${pip(110, 'cheer')}${pkSwatches()}</div></div></div>` }; render(); }
function pkRules() { if (!needPro('rules')) return; S.rules = S.rules || [];
  const opts = Object.keys(CATS).filter(k => !['transport', 'travel', 'fun', 'shopping', 'health'].includes(k)).map(k => `<option value="${k}">${esc(CATS[k].label)}</option>`).join('');
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel pk-rules" style="max-width:420px"><div class="mhd">${ms('tune', 20)}<b class="grow">Smart rules</b><button class="icon" data-a="closemodal">${ms('close', 18)}</button></div><div class="mbd">
    <div class="muted" style="margin-bottom:6px">When an expense name contains…</div>${(S.rules || []).map((r, i) => `<div class="lrow"><div class="grow"><b>“${esc(r.w)}”</b> goes to ${esc((CATS[r.cat] || {}).label || r.cat)}</div><button class="icon" data-w="ruledel" data-i="${i}" aria-label="Remove">${ms('close', 16)}</button></div>`).join('') || '<div class="faint">No rules yet.</div>'}
    <input id="pk-w" class="field" placeholder="a word, like uber" maxlength="30"><select id="pk-c" class="field">${opts}</select><button class="gbtn pro" data-w="ruleadd" style="width:100%;margin-top:12px;min-height:46px">Add rule</button></div></div></div>` }; render(); }
{ const _i = installSettings; installSettings = function () { const h = _i.apply(this, arguments) || '';
  const P = isPro(), M = isMax(), hx = pkHex() || '#8C6BB1';
  const rows = qolRow('palette', '#8C6BB1', 'Any colour', P ? 'Everything follows this colour.' : 'Pick any colour at all. Part of Pro.', P ? `<input type="color" id="pk-hex" value="${hx}" aria-label="Pick a colour" style="width:44px;height:34px;border:0;background:none;padding:0">${pkHex() ? '<button class="gbtn sm" data-w="hexoff">Reset</button>' : ''}` : '<button class="gbtn sm pro" data-w="pk" data-k="anycolour">Unlock</button>')
    + qolRow('visibility_off', '#4F4C55', 'Private mode', M ? 'Balances blur until you press and hold.' : 'Blur balances until you press. Part of Max.', M ? `<button class="gbtn sm" data-w="pk" data-k="private">${S.settings.hideAmt ? 'Turn off' : 'Turn on'}</button>` : '<button class="gbtn sm pro" data-w="pk" data-k="private">Unlock</button>')
    + qolRow('checkroom', '#D6336C', 'Pip’s wardrobe', M ? 'Pick Pip’s scarf.' : 'New scarves for Pip. Part of Max.', `<button class="gbtn sm ${M ? '' : 'pro'}" data-w="pk" data-k="wardrobe">${M ? 'Dress Pip' : 'Unlock'}</button>`)
    + qolRow('tune', '#118A5C', 'Smart rules', M ? `${(S.rules || []).length} of your own rules.` : 'Your words, your categories. Part of Max.', `<button class="gbtn sm ${M ? '' : 'pro'}" data-w="pk" data-k="rules">${M ? 'Edit' : 'Unlock'}</button>`)
    + qolRow('workspace_premium', '#A87A12', 'All perks', 'See everything Pro and Max add.', '<button class="gbtn sm" data-w="perks">See perks</button>');
  const mark = '<div class="setrow"><div class="si" style="--c:#6B6A74">', at = h.lastIndexOf(mark); return at > -1 ? h.slice(0, at) + rows + h.slice(at) : h; }; }
{ const _h = home; home = function () { const h = _h.apply(this, arguments); if (typeof h !== 'string' || h.includes('data-w="perks"')) return h;
  return h.replace(/(<button class="qa" data-w="board">[^]*?<\/button>)/, c => c + `<button class="qa" data-w="perks">${ms('workspace_premium', 18)} Perks</button><button class="qa" data-b="roulette">${ms('shuffle', 18)} Who pays?</button>`); }; }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-w=pk],[data-w=perks],[data-w=scarf],[data-w=ruleadd],[data-w=ruledel],[data-w=hexoff]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  const w = b.dataset.w, k = b.dataset.k;
  if (w === 'perks') return pkPerksOpen();
  if (w === 'hexoff') { delete S.settings.customHex; save(); applyTheme(); return render(); }
  if (w === 'scarf') { S.settings.pipScarf = +b.dataset.i; save(); return render(); }
  if (w === 'ruleadd') { const t = (document.getElementById('pk-w').value || '').trim(), c = document.getElementById('pk-c').value; if (t) { S.rules = S.rules || []; S.rules.push({ w: t, cat: c }); save(); say(`“${t}” is now ${CATS[c].label}`); } return pkRules(); }
  if (w === 'ruledel') { S.rules.splice(+b.dataset.i, 1); save(); return pkRules(); }
  if (k === 'anycolour') { if (needPro('anycolour')) { modal = null; go({ v: 'settings' }); setTimeout(() => { const x = document.getElementById('pk-hex'); x && x.scrollIntoView({ block: 'center' }) }, 80); } return; }
  if (k === 'forecast') { if (needPro('forecast')) { modal = null; go({ v: 'total' }); } return; }
  if (k === 'report') { if (needPro('report')) { modal = null; go({ v: 'home' }); } return; }
  if (k === 'family') { if (needPro('private') || !isMax()) { needPro('private'); return; } modal = null; go({ v: 'pro' }); return; }
  if (k === 'private') { if (!needPro('private')) return; S.settings.hideAmt = !S.settings.hideAmt; save(); applyTheme(); say(S.settings.hideAmt ? 'Private mode is on. Press and hold an amount to peek.' : 'Private mode is off'); return render(); }
  if (k === 'wardrobe') return pkWardrobe();
  if (k === 'rules') return pkRules();
}, true);
document.addEventListener('input', e => { if (e.target && e.target.id === 'pk-hex') { S.settings.customHex = e.target.value; applyTheme(); } }, true);
document.addEventListener('change', e => { if (e.target && e.target.id === 'pk-hex') { S.settings.customHex = e.target.value; save(); render(); } }, true);
