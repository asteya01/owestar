// Fair-use limits for the features that cost us money per use (voice, AI receipt reading).
// Three counters protect the bill: a daily cap for the whole server, a daily cap per network, and a monthly allowance per person
// that depends on their plan. Counters live in the ledger (Durable Object), nothing personal is stored: a random ID and a number.
import { tierFor, ledgerCall } from './pro.js';

export const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
async function ipKey(req) {
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'local';
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + '|owestar')));
  return [...h.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
}
/** Tries to spend one use. Returns { ok:true, tier, limit, left, refund() } or { ok:false, why:'quota'|'ip'|'busy', tier, limit }. */
export async function takeQuota(env, req, o) {
  const call = ledgerCall(env), now = new Date(), month = now.toISOString().slice(0, 7), day = now.toISOString().slice(0, 10);
  const tier = await tierFor(env, o.id), limit = o.limits[tier], ip = await ipKey(req);
  const keys = [[o.feature + ':all', day, o.dailyCap], [o.feature + ':ip:' + ip, day, o.ipDaily], [o.feature + ':' + o.id, month, limit]], took = [];
  const give = () => Promise.all(took.map(([k, m]) => call('use', { k, m, inc: -1 })));
  let used = 0;
  for (const [i, [k, m, lim]] of keys.entries()) {
    const r = await call('use', { k, m, limit: lim, keep: m });
    if (!r.ok) { await give(); return { ok: false, why: ['busy', 'ip', 'quota'][i], tier, limit }; }
    took.push([k, m]); used = r.n;
  }
  return { ok: true, tier, limit, left: Math.max(0, limit - used), refund: give };
}
