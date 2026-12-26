// Owestar Pro: payments through Stripe, entitlements kept in one small ledger (a Durable Object with SQLite).
//
// Nobody needs an account. Each buyer gets a random Pro ID (128-bit, kept on their devices and synced with their
// data) and a license key they can type on any other device. Stripe tells us what happened through signed
// webhooks; the apps only ever ask "is this Pro ID active?".
//
// Secrets (set with `npx wrangler secret put NAME`):
//   STRIPE_SECRET            sk_live_... or sk_test_...
//   STRIPE_WEBHOOK_SECRET    whsec_... from the webhook endpoint you create in Stripe
// Also secrets, set for you by payments-setup.mjs: STRIPE_PRICE_PRO ($15 a year), STRIPE_PRICE_MAX ($24.99 a year), STRIPE_PORTAL_CONFIG.
// Vars (wrangler.toml): TRIAL_DAYS, SITE_URL
// Older subscriptions on STRIPE_PRICE_YEAR / STRIPE_PRICE_MONTH keep working and count as Pro.

const HDR = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' };
import { notifyOwner, notifyRC } from './notify.js';
import { handleRC } from './rc.js';
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...HDR } });
export const isId = s => /^[a-f0-9]{32}$/.test(String(s || ''));
const GRACE = 7 * 864e5;          // a failed renewal keeps Pro for a week while Stripe retries the card

export function proActive(e, now = Date.now()) {
  if (!e) return false;
  if (e.status === 'active' || e.status === 'trialing') return true;
  if (e.status === 'past_due') return (e.until || 0) + GRACE > now;
  if (e.status === 'canceled') return (e.until || 0) > now;   // paid through the end of the period
  return false;                                                // refunded, unpaid, incomplete
}
export const tierOf = plan => plan === 'max' ? 'max' : 'pro';
export const view = e => e ? { pro: proActive(e), max: proActive(e) && e.plan === 'max', tier: proActive(e) ? tierOf(e.plan) : null, status: e.status, plan: e.plan || null, until: e.until || null, renews: !!(e.status !== 'canceled' && !e.cancel_end), cancelAtEnd: !!e.cancel_end, license: e.license || null, trialUsed: !!e.trial_used } : { pro: false, status: 'none' };

