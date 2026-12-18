// In-app checkout: the card form is Stripe's Payment Element drawn inside Owestar, so nobody is sent to another page.
// Card details go straight from Stripe's secure field to Stripe; Owestar never sees them.
// Falls back to the hosted Stripe page only if the card form can't load (offline, blocked script) or payments aren't set up for the form yet.
// Not used inside the App Store / Play builds, where the stores' own billing is required (see qol.js).
const CK = { busy: false, stripe: null, els: null };
function ckLoadStripe() {
  return new Promise((res, rej) => {
    if (window.Stripe) return res(window.Stripe);
    const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.async = true;
    s.onload = () => window.Stripe ? res(window.Stripe) : rej(new Error('stripe_missing')); s.onerror = () => rej(new Error('stripe_blocked'));
    document.head.appendChild(s); setTimeout(() => rej(new Error('stripe_timeout')), 12000);
  });
}
function ckClose() { document.getElementById('ckover')?.remove(); CK.els = null; CK.busy = false; }
function ckErr(msg) { const e = document.getElementById('ck-err'); if (e) { e.textContent = msg || ''; e.hidden = !msg; } }
function ckBusy(on, label) { const b = document.getElementById('ck-pay'); if (b) { b.disabled = on; b.textContent = on ? 'Processing…' : label; } }
async function inAppCheckout(want) {
  let cfg;
  try { cfg = await proApi('config'); } catch (e) { return 'fallback'; }
  if (!cfg || !cfg.ready || !cfg.publishableKey) return 'fallback';
  let StripeJS;
  try { StripeJS = await ckLoadStripe(); } catch (e) { return 'fallback'; }
  let it;
  try { it = await proApi('intent', { id: S.pro.id, plan: want }); }
  catch (e) { if (e.message === 'already_pro') { refreshPro(false); return 'done'; } return e.message === 'payments_not_configured' || e.message === 'price_not_configured' ? 'fallback' : Promise.reject(e); }
  const dark = document.getElementById('app')?.classList.contains('dark') || matchMedia('(prefers-color-scheme: dark)').matches;
  const stripe = CK.stripe = StripeJS(it.publishableKey || cfg.publishableKey);
  const els = CK.els = stripe.elements({ clientSecret: it.clientSecret, appearance: { theme: dark ? 'night' : 'stripe', variables: { colorPrimary: '#5E43C8', fontFamily: 'DM Sans, system-ui, sans-serif', borderRadius: '12px' } } });
  const name = want === 'max' ? 'Max' : 'Pro', price = want === 'max' ? '$24.99' : '$15', trial = it.trialDays > 0;
  const label = trial ? `Start ${it.trialDays}-day free trial` : `Pay ${price}`;
  const ov = document.createElement('div'); ov.id = 'ckover'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Checkout');
  ov.innerHTML = `<div class="ckpanel"><button class="ckx" id="ck-x" aria-label="Close">${ms('close')}</button>
    <div class="ckhead"><span class="ckbadge">${ms('workspace_premium', 22)}</span><div><div class="ckt">Owestar ${name}</div><div class="cks">${trial ? `${it.trialDays} days free, then ${price} a year` : `${price} a year`}. Cancel any time.</div></div></div>
    <div id="ck-mount" class="ckmount"></div><div id="ck-err" class="ckerr" hidden></div>
    <button class="gbtn pro ckpay" id="ck-pay">${label}</button>
    <div class="cknote">${ms('lock', 14)} Secured by Stripe. ${trial ? 'You won’t be charged today.' : ''} Your card details never touch Owestar.</div></div>`;
  document.body.appendChild(ov);
  document.getElementById('ck-x').onclick = ckClose; ov.addEventListener('mousedown', e => { if (e.target === ov && !CK.busy2) ckClose(); });
  els.create('payment').mount('#ck-mount');
  const done = await new Promise(resolve => {
    const x = document.getElementById('ck-x'); const orig = x.onclick; x.onclick = () => { orig(); resolve('closed'); };
    document.getElementById('ck-pay').onclick = async () => {
      ckErr(''); ckBusy(true, label); CK.busy2 = true;
      try {
        const sub = await els.submit?.(); if (sub && sub.error) throw new Error(sub.error.message);
        const args = { elements: els, clientSecret: it.clientSecret, redirect: 'if_required', confirmParams: { return_url: (typeof OWESTAR_SITE !== 'undefined' ? OWESTAR_SITE : location.origin) + '/pro.html?done=1' } };
        const r = it.kind === 'setup' ? await stripe.confirmSetup(args) : await stripe.confirmPayment(args);
        if (r && r.error) throw new Error(r.error.message || 'Your card was declined.');
        resolve('paid');
      } catch (e) { ckErr(e.message || 'Something went wrong. Try again.'); ckBusy(false, label); CK.busy2 = false; }
    };
  });
  if (done !== 'paid') { ckClose(); return 'closed'; }
  document.getElementById('ck-pay').textContent = 'Activating…';
  for (let i = 0; i < 20; i++) { await refreshPro(true); if (isPro()) break; await new Promise(r => setTimeout(r, 1000)); }
  ckClose();
  if (isPro()) { say(`Welcome to ${name}. Thank you!`, null, { icon: 'workspace_premium' }); welcomePro(); } else say('Payment received. Your plan will unlock in a moment.', null, { icon: 'schedule' });
  return 'done';
}
{ const _sc = startCheckout; startCheckout = async function (which) {
  if (PRO_PREVIEW || (typeof STORE_BUILD !== 'undefined' && STORE_BUILD) || S.settings.hostedCheckout || CK.busy) return _sc.apply(this, arguments);
  const want = which === 'max' || which === 'pro' ? which : (typeof plan !== 'undefined' && plan === 'max' ? 'max' : 'pro');
  if (want === 'max' && isPro() && !isMax()) return _sc.apply(this, arguments);   // plan switch keeps its own path
  if (!S.pro.id) { S.pro.id = proIdNew(); save(); }
  CK.busy = true; PRO.busy = true; PRO.err = ''; render();
  let r = 'fallback';
  try { r = await inAppCheckout(want); }
  catch (e) { PRO.err = 'Couldn’t start checkout. Try again in a moment.'; r = 'error'; }
  finally { PRO.busy = false; CK.busy = false; render(); }
  if (r === 'fallback') {
    // While you're building on your own computer, don't bounce to Stripe's page: say what to switch on, once.
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !S.settings.hostedCheckout && !window.__ALLOW_HOSTED) {
      say('The card form isn’t switched on for your server yet. In the project folder run: npm run server:stripe', null, { icon: 'credit_card', noUndo: true, ms: 9000 }); return;
    }
    return _sc.apply(this, arguments);
  }
}; }
