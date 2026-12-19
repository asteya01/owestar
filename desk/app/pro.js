/* Owestar Pro and Max. Splitting stays free forever.
   Pro ($15 a year): trip reports, automatic reminders, every theme.
   Max ($24.99 a year): everything in Pro, plus Year in review, Max-only themes, a year of Recently deleted and early features.
   Purchases go through Stripe Checkout in the browser; the app watches the Owestar server until Stripe confirms.
   A Pro ID (random, never tied to a name or email) syncs with your account, and a license key restores Pro anywhere.
   In the Claude artifact previews Pro is unlocked so everything can be tried without paying. */

const PRO_GRACE = 7 * 864e5;
// Previews: the artifact viewer, or a build that asks for it. Never the real website or the installed apps.
const PRO_PREVIEW = !!(window.__PRO_PREVIEW || /(^|\.)claudeusercontent\.com$|(^|\.)claude\.site$|(^|\.)claude\.ai$/.test(location.hostname) ||
  (() => { try { return window.parent !== window && /(^|\.)claudeusercontent\.com$|(^|\.)claude\.ai$/.test(new URL(document.referrer || 'x:').hostname); } catch (e) { return false; } })());
S.pro = S.pro || {};
const PRO = { waiting: 0, poll: null, busy: false, err: '', key: '' };
const proServer = () => (typeof syncServer === 'function' && syncServer()) || (typeof serverBase === 'function' && serverBase()) || '';
function isPro() {
  if (PRO_PREVIEW && S.settings.proPreview !== false) return true;
  const p = S.pro; if (!p || !p.id || !p.pro) return false;
  return !p.until || p.until + PRO_GRACE > Date.now();      // works offline until the paid period (plus a grace week) runs out
}
// Max: the top plan. Older subscriptions and previews count as what they were sold as.
function isMax() {
  if (PRO_PREVIEW && S.settings.proPreview !== false) return S.settings.previewTier !== 'pro';
  return isPro() && S.pro.plan === 'max';
}
const tierName = () => isMax() ? 'Max' : 'Pro';
// Prices: always billed yearly, shown per month too so it reads honestly and gently.
const TIERS = {
  pro: { name: 'Pro', year: 15, month: 1.25, tag: 'Everything you reach for' },
  max: { name: 'Max', year: 24.99, month: 2.08, tag: 'For you and up to 5 people: budgets, plans and the full picture' },
};
const money2 = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
const priceLine = k => `${money2(TIERS[k].month)} a month, billed ${money2(TIERS[k].year)} a year`;
const proIdNew = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
async function proApi(path, body) {
  const base = proServer().replace(/^ws/, 'http').replace(/\/+$/, ''); if (!base) throw new Error('no_server');
  const r = await fetch(base + '/pro/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || 'http_' + r.status); e.data = j; throw e; } return j;
}
async function refreshPro(quiet = true) {
  if (!S.pro.id) return;
  try {
    const was = isPro(), j = await proApi('status?id=' + S.pro.id);
    Object.assign(S.pro, { pro: !!j.pro, status: j.status, plan: j.plan, until: j.until, license: j.license || S.pro.license, family: !!j.family, cancelAtEnd: j.cancelAtEnd, trialUsed: j.trialUsed, checked: Date.now() });
    save();
    if (!was && isPro()) { proStopWaiting(); welcomePro(); }
    else if (route.v === 'pro' || !quiet) render();
  } catch (e) { if (!quiet) say(e.message === 'no_server' ? 'Payments switch on when the Owestar server is connected.' : 'Couldn’t reach Owestar. Check your connection and try again.'); }
}
function proStopWaiting() { PRO.waiting = 0; clearInterval(PRO.poll); PRO.poll = null; }
function welcomePro() {
  if (typeof haptic === 'function') haptic('success');
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel prowelcome" role="dialog" aria-label="Welcome to Pro"><div class="pw-star">${LOGO(64)}</div><h2>You’re ${tierName()}.</h2><p class="muted">${isMax() ? 'Year in review, Max themes, trip reports, automatic reminders and every theme are' : 'Trip reports, automatic reminders and every theme are'} unlocked on this device${S.sync && S.sync.key ? ' and every device signed in to your account' : ''}.</p>${S.pro.license ? `<div class="pw-key"><span class="faint">Your license key</span><b class="num">${esc(S.pro.license)}</b><button class="gbtn sm" data-a="procopykey">${ms('content_copy', 16)} Copy</button></div>` : ''}<button class="gbtn pro" data-a="closemodal" style="width:100%;min-height:46px;margin-top:8px">Lovely</button></div></div>` };
  render();
}
async function startCheckout(which) {
  if (PRO.busy) return; PRO.busy = true; PRO.err = ''; render();
  try {
    if (!S.pro.id) { S.pro.id = proIdNew(); save(); }
    const want = which === 'max' || which === 'pro' ? which : (plan === 'max' ? 'max' : 'pro');
    if (PRO_PREVIEW) {                              // the Claude preview: pretend checkout went through, no money moves
      S.settings.proPreview = true; S.settings.previewTier = want; save();
      say(`Preview: ${want === 'max' ? 'Max' : 'Pro'} unlocked. No payment was taken.`, null, { icon: 'workspace_premium' }); welcomePro(); return;
    }
    if (want === 'max' && isPro() && !isMax() && !PRO_PREVIEW) {   // already paying for Pro: switch the plan, charged only the difference
      const j = await proApi('upgrade', { id: S.pro.id, plan: 'max' });
      Object.assign(S.pro, { plan: 'max', pro: true, status: j.status || S.pro.status, until: j.until || S.pro.until }); save();
      say('Welcome to Max. You’re only charged the difference.', null, { icon: 'workspace_premium' }); welcomePro(); return;
    }
    const j = await proApi('checkout', { id: S.pro.id, plan: want });
    openOut(j.url);
    PRO.waiting = Date.now(); clearInterval(PRO.poll);
    PRO.poll = setInterval(() => { if (Date.now() - PRO.waiting > 20 * 6e4) proStopWaiting(), render(); else refreshPro(); }, 3000);
  } catch (e) {
    if (e.message === 'already_pro') { refreshPro(false); }
    else if (e.message === 'no_subscription') PRO.err = 'Your Pro was restored from a key, so upgrade from Manage or cancel.';
    else PRO.err = e.message === 'no_server' ? 'Payments switch on when the Owestar server is connected (Settings › Your account).' : e.message === 'payments_not_configured' || e.message === 'price_not_configured' ? 'Payments aren’t switched on on this server yet.' : 'Couldn’t start checkout. Check your connection and try again.';
  } finally { PRO.busy = false; render(); }
}
function openOut(url) { if (!/^https:\/\//.test(url)) return; if (DESK && DESK.openExternal) DESK.openExternal(url); else { const w = window.open(url, '_blank', 'noopener'); if (!w) location.href = url; } }
async function openPortal() { try { const j = await proApi('portal', { id: S.pro.id }); openOut(j.url); } catch (e) { say(e.message === 'no_subscription' ? 'There’s no subscription to manage on this device.' : 'Couldn’t open billing. Try again in a moment.'); } }
async function redeemKey(key) {
  const k = String(key || '').trim().toUpperCase().replace(/\s+/g, '');
  if (/^FAM-/.test(k) && typeof familyJoin === 'function') return familyJoin(k);
  if (!/^OWE-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(k)) { PRO.err = 'License keys look like OWE-ABCD-EFGH-JKLM. Family invites start with FAM-.'; render(); return; }
  PRO.busy = true; PRO.err = ''; render();
  try { const j = await proApi('redeem', { license: k }); S.pro = { id: j.id, pro: j.pro, status: j.status, plan: j.plan, until: j.until, license: j.license, checked: Date.now() }; save(); modal = null; if (isPro()) welcomePro(); else { PRO.err = 'That key is valid, but its subscription has ended.'; render(); } }
  catch (e) { PRO.err = e.message === 'unknown_license' ? 'We couldn’t find that key. Check it and try again.' : e.message === 'no_server' ? 'Connect to the Owestar server first.' : 'Couldn’t check the key. Try again in a moment.'; }
  finally { PRO.busy = false; render(); }
}

// ---------- the paywall: one calm sheet, shown when someone reaches for a Pro feature ----------
const PRO_WHY = {
  report: ['Trip reports are part of Pro', 'A clean one-page PDF and a spreadsheet of every expense, ready to send to the group.', 'description', 'pro'],
  reminders: ['Automatic reminders are part of Pro', 'Owestar nudges people before you have to ask, and stops when a nudge isn’t landing.', 'notifications_active', 'pro'],
  themes: ['Themes are part of Pro', 'Every accent colour, so Owestar looks like yours.', 'palette', 'pro'],
  saver_pro: ['Dreamscape is part of Pro', 'A Japanese night under a full moon for your screen saver. Free has five calm colours.', 'bedtime', 'pro'],
  saver_max: ['Every screen saver is part of Max', 'Galaxy, Aurora, Modern, Liquid Chrome, Dreamscape and Energy, all six live scenes.', 'bedtime', 'max'],
  maxthemes: ['Max themes are part of Max', 'Gold, Aurora and Midnight, three colours only Max members get.', 'auto_awesome', 'max'],
  recap: ['Year in review is part of Max', 'Your year of shared money as a few beautiful cards: what you split, with whom, and what it saved you.', 'auto_awesome', 'max'],
  family: ['Max Family is part of Max', 'Share everything in Max with up to 5 people: your partner, your roommates, your kids. They don’t pay a thing.', 'family_restroom', 'max'],
  budgets: ['Monthly budgets are part of Max', 'Set a monthly limit for food, going out or anything else. Owestar tells you at 80% and when you go over.', 'savings', 'max'],
  subs: ['Subscription check-up is part of Max', 'See what every subscription costs you in a year, what renews in the next 30 days, and which ones you’re paying alone.', 'event_repeat', 'max'],
  plan: ['Pay in parts is part of Max', 'Split a big debt into weekly or monthly payments. Owestar reminds you before each one.', 'calendar_month', 'max'],
  statement: ['The yearly statement is part of Max', 'Every expense of the year across all your groups, as a clean PDF and a spreadsheet. Handy for taxes and records.', 'receipt_long', 'max'],
  trash: ['A full year of Recently deleted', 'Max keeps deleted expenses for a year instead of 30 days, so nothing is ever really lost.', 'restore_from_trash', 'max'],
};
const FEATS = {
  pro: [['description', 'Trip reports', 'A clean PDF and a spreadsheet for any group'], ['bedtime', 'Dreamscape screen saver', 'A moonlit Japanese night, live on your screen'], ['notifications_active', 'Automatic reminders', 'Friends get nudged before you have to ask'], ['palette', 'Every theme', 'All seven accent colours']],
  max: [['workspace_premium', 'Everything in Pro', 'Reports, reminders and every theme'], ['family_restroom', 'Max Family', 'Share Max with up to 5 people, at no extra cost'], ['bedtime', 'Every screen saver', 'All six live scenes, from Galaxy to Energy'], ['savings', 'Monthly budgets', 'Set a limit per category and get a heads-up at 80%'], ['event_repeat', 'Subscription check-up', 'What every subscription really costs you a year, and what to split'], ['calendar_month', 'Pay in parts', 'Turn a big debt into weekly or monthly payments, with reminders'], ['receipt_long', 'Yearly statement', 'Every expense of the year as a PDF and spreadsheet'], ['auto_awesome', 'Year in review', 'Your year of splitting, as cards to share'], ['brush', 'Max-only themes', 'Gold, Aurora and Midnight'], ['restore_from_trash', 'A year of Recently deleted', 'Instead of 30 days']],
};
function needPro(feature) {
  const [t, d, ic, tier] = PRO_WHY[feature] || ['This is part of Pro', '', 'workspace_premium', 'pro'];
  if (tier === 'max' ? isMax() : isPro()) return true;
  if (typeof haptic === 'function') haptic('select');
  plan = tier === 'max' ? 'max' : 'pro';
  const T = TIERS[tier], up = tier === 'max' && isPro();
  const list = (tier === 'max' ? FEATS.max.slice(1) : FEATS.pro).map(([, f]) => `<li>${ms('check', 18)} ${f}</li>`).join('');
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel paywall ${tier}" role="dialog" aria-label="${esc(t)}">
    <div class="pwhero"><span class="pwic">${ms(ic, 26)}</span><span class="gold ${tier}">${T.name}</span></div><h2>${esc(t)}</h2><p class="muted">${esc(d)}</p>
    <ul class="pwlist">${tier === 'max' ? `<li>${ms('check', 18)} Everything in Pro</li>` : ''}${list}<li class="faint">${ms('check', 18)} Splitting, scanning, chat and sync stay free</li></ul>
    <div class="pwprice"><b class="num">${money2(T.month)}</b><span>a month</span></div><div class="faint" style="margin:-2px 0 14px">billed ${money2(T.year)} a year</div>
    <button class="gbtn pro ${tier}" data-a="probuy" data-p="${tier}" style="width:100%;min-height:48px">${up ? 'Upgrade to Max' : S.pro.trialUsed ? `Get ${T.name}` : 'Try free for 7 days'}</button>
    <div class="faint" style="text-align:center;margin-top:8px">${up ? 'You’re only charged the difference.' : S.pro.trialUsed ? 'Cancel anytime.' : `Then ${money2(T.year)} a year. Cancel anytime before and you won’t be charged.`}</div>
    <div class="row" style="justify-content:center;gap:16px;margin-top:12px"><button class="lnk" data-a="closemodal">Not now</button><button class="lnk" data-a="nav" data-v="pro">Compare plans</button></div></div></div>` };
  render(); return false;
}
const needMax = f => needPro(f);

// ---------- the Pro screen ----------
let PER = 'month';                                      // how prices are shown: per month or per year (both are billed yearly)
proScreen = function () {
  const p = S.pro, on = isPro(), max = isMax(), preview = PRO_PREVIEW && S.settings.proPreview !== false;
  const fmtD = t => t ? new Date(t).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '';
  if (plan !== 'pro' && plan !== 'max') plan = on && !max ? 'max' : 'pro';
  const head = `<div class="prohead">${LOGO(64)}<h2>${wordmark(44)}<span class="gold ${max ? 'max' : ''}">${on ? tierName() : 'Premium'}</span></h2><div class="muted">${on ? (preview ? 'Everything is unlocked in this preview, so you can try it all.' : max ? 'Thank you. Everything is unlocked.' : 'Thank you for going Pro.') : 'Splitting is free forever. These are the extras.'}</div></div>`;
  const featList = k => FEATS[k].map(([i, t, s]) => `<div class="feat">${ms(i)}<div class="grow"><div class="ft">${t}</div><div class="muted">${s}</div></div></div>`).join('');
  const waiting = PRO.waiting ? `<div class="card prowait"><div class="grow"><b class="shimmer">Waiting for Stripe to confirm…</b><div class="muted">Finish checkout in your browser. ${plan === 'max' ? 'Max' : 'Pro'} switches on here the moment it’s done.</div></div><button class="gbtn sm" data-a="prorefresh">Check now</button></div>` : '';
  const per = `<div class="seg inline perseg" role="group" aria-label="Show prices"><button data-a="per" data-k="month" aria-pressed="${PER === 'month'}">Per month</button><button data-a="per" data-k="year" aria-pressed="${PER === 'year'}">Per year</button></div>`;
  const tierCard = k => { const T = TIERS[k], sel = plan === k, cur = on && (k === 'max' ? max : !max) && !preview;
    return `<button class="card tier ${k}" data-a="plan" data-p="${k}" aria-pressed="${sel}">
      <div class="trow1"><span class="gold ${k}">${T.name}</span>${k === 'max' ? '<span class="tbadge">Best value</span>' : '<span class="tbadge soft">Most popular</span>'}${cur ? '<span class="tbadge cur">Your plan</span>' : ''}<span class="grow"></span>${ms(sel ? 'radio_button_checked' : 'radio_button_unchecked')}</div>
      <div class="tprice"><b class="num">${money2(PER === 'month' ? T.month : T.year)}</b><span>${PER === 'month' ? 'a month' : 'a year'}</span></div>
      <div class="faint tbill">${PER === 'month' ? `billed ${money2(T.year)} a year` : `that’s ${money2(T.month)} a month`}</div>
      <div class="muted ttag">${T.tag}</div>
      <div class="tfeats">${featList(k)}</div></button>`; };
  const T = TIERS[plan], up = on && !max && plan === 'max', curT = on ? (max ? 'max' : 'pro') : null, down = preview && on && max && plan === 'pro';
  const cta = on && plan === curT ? '' : down ? `<button class="gbtn ghost" data-a="probuy" data-p="pro" style="width:100%;min-height:48px;margin-top:16px">Preview as Pro instead</button>` : on && !up ? '' : `<button class="gbtn pro ${plan}" data-a="probuy" data-p="${plan}" style="width:100%;min-height:50px;margin-top:16px;font-size:15px" ${PRO.busy ? 'disabled' : ''}>${PRO.busy ? '<span class="spin"></span> Opening checkout…' : up ? 'Upgrade to Max' : p.trialUsed ? `Get ${T.name} · ${money2(T.month)} a month` : `Try ${T.name} free for 7 days`}</button>
    <div class="faint" style="text-align:center;margin-top:10px">${up ? `Switches today. You’re only charged the difference for the rest of your year.` : p.trialUsed ? `${money2(T.year)} a year. Cancel anytime.` : `Free for 7 days, then ${money2(T.year)} a year (${money2(T.month)} a month). Cancel anytime before and you won’t be charged.`} ${typeof STORE_BUILD !== 'undefined' && STORE_BUILD ? '' : 'Payments by Stripe.'}</div>`;
  const status = !on ? '' : preview ? 'Preview' : p.status === 'trialing' ? `Free trial until ${fmtD(p.until)}` : p.cancelAtEnd || p.status === 'canceled' ? `Ends ${fmtD(p.until)}` : p.status === 'past_due' ? 'Payment didn’t go through. Stripe will retry; update your card to keep it.' : p.until ? `Renews ${fmtD(p.until)}` : 'Active';
  const mine = on ? `<div class="card prostat"><div class="row"><div class="grow"><div class="faint">Your plan</div><b>${preview ? tierName() + ' preview' : tierName()}</b></div><span class="pill">${esc(status)}</span></div>
      ${p.license && !preview ? `<div class="pkey"><div class="grow"><div class="faint">License key</div><b class="num">${esc(p.license)}</b><div class="faint" style="font-size:12.5px;margin-top:2px">Type it on another device under Premium › Restore to unlock it there too.</div></div><button class="gbtn sm" data-a="procopykey">${ms('content_copy', 16)} Copy</button></div>` : ''}
      ${preview ? `<div class="faint" style="margin-top:12px">In the real app this shows your plan, renewal date and license key.</div><button class="gbtn ghost" data-a="propreview" style="margin-top:12px">${ms('lock', 18)} Lock Premium to see the paywall</button>` : `<div class="row" style="gap:8px;margin-top:16px"><button class="gbtn" data-a="proportal">${ms('credit_card', 18)} Manage or cancel</button><button class="gbtn ghost" data-a="prorefresh">${ms('sync', 18)} Refresh</button></div>`}</div>` : '';
  const tiers = max && !preview ? `<div class="card profeat">${featList('max')}</div>` : `<div class="row" style="justify-content:space-between;align-items:center;margin:4px 0 10px"><b>Choose a plan</b>${per}</div><div class="tiers">${tierCard('pro')}${tierCard('max')}</div>`;
  return bar(BRAND + ' Premium', true, '', true) + body(`${head}${mine}${waiting}${tiers}
    ${PRO.err ? `<div class="err" style="margin-top:12px">${esc(PRO.err)}</div>` : ''}${cta}
    ${on ? '' : `<div class="card restore"><div class="grow"><b>Already a member, or invited to a Max Family?</b><div class="muted">Enter your license key or family invite code.</div></div><div class="row" style="gap:8px;margin-top:10px"><input class="field" id="pro-key" placeholder="OWE-… or FAM-…" autocomplete="off" spellcheck="false" style="text-transform:uppercase;letter-spacing:.06em"><button class="gbtn" data-a="proredeem" ${PRO.busy ? 'disabled' : ''}>Restore</button></div></div>`}
    ${PRO_PREVIEW && !(S.settings.proPreview !== false) ? `<div class="faint" style="text-align:center;margin-top:16px">Preview: Premium is switched off so you can see the paywall. <button class="lnk" data-a="propreview">Unlock again</button></div>` : ''}`, true);
};
if (!KEEP_IDS.includes('pro-key')) KEEP_IDS.push('pro-key');

function proClick(a, t) {
  if (a === 'probuy') { const which = t.dataset.p || plan; if (route.v !== 'pro') { modal = null; go({ v: 'pro', from: route.v }); } startCheckout(which); return true; }
  if (a === 'trial') { startCheckout(plan); return true; }
  if (a === 'proredeem') { redeemKey(document.getElementById('pro-key')?.value); return true; }
  if (a === 'proportal') { openPortal(); return true; }
  if (a === 'prorefresh') { refreshPro(false); return true; }
  if (a === 'procopykey') { copy(S.pro.license || '', 'License key copied'); return true; }
  if (a === 'per') { PER = t.dataset.k === 'year' ? 'year' : 'month'; render(); return true; }
  if (a === 'recap') { if (needMax('recap')) recapModal(); return true; }
  if (a === 'propreview') { S.settings.proPreview = S.settings.proPreview === false; if (S.settings.proPreview) S.settings.previewTier = 'max'; save(); render(); return true; }
  // themes are Pro (the default accent stays free); Gold, Aurora and Midnight are Max
  if (a === 'accent' && +t.dataset.i >= 7 && !isMax()) { needMax('maxthemes'); return true; }
  if (a === 'accent' && +t.dataset.i !== 6 && !isPro()) { needPro('themes'); return true; }
  return false;
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a]'); if (t && proClick(t.dataset.a, t)) { e.stopPropagation(); e.preventDefault(); } }, true);
// Pro features check the entitlement where they start.
if (typeof saveReport === 'function') { const _sr = saveReport; saveReport = function (g) { if (!needPro('report')) return; return _sr(g); }; }
// Lost Pro (cancelled, refunded): the chosen accent quietly returns to the default.
setInterval(() => { const a = S.settings.accent; if (a == null || !S.pro.id) return; if ((!isPro() && a !== 6) || (!isMax() && a >= 7)) { S.settings.accent = isPro() ? 3 : 6; save(); render(); } }, 6e4);
setInterval(() => refreshPro(), 6 * 36e5);
setTimeout(() => refreshPro(), 2500);
window.addEventListener('focus', () => { if (PRO.waiting) refreshPro(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && PRO.waiting) refreshPro(); });
// Pro-only controls carry a small lock while Pro is off.
{ const _rp = render; render = function () { const r = _rp.apply(this, arguments); app.classList.toggle('nopro', !isPro()); app.classList.toggle('nomax', !isMax()); return r; }; }

// ---------- Max: Year in review ----------
function recapData() {
  const y = new Date().getFullYear(), from = new Date(y, 0, 1).getTime();
  let spent = 0, n = 0, biggest = null, settles = 0, cur = (S.groups[0] && S.groups[0].cur) || '$';
  const byCat = {}, withWho = {}, byMonth = Array(12).fill(0);
  S.groups.forEach(g => g.expenses.forEach(e => { if (e.date < from) return; if (e.settle) { settles++; return; } if (g.cur !== cur) return;
    const sh = share(e, me(g)); n++; spent += sh; byCat[e.cat] = (byCat[e.cat] || 0) + sh; byMonth[new Date(e.date).getMonth()] += sh;
    if (!biggest || e.amount > biggest.e.amount) biggest = { e, g };
    Object.keys(e.values || {}).concat(Object.keys(payersOf(e))).forEach(k => { if (k !== me(g)) withWho[name(g, k)] = (withWho[name(g, k)] || 0) + 1; }); }));
  const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0], buddy = Object.entries(withWho).sort((a, b) => b[1] - a[1])[0];
  const bestM = byMonth.indexOf(Math.max(...byMonth));
  return { y, cur, spent, n, biggest, settles, topCat, buddy, bestM, groups: S.groups.filter(g => g.expenses.some(e => e.date >= from)).length, byMonth };
}
let RECAP = 0;
function recapModal() {
  RECAP = 0; const d = recapData(), m = v => formatMoney(v, d.cur);
  const cards = d.n ? [
    ['auto_awesome', `Your ${d.y}, squared`, `<b class="big num">${m(d.spent)}</b><span>your share of ${d.n} expense${d.n === 1 ? '' : 's'} across ${d.groups} group${d.groups === 1 ? '' : 's'}</span>`],
    ['category', 'Where it went', d.topCat ? `${tile(d.topCat[0], 56)}<b class="big">${esc(catOf(d.topCat[0]).label)}</b><span>${m(d.topCat[1])}, your biggest category</span>` : '<span>Nothing categorised yet</span>'],
    ['group', 'Your splitting partner', d.buddy ? `<b class="big">${esc(d.buddy[0])}</b><span>in ${d.buddy[1]} expense${d.buddy[1] === 1 ? '' : 's'} with you. Send them this.</span>` : '<span>Add a friend to an expense to find out</span>'],
    ['star', 'The big one', d.biggest ? `<b class="big num">${m(d.biggest.e.amount)}</b><span>${esc(d.biggest.e.desc)} · ${esc(d.biggest.g.name)}</span>` : ''],
    ['bolt', 'Busiest month', `<b class="big">${MONTHS[d.bestM]}</b><div class="rbars">${d.byMonth.map((v, i) => `<i style="height:${(v / Math.max(1, ...d.byMonth) * 100).toFixed(0)}%" class="${i === d.bestM ? 'on' : ''}"></i>`).join('')}</div>`],
    ['handshake', 'Squared up', `<b class="big num">${d.settles}</b><span>payment${d.settles === 1 ? '' : 's'} settled. Everyone square, every time.</span>`],
  ] : [['auto_awesome', `Your ${d.y} starts here`, '<span>Add a few expenses and your Year in review fills itself in.</span>']];
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel recap" role="dialog" aria-label="Year in review">
    <div class="rdots">${cards.map((_, i) => `<i class="${i <= RECAP ? 'on' : ''}"></i>`).join('')}</div>
    ${cards.map(([ic, h, b], i) => `<section class="rcard ${i === RECAP ? 'now' : i < RECAP ? 'past' : ''}" aria-hidden="${i !== RECAP}">${ms(ic, 28)}<h3>${h}</h3><div class="rbody">${b}</div></section>`).join('')}
    <div class="row" style="gap:8px;margin-top:16px"><button class="gbtn ghost" data-a="recapgo" data-d="-1" ${RECAP ? '' : 'disabled'}>${ms('arrow_back', 18)}</button><span class="grow"></span>${RECAP < cards.length - 1 ? `<button class="gbtn pro max" data-a="recapgo" data-d="1">Next</button>` : `<button class="gbtn pro max" data-a="recapshare">${ms('ios_share', 18)} Share</button>`}</div></div></div>`, n: cards.length, text: () => `My ${d.y} on Owestar: ${m(d.spent)} split across ${d.n} expenses${d.buddy ? `, mostly with ${d.buddy[0]}` : ''}. Everyone square.` };
  render();
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a]'); if (!t || !modal || !modal.n) return;
  if (t.dataset.a === 'recapgo') { e.stopPropagation(); RECAP = Math.max(0, Math.min(modal.n - 1, RECAP + +t.dataset.d)); if (typeof haptic === 'function') haptic('select'); render(); }
  if (t.dataset.a === 'recapshare') { e.stopPropagation(); const s = modal.text(); if (navigator.share) navigator.share({ text: s }).catch(() => {}); else copy(s, 'Copied your year'); } }, true);