// Stripe signs every webhook: header "t=<unix>,v1=<hex hmac of `${t}.${body}`>". Reject anything else.
export async function verifyStripe(body, header, secret, now = Date.now()) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
  const sigs = header.split(',').filter(p => p.trim().startsWith('v1=')).map(p => p.trim().slice(3));
  const t = parseInt(parts.t, 10); if (!t || !sigs.length) return false;
  if (Math.abs(now / 1000 - t) > 300) return false;                       // older than 5 minutes: a replay
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`)));
  const hex = [...mac].map(b => b.toString(16).padStart(2, '0')).join('');
  return sigs.some(s => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}
const form = o => { const p = new URLSearchParams(); const walk = (v, k) => { if (v == null) return; if (typeof v === 'object') Object.entries(v).forEach(([kk, vv]) => walk(vv, k ? `${k}[${kk}]` : kk)); else p.append(k, String(v)); }; walk(o, ''); return p; };
async function stripe(env, path, body) {
  const r = await fetch((env.STRIPE_API || 'https://api.stripe.com') + path, body ? { method: 'POST', headers: { authorization: 'Bearer ' + env.STRIPE_SECRET, 'content-type': 'application/x-www-form-urlencoded' }, body: form(body) } : { headers: { authorization: 'Bearer ' + env.STRIPE_SECRET } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || 'stripe_error');
  return j;
}

// Shared by the voice and receipt endpoints: the ledger, and what plan an ID is on (family members count as Max).
export const ledgerCall = env => { const l = env.LEDGER.get(env.LEDGER.idFromName('ledger')); return (op, data) => l.fetch('https://ledger/' + op, { method: 'POST', body: JSON.stringify(data || {}) }).then(r => r.json()); };
export async function tierFor(env, acct) {
  if (!env.LEDGER || !isId(acct)) return 'free';
  const call = ledgerCall(env), own = await call('get', { acct });
  if (own && proActive(own)) return tierOf(own.plan);
  const fam = await call('famOf', { acct });
  return fam && proActive(fam) && fam.plan === 'max' ? 'max' : 'free';
}
const license = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(12)); const s = [...b].map(x => A[x % A.length]).join(''); return `OWE-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`; };

export async function handlePro(req, env, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HDR });
  if (!env.LEDGER) return json({ error: 'payments_not_enabled' }, 503);
  const ledger = env.LEDGER.get(env.LEDGER.idFromName('ledger'));
  const call = (op, data) => ledger.fetch('https://ledger/' + op, { method: 'POST', body: JSON.stringify(data || {}) }).then(r => r.json());
  const path = url.pathname.replace(/^\/pro\/?/, '');

  if (path === 'status' && req.method === 'GET') {
    const acct = url.searchParams.get('id'); if (!isId(acct)) return json({ error: 'bad_id' }, 400);
    const own = await call('get', { acct });
    if (own && proActive(own)) return json(view(own));
    const fam = await call('famOf', { acct });                    // a Max Family member gets Max while the owner's Max is active
    if (fam && proActive(fam) && fam.plan === 'max') return json({ pro: true, max: true, tier: 'max', status: fam.status, plan: 'max', until: fam.until, family: true });
    return json(view(own));
  }
  if (path.startsWith('rc/')) return handleRC(req, env, path.slice(3), call, { view, proActive, notifyRC });   // App Store / Google Play purchases through RevenueCat
  if (path === 'redeem' && req.method === 'POST') {
    const { license: key } = await req.json().catch(() => ({}));
    const e = await call('byLicense', { license: String(key || '').trim().toUpperCase() });
    if (!e) return json({ error: 'unknown_license' }, 404);
    return json({ id: e.acct, ...view(e) });
  }
  if (path === 'config' && req.method === 'GET') {            // public key for the in-app card form (safe to share)
    return json({ publishableKey: env.STRIPE_PUBLISHABLE || null, ready: !!(env.STRIPE_SECRET && env.STRIPE_PUBLISHABLE) });
  }
  if (path === 'intent' && req.method === 'POST') {           // in-app checkout: makes the subscription and hands back what the card form needs. No redirect.
    if (!env.STRIPE_SECRET || !env.STRIPE_PUBLISHABLE) return json({ error: 'payments_not_configured' }, 503);
    const { id: acct, plan } = await req.json().catch(() => ({}));
    if (!isId(acct)) return json({ error: 'bad_id' }, 400);
    const tier = plan === 'max' ? 'max' : 'pro', price = tier === 'max' ? env.STRIPE_PRICE_MAX : (env.STRIPE_PRICE_PRO || env.STRIPE_PRICE_YEAR);
    if (!price) return json({ error: 'price_not_configured' }, 503);
    const prev = await call('get', { acct });
    if (prev && proActive(prev)) return json({ error: 'already_pro', ...view(prev) }, 409);
    const days = parseInt(env.TRIAL_DAYS || '7', 10), trial = days > 0 && !(prev && prev.trial_used);
    const customer = prev && prev.customer ? prev.customer : (await stripe(env, '/v1/customers', { metadata: { acct } })).id;
    const sub = await stripe(env, '/v1/subscriptions', {
      customer, items: { 0: { price } }, payment_behavior: 'default_incomplete', metadata: { acct, plan: tier },
      payment_settings: { save_default_payment_method: 'on_subscription' }, expand: { 0: 'latest_invoice.payment_intent', 1: 'pending_setup_intent' },
      ...(trial ? { trial_period_days: days } : {}),
    });
    const pi = sub.latest_invoice && sub.latest_invoice.payment_intent, si = sub.pending_setup_intent;
    const secret = (pi && pi.client_secret) || (si && si.client_secret);
    if (!secret) return json({ error: 'no_client_secret' }, 502);
    return json({ clientSecret: secret, kind: pi && pi.client_secret ? 'payment' : 'setup', subscription: sub.id, customer, plan: tier, trialDays: trial ? days : 0, publishableKey: env.STRIPE_PUBLISHABLE });
  }
  if (path === 'checkout' && req.method === 'POST') {
    if (!env.STRIPE_SECRET) return json({ error: 'payments_not_configured' }, 503);
    const { id: acct, plan } = await req.json().catch(() => ({}));
    if (!isId(acct)) return json({ error: 'bad_id' }, 400);
    const tier = plan === 'max' ? 'max' : 'pro', price = tier === 'max' ? env.STRIPE_PRICE_MAX : (env.STRIPE_PRICE_PRO || env.STRIPE_PRICE_YEAR);
    if (!price) return json({ error: 'price_not_configured' }, 503);
    const prev = await call('get', { acct });
    if (prev && proActive(prev)) return json({ error: 'already_pro', ...view(prev) }, 409);
    const site = (env.SITE_URL || 'https://owestar.asteya.workers.dev').replace(/\/+$/, ''), days = parseInt(env.TRIAL_DAYS || '7', 10);
    const s = await stripe(env, '/v1/checkout/sessions', {
      mode: 'subscription', client_reference_id: acct, allow_promotion_codes: 'true',
      line_items: { 0: { price, quantity: 1 } }, metadata: { acct, plan: tier },
      subscription_data: { metadata: { acct }, ...(days > 0 && !(prev && prev.trial_used) ? { trial_period_days: days } : {}) },
      ...(prev && prev.customer ? { customer: prev.customer } : {}),
      success_url: `${site}/pro.html?done=1`, cancel_url: `${site}/pro.html?cancelled=1`,
    });
    return json({ url: s.url });
  }
  if (path === 'upgrade' && req.method === 'POST') {          // Pro -> Max on the same subscription, charged only the difference
    if (!env.STRIPE_SECRET) return json({ error: 'payments_not_configured' }, 503);
    const { id: acct } = await req.json().catch(() => ({}));
    if (!env.STRIPE_PRICE_MAX) return json({ error: 'price_not_configured' }, 503);
    const e = isId(acct) && await call('get', { acct });
    if (!e || !proActive(e) || !e.sub) return json({ error: 'no_subscription' }, 404);
    if (e.plan === 'max') return json(view(e));
    const sub = await stripe(env, '/v1/subscriptions/' + encodeURIComponent(e.sub));
    const item = sub.items && sub.items.data && sub.items.data[0];
    if (!item) return json({ error: 'no_subscription' }, 404);
    const s = await stripe(env, '/v1/subscriptions/' + encodeURIComponent(e.sub), { items: { 0: { id: item.id, price: env.STRIPE_PRICE_MAX } }, proration_behavior: 'always_invoice', cancel_at_period_end: 'false', metadata: { acct, plan: 'max' } });
    const up = await call('setPlan', { acct, plan: 'max', status: s.status || e.status });
    return json(view(up));
  }
  if (path.startsWith('family/') && req.method === 'POST') {
    const d = await req.json().catch(() => ({})), acct = d.id, op = path.slice(7), FAMILY_MAX = 5;
    if (!isId(acct)) return json({ error: 'bad_id' }, 400);
    if (op === 'join') { const code = String(d.code || '').trim().toUpperCase(); if (!/^FAM-[A-Z0-9-]{4,}$/.test(code)) return json({ error: 'unknown_code' }, 404);
      const r = await call('famJoin', { acct, code, name: d.name }); if (r.error) return json(r, r.error === 'unknown_code' ? 404 : 409);
      const o = await call('get', { acct: r.owner }); if (!o || !proActive(o) || o.plan !== 'max') return json({ error: 'owner_not_max' }, 409);
      return json({ pro: true, max: true, tier: 'max', status: o.status, plan: 'max', until: o.until, family: true }); }
    if (op === 'leave') { await call('famLeave', { acct }); return json({ ok: true }); }
    const e = await call('get', { acct });
    if (!e || !proActive(e) || e.plan !== 'max') return json({ error: 'not_max' }, 403);
    if (op === 'invite') { const r = await call('famInvite', { acct, max: FAMILY_MAX }); if (r.error) return json(r, 409); }
    if (op === 'remove') await call('famRemove', { acct, code: String(d.code || '') });
    if (['invite', 'remove', 'list'].includes(op)) { const list = await call('famList', { acct }); return json({ max: FAMILY_MAX, members: list.map(f => ({ code: f.code, joined: !!f.member, name: f.name || '', at: f.joined || f.created })) }); }
    return json({ error: 'not_found' }, 404);
  }
  if (path === 'portal' && req.method === 'POST') {
    if (!env.STRIPE_SECRET) return json({ error: 'payments_not_configured' }, 503);
    const { id: acct } = await req.json().catch(() => ({}));
    const e = isId(acct) && await call('get', { acct });
    if (!e || !e.customer) return json({ error: 'no_subscription' }, 404);
    const s = await stripe(env, '/v1/billing_portal/sessions', { customer: e.customer, ...(env.STRIPE_PORTAL_CONFIG ? { configuration: env.STRIPE_PORTAL_CONFIG } : {}), return_url: (env.SITE_URL || 'https://owestar.asteya.workers.dev').replace(/\/+$/, '') + '/pro.html' });
    return json({ url: s.url });
  }
  if (path === 'webhook' && req.method === 'POST') {
    const body = await req.text();
    if (!(await verifyStripe(body, req.headers.get('stripe-signature'), env.STRIPE_WEBHOOK_SECRET))) return json({ error: 'bad_signature' }, 400);
    const ev = JSON.parse(body);
    const r = await call('event', { ev, priceYear: env.STRIPE_PRICE_YEAR, priceMonth: env.STRIPE_PRICE_MONTH, pricePro: env.STRIPE_PRICE_PRO, priceMax: env.STRIPE_PRICE_MAX });
    if (!r.duplicate) await notifyOwner(env, ev);      // buzz the owner's phone and laptop (see notify.js)
    return json({ ok: true, ...r });
  }
  return json({ error: 'not_found' }, 404);
}

export class Ledger {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS ent (acct TEXT PRIMARY KEY, customer TEXT, sub TEXT, status TEXT, plan TEXT, until INTEGER, cancel_end INTEGER DEFAULT 0, license TEXT UNIQUE, trial_used INTEGER DEFAULT 0, updated INTEGER)`);
    for (const col of ['src TEXT', 'rc_ts INTEGER']) { try { this.sql.exec('ALTER TABLE ent ADD COLUMN ' + col); } catch (e) { /* already there */ } }
    this.sql.exec('CREATE TABLE IF NOT EXISTS seen (id TEXT PRIMARY KEY, ts INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS uses (k TEXT, m TEXT, n INTEGER, PRIMARY KEY (k, m))');   // monthly and daily counters (voice, receipts)
    this.sql.exec('CREATE TABLE IF NOT EXISTS fam (code TEXT PRIMARY KEY, owner TEXT, member TEXT, name TEXT, created INTEGER, joined INTEGER)');
  }
  one(q, ...a) { const r = [...this.sql.exec(q, ...a)]; return r[0] || null; }
  upsert(acct, patch) {
    const cur = this.one('SELECT * FROM ent WHERE acct = ?', acct) || { acct, license: license() };
    const e = { ...cur, ...patch, updated: Date.now() };
    this.sql.exec(`INSERT INTO ent (acct, customer, sub, status, plan, until, cancel_end, license, trial_used, updated, src, rc_ts) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(acct) DO UPDATE SET customer=excluded.customer, sub=excluded.sub, status=excluded.status, plan=excluded.plan, until=excluded.until, cancel_end=excluded.cancel_end, trial_used=excluded.trial_used, updated=excluded.updated, src=excluded.src, rc_ts=excluded.rc_ts`,
      e.acct, e.customer || null, e.sub || null, e.status || 'none', e.plan || null, e.until || null, e.cancel_end ? 1 : 0, e.license, e.trial_used ? 1 : 0, e.updated, e.src || null, e.rc_ts || null);
    return e;
  }
  async fetch(req) {
    const op = new URL(req.url).pathname.slice(1), d = await req.json().catch(() => ({}));
    const out = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
    if (op === 'get') return out(this.one('SELECT * FROM ent WHERE acct = ?', d.acct));
    if (op === 'byLicense') return out(this.one('SELECT * FROM ent WHERE license = ?', d.license));
    // Max Family: the Max owner shares Max with up to FAMILY_MAX people, each by a one-time invite code.
    if (op === 'famList') return out([...this.sql.exec('SELECT code, member, name, created, joined FROM fam WHERE owner = ? ORDER BY created', d.acct)]);
    if (op === 'famInvite') {
      const n = this.one('SELECT COUNT(*) AS n FROM fam WHERE owner = ?', d.acct).n;
      if (n >= d.max) return out({ error: 'family_full' });
      const code = 'FAM-' + license().slice(4); this.sql.exec('INSERT INTO fam (code, owner, created) VALUES (?,?,?)', code, d.acct, Date.now());
      return out({ code });
    }
    if (op === 'famJoin') {
      const f = this.one('SELECT * FROM fam WHERE code = ?', d.code);
      if (!f) return out({ error: 'unknown_code' });
      if (f.member && f.member !== d.acct) return out({ error: 'code_used' });
      if (f.owner === d.acct) return out({ error: 'own_code' });
      this.sql.exec('DELETE FROM fam WHERE member = ? AND code != ?', d.acct, d.code);       // one family at a time
      this.sql.exec('UPDATE fam SET member = ?, name = ?, joined = ? WHERE code = ?', d.acct, String(d.name || '').slice(0, 40), Date.now(), d.code);
      return out({ owner: f.owner });
    }
    if (op === 'famRemove') { this.sql.exec('DELETE FROM fam WHERE owner = ? AND code = ?', d.acct, d.code); return out({ ok: true }); }
    if (op === 'famLeave') { this.sql.exec('DELETE FROM fam WHERE member = ?', d.acct); return out({ ok: true }); }
    if (op === 'famOf') { const f = this.one('SELECT owner FROM fam WHERE member = ?', d.acct); return out(f ? this.one('SELECT * FROM ent WHERE acct = ?', f.owner) : null); }
    if (op === 'use') {       // counts one use against a limit; { ok:false } when the limit is reached
      const inc = d.inc == null ? 1 : d.inc, row = this.one('SELECT n FROM uses WHERE k = ? AND m = ?', d.k, d.m), n = row ? row.n : 0;
      if (inc > 0 && d.limit != null && n >= d.limit) return out({ ok: false, n, limit: d.limit });
      const next = Math.max(0, n + inc);
      this.sql.exec('INSERT INTO uses (k, m, n) VALUES (?,?,?) ON CONFLICT(k, m) DO UPDATE SET n = excluded.n', d.k, d.m, next);
      if (d.keep) this.sql.exec('DELETE FROM uses WHERE k = ? AND m < ?', d.k, d.keep);
      return out({ ok: true, n: next, limit: d.limit });
    }
    if (op === 'rcApply') {   // a RevenueCat event or sync result (App Store / Google Play), applied once and never out of order
      const cur = this.one('SELECT * FROM ent WHERE acct = ?', d.acct), ts = d.ts || Date.now();
      if (d.evId && this.one('SELECT id FROM seen WHERE id = ?', 'rc_' + d.evId)) return out({ duplicate: true });
      if (d.evId) this.sql.exec('INSERT OR IGNORE INTO seen (id, ts) VALUES (?, ?)', 'rc_' + d.evId, Date.now());
      if (cur && cur.rc_ts && ts < cur.rc_ts) return out({ applied: false, stale: true, acct: d.acct, status: cur.status });
      const e = this.upsert(d.acct, { ...d.patch, src: 'rc', rc_ts: ts });
      return out({ applied: true, acct: d.acct, status: e.status });
    }
    if (op === 'setPlan') return out(this.upsert(d.acct, { plan: d.plan, ...(d.status ? { status: d.status } : {}) }));
    if (op !== 'event') return out({ error: 'op' });
    const ev = d.ev || {}, o = (ev.data && ev.data.object) || {};
    if (ev.id && this.one('SELECT id FROM seen WHERE id = ?', ev.id)) return out({ duplicate: true });   // Stripe retries; apply once
    const planOf = s => { const p = s && s.items && s.items.data && s.items.data[0] && s.items.data[0].price && s.items.data[0].price.id; return p && p === d.priceMax ? 'max' : p && p === d.pricePro ? 'pro' : p && p === d.priceMonth ? 'month' : p && p === d.priceYear ? 'year' : (s && s.metadata && s.metadata.plan) || null; };
    const acctOf = s => (s.metadata && s.metadata.acct) || s.client_reference_id || (s.subscription && (this.one('SELECT acct FROM ent WHERE sub = ?', s.subscription) || {}).acct) || (s.customer && (this.one('SELECT acct FROM ent WHERE customer = ?', s.customer) || {}).acct) || (s.id && (this.one('SELECT acct FROM ent WHERE sub = ?', s.id) || {}).acct);
    let acct = acctOf(o), applied = null;
    const held = acct && this.one('SELECT * FROM ent WHERE acct = ?', acct);
    // A store subscription that is running is not cancelled by a stale Stripe event; only a new Stripe purchase takes over.
    const storeHolds = held && held.src === 'rc' && proActive(held) && !/^(checkout\.session\.completed|customer\.subscription\.created)$/.test(ev.type);
    if (acct && /^[a-f0-9]{32}$/.test(acct) && !storeHolds) {
      if (ev.type === 'checkout.session.completed') {
        applied = this.upsert(acct, { customer: o.customer, sub: o.subscription, status: o.payment_status === 'paid' ? 'active' : 'trialing', plan: (o.metadata && o.metadata.plan) || null, trial_used: 1 });
      } else if (/^customer\.subscription\.(created|updated|resumed)$/.test(ev.type)) {
        const until = (o.status === 'trialing' ? o.trial_end : o.current_period_end || (o.items && o.items.data && o.items.data[0] && o.items.data[0].current_period_end)) * 1000 || null;
        applied = this.upsert(acct, { customer: o.customer, sub: o.id, status: o.status, plan: planOf(o), until, cancel_end: !!o.cancel_at_period_end, trial_used: 1 });
      } else if (ev.type === 'customer.subscription.deleted') {
        applied = this.upsert(acct, { status: 'canceled', until: (o.ended_at || o.canceled_at || Date.now() / 1000) * 1000, cancel_end: 0 });
      } else if (ev.type === 'charge.refunded' || ev.type === 'charge.dispute.created') {
        applied = this.upsert(acct, { status: 'refunded', until: Date.now() });
      } else if (ev.type === 'invoice.payment_failed') {
        const cur = this.one('SELECT * FROM ent WHERE acct = ?', acct);
        if (cur && cur.status !== 'canceled') applied = this.upsert(acct, { status: 'past_due' });
      } else if (ev.type === 'invoice.paid' || ev.type === 'invoice.payment_succeeded') {
        const end = o.lines && o.lines.data && o.lines.data[0] && o.lines.data[0].period && o.lines.data[0].period.end;
        applied = this.upsert(acct, { status: 'active', ...(end ? { until: end * 1000 } : {}) });
      }
    }
    if (applied) this.sql.exec("UPDATE ent SET src = 'stripe' WHERE acct = ?", acct);
    if (ev.id) { this.sql.exec('INSERT OR IGNORE INTO seen (id, ts) VALUES (?, ?)', ev.id, Date.now()); this.sql.exec('DELETE FROM seen WHERE ts < ?', Date.now() - 30 * 864e5); }
    return out({ applied: !!applied, acct: acct || null, status: applied && applied.status });
  }
}
