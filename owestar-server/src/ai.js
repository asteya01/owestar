// Sharper receipt reading on a GPU (Modal, scale-to-zero). The app first reads the receipt on the phone for free, then
// can send ONE shrunk photo here when the person taps "Read it sharper". We forward it to the Modal function, check what
// comes back (never trust a model: sizes, numbers and text are clamped), and return it. Nothing is stored or logged.
//
//   POST /ai/receipt?id=<32 hex>     body = image/jpeg (the app shrinks it to about 1600 px)
//   -> { receipt:{merchant,kind,currency,items:[{name,price}],tax,tip,fees,discount,total}, tier, limit, left }
// Secrets (npm run server:growth): MODAL_RECEIPT_URL, MODAL_KEY, MODAL_SECRET (a Modal "proxy auth token").
// Optional settings: AI_FREE / AI_PRO / AI_MAX (uses a month), AI_DAILY_CAP. MODAL_* test hook: point MODAL_RECEIPT_URL at a fake.
import { takeQuota, num } from './limits.js';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...CORS } });
const MAX_BYTES = 1_200_000;
const cents = v => { const n = typeof v === 'string' ? parseFloat(v.replace(/[^0-9.\-]/g, '')) : v; return Number.isFinite(n) ? Math.max(0, Math.min(1e7, Math.round(n * 100))) : 0; };
const txt = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

/** Whatever the model said -> the exact shape the app expects, with amounts in cents. */
export function cleanReceipt(d) {
  d = d && typeof d === 'object' ? d : {};
  const items = (Array.isArray(d.items) ? d.items : []).slice(0, 80).map(it => ({ name: txt(it && it.name, 48) || 'Item', price: cents(it && it.price) })).filter(it => it.price > 0);
  return { engine: 'gpu', merchant: txt(d.merchant, 40), kind: ['receipt', 'tax', 'utility', 'subscription', 'other'].includes(d.kind) ? d.kind : 'receipt',
    currency: /^[A-Za-z]{3}$/.test(d.currency || '') ? d.currency.toUpperCase() : '', items, tax: cents(d.tax), tip: cents(d.tip), fees: cents(d.fees), discount: cents(d.discount), total: cents(d.total) };
}

export async function handleAi(req, env, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (url.pathname !== '/ai/receipt') return json({ error: 'not_found' }, 404);
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!env.MODAL_RECEIPT_URL || !env.MODAL_KEY || !env.MODAL_SECRET) return json({ error: 'ai_not_configured', setup: true }, 501);
  const id = url.searchParams.get('id') || ''; if (!/^[a-f0-9]{32}$/.test(id)) return json({ error: 'bad_id' }, 400);
  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'image/jpeg' && type !== 'image/png' && type !== 'image/webp') return json({ error: 'bad_type' }, 415);
  const img = await req.arrayBuffer();
  if (img.byteLength > MAX_BYTES) return json({ error: 'too_big' }, 413);
  if (img.byteLength < 2000) return json({ error: 'too_small' }, 400);

  const q = await takeQuota(env, req, { feature: 'ai', id, dailyCap: num(env.AI_DAILY_CAP, 600), ipDaily: num(env.AI_IP_DAILY, 20), limits: { free: num(env.AI_FREE, 2), pro: num(env.AI_PRO, 15), max: num(env.AI_MAX, 60) } });
  if (!q.ok) return json({ error: q.why, tier: q.tier, limit: q.limit, left: 0 }, 429);
  try {
    const r = await fetch(env.MODAL_RECEIPT_URL, { method: 'POST', headers: { 'content-type': type, 'modal-key': env.MODAL_KEY, 'modal-secret': env.MODAL_SECRET }, body: img, signal: AbortSignal.timeout ? AbortSignal.timeout(100000) : undefined });   // a cold GPU can take a minute to wake
    if (!r.ok) { await q.refund(); return json({ error: 'ai_unavailable' }, 502); }
    const receipt = cleanReceipt(await r.json());
    if (!receipt.items.length && !receipt.total) { await q.refund(); return json({ error: 'nothing_found' }, 422); }
    return json({ receipt, tier: q.tier, limit: q.limit, left: q.left });
  } catch { await q.refund(); return json({ error: 'ai_unreachable' }, 502); }
}
