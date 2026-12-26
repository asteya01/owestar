// RevenueCat: purchases made in the App Store and Google Play land in the same ledger as Stripe's, so Pro and Max
// follow a person to every device (the phone app signs RevenueCat in with the person's Pro ID).
//
//   POST /pro/rc/webhook   RevenueCat calls this on every purchase, renewal, cancel, refund and expiry.
//   POST /pro/rc/sync      { id }  The app asks "what does the store say about me?" right after a purchase or Restore.
//
// Secrets (set with `npm run server:growth`):
//   RC_WEBHOOK_AUTH   the "Authorization header value" you paste into RevenueCat > Integrations > Webhooks
//   RC_SECRET         RevenueCat secret API key (sk_...), used only for /sync
// Test hook: RC_API (defaults to https://api.revenuecat.com). Without these secrets this does nothing and says so.

const HDR = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...HDR } });
const HEX = /^[a-f0-9]{32}$/;

const same = (a, b) => { a = String(a || ''); b = String(b || ''); if (a.length !== b.length || !a) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/** Which Owestar plan a store product or entitlement is. Product ids look like owestar_pro_yearly / owestar_max_yearly. */
export const rcPlan = (productId, entitlements) => (/max/i.test(productId || '') || (entitlements || []).includes('max')) ? 'max' : 'pro';

/** The Pro ID inside a RevenueCat event: the app signs in with it, so it is the app_user_id (or one of its aliases). */
export function rcAcct(ev) { return [ev.app_user_id, ev.original_app_user_id, ...(ev.aliases || [])].find(x => HEX.test(String(x || ''))) || null; }

/** One webhook event -> the ledger change it means, or null when it changes nothing. Pure, so it is easy to test. */
export function rcPatch(ev, now = Date.now()) {
  if (!ev || !ev.type) return null;
  const until = typeof ev.expiration_at_ms === 'number' ? ev.expiration_at_ms : null;
  const plan = rcPlan(ev.new_product_id || ev.product_id, ev.entitlement_ids);
  const live = ev.period_type === 'TRIAL' ? 'trialing' : 'active';
  switch (ev.type) {
    case 'INITIAL_PURCHASE': return { status: live, plan, until, cancel_end: 0, ...(ev.period_type === 'TRIAL' || ev.period_type === 'INTRO' ? { trial_used: 1 } : {}) };
    case 'RENEWAL': case 'UNCANCELLATION': case 'PRODUCT_CHANGE': case 'SUBSCRIPTION_EXTENDED': case 'REFUND_REVERSED': case 'TEMPORARY_ENTITLEMENT_GRANT':
      return { status: live, plan, until, cancel_end: 0 };
    case 'CANCELLATION':       // turned off renewal (still paid until the end), or refunded by support (stops now)
      return ev.cancel_reason === 'CUSTOMER_SUPPORT' ? { status: 'refunded', until: now, cancel_end: 0 } : { cancel_end: 1, ...(until ? { until } : {}) };
    case 'BILLING_ISSUE': return { status: 'past_due', ...(until ? { until } : {}) };
    case 'EXPIRATION': case 'SUBSCRIPTION_PAUSED': return { status: 'canceled', until: Math.min(until || now, now), cancel_end: 0 };
    default: return null;      // TEST, TRANSFER, experiments and the rest change nothing here
  }
}

/** RevenueCat's "subscriber" record (what /sync fetches) -> the ledger change, or null when there is no store purchase at all. */
export function rcFromSubscriber(sub, now = Date.now()) {
  const ents = (sub && sub.entitlements) || {}, subs = (sub && sub.subscriptions) || {};
  const rows = Object.entries(ents).filter(([k]) => k === 'pro' || k === 'max').map(([k, e]) => ({ k, e, exp: e.expires_date ? Date.parse(e.expires_date) : Infinity }));
  if (!rows.length) return null;
  const live = rows.filter(r => r.exp > now).sort((a, b) => (b.k === 'max') - (a.k === 'max'))[0];
  const pick = live || rows.sort((a, b) => b.exp - a.exp)[0];
  const s = subs[pick.e.product_identifier] || {};
  if (!live) return { status: 'canceled', plan: pick.k, until: Number.isFinite(pick.exp) ? pick.exp : now, cancel_end: 0 };
  if (s.refunded_at) return { status: 'refunded', plan: pick.k, until: now, cancel_end: 0 };
  const billing = s.billing_issues_detected_at && !s.unsubscribe_detected_at;
  return { status: billing ? 'past_due' : s.period_type === 'trial' ? 'trialing' : 'active', plan: pick.k, until: Number.isFinite(pick.exp) ? pick.exp : null, cancel_end: s.unsubscribe_detected_at ? 1 : 0, ...(s.period_type === 'trial' || s.period_type === 'intro' ? { trial_used: 1 } : {}) };
}

const lastSync = new Map();    // best effort per server instance: Pro ID -> time of the last pull

export async function handleRC(req, env, op, call, h) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HDR });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  if (op === 'webhook') {
    if (!env.RC_WEBHOOK_AUTH) return json({ error: 'rc_not_configured', setup: true }, 503);
    const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!same(got, env.RC_WEBHOOK_AUTH.replace(/^Bearer\s+/i, ''))) return json({ error: 'unauthorized' }, 401);
    let body; try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
    const ev = body && body.event; if (!ev || !ev.id) return json({ error: 'no_event' }, 400);
    const patch = rcPatch(ev), acct = rcAcct(ev);
    if (!patch) return json({ ok: true, ignored: ev.type });
    if (!acct) return json({ ok: true, ignored: 'no_pro_id' });          // an anonymous store user: nothing to attach it to yet; /sync picks it up after sign-in
    const r = await call('rcApply', { acct, patch, evId: ev.id, ts: ev.event_timestamp_ms });
    if (r.applied) await h.notifyRC(env, ev);
    return json({ ok: true, ...r });
  }

  if (op === 'sync') {
    if (!env.RC_SECRET) return json({ error: 'rc_not_configured', setup: true }, 503);
    const d = await req.json().catch(() => ({})), acct = String(d.id || '');
    if (!HEX.test(acct)) return json({ error: 'bad_id' }, 400);
    const now = Date.now();
    if (now - (lastSync.get(acct) || 0) < 4000) { const e = await call('get', { acct }); return json({ ...h.view(e), throttled: true }); }
    lastSync.set(acct, now); if (lastSync.size > 4000) lastSync.clear();
    const day = new Date(now).toISOString().slice(0, 10);
    const lim = await call('use', { k: 'rcsync:' + acct, m: day, limit: 60, keep: day });
    if (!lim.ok) return json({ error: 'slow_down' }, 429);
    let sub;
    try {
      const r = await fetch((env.RC_API || 'https://api.revenuecat.com') + '/v1/subscribers/' + encodeURIComponent(acct), { headers: { authorization: 'Bearer ' + env.RC_SECRET, 'content-type': 'application/json' }, signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      if (!r.ok) return json({ error: 'rc_error', status: r.status }, 502);
      sub = (await r.json()).subscriber;
    } catch { return json({ error: 'rc_unreachable' }, 502); }
    const patch = rcFromSubscriber(sub, now);
    if (patch) await call('rcApply', { acct, patch, ts: now });
    else {                                                         // no store purchase: leave Stripe and license holders alone
      const cur = await call('get', { acct });
      if (cur && cur.src === 'rc' && h.proActive(cur)) await call('rcApply', { acct, patch: { status: 'canceled', until: now, cancel_end: 0 }, ts: now });
    }
    return json(h.view(await call('get', { acct })));
  }
  return json({ error: 'not_found' }, 404);
}
