// Tells the owner about money events, as a push notification on their phone and laptop.
// Uses ntfy (free, no account). NOTIFY_TOPIC is a secret, hard-to-guess name: anyone who knows it can read these.
// If NOTIFY_TOPIC is not set, this does nothing at all.

const money = (cents, cur) => {
  if (typeof cents !== 'number') return '';
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: (cur || 'usd').toUpperCase() }).format(cents / 100); }
  catch { return (cents / 100).toFixed(2) + ' ' + (cur || ''); }
};
const planName = o => {
  const p = (o.metadata && o.metadata.plan) || (o.lines && o.lines.data && o.lines.data[0] && o.lines.data[0].metadata && o.lines.data[0].metadata.plan);
  return p === 'max' ? 'Max' : p === 'pro' ? 'Pro' : '';
};

/** Turns a Stripe event into { title, message, priority, tags }, or null when it is not worth a buzz. Edit the words here. */
export function describeEvent(ev) {
  const o = (ev && ev.data && ev.data.object) || {};
  switch (ev && ev.type) {
    case 'customer.subscription.created':
      return { title: 'New Owestar subscriber', message: o.status === 'trialing' ? `Someone started a free trial${planName(o) ? ' of ' + planName(o) : ''}.` : `Someone subscribed${planName(o) ? ' to ' + planName(o) : ''}.`, priority: 4, tags: ['tada'] };
    case 'invoice.paid':
    case 'invoice.payment_succeeded':
      if (!o.amount_paid) return null;                       // free trial invoices are $0
      return { title: 'Payment received', message: `${money(o.amount_paid, o.currency)} came in${planName(o) ? ' (' + planName(o) + ')' : ''}.`, priority: 4, tags: ['moneybag'] };
    case 'invoice.payment_failed':
      return { title: 'Payment failed', message: `A ${money(o.amount_due, o.currency)} renewal didn't go through. Stripe will retry.`, priority: 3, tags: ['warning'] };
    case 'customer.subscription.deleted':
      return { title: 'Subscription canceled', message: `Someone canceled${planName(o) ? ' ' + planName(o) : ''}.`, priority: 3, tags: ['wave'] };
    case 'charge.refunded':
      return { title: 'Refund issued', message: `${money(o.amount_refunded, o.currency)} was refunded.`, priority: 3, tags: ['leftwards_arrow_with_hook'] };
    case 'charge.dispute.created':
      return { title: 'Dispute opened', message: `${money(o.amount, o.currency)} is being disputed. Reply in the Stripe dashboard soon.`, priority: 5, tags: ['rotating_light'] };
    default: return null;
  }
}

/** Turns a RevenueCat event (App Store / Google Play) into a notification, or null when it is not worth a buzz. */
export function describeRC(ev) {
  if (!ev) return null;
  const store = ev.store === 'APP_STORE' ? 'App Store' : ev.store === 'PLAY_STORE' ? 'Google Play' : 'a store';
  const plan = /max/i.test(ev.new_product_id || ev.product_id || '') ? 'Max' : 'Pro';
  const usd = typeof ev.price === 'number' && ev.price > 0 ? ` ($${ev.price.toFixed(2)})` : '';
  switch (ev.type) {
    case 'INITIAL_PURCHASE': return { title: 'New Owestar subscriber', message: ev.period_type === 'TRIAL' ? `Someone started a free trial of ${plan} on ${store}.` : `Someone subscribed to ${plan} on ${store}${usd}.`, priority: 4, tags: ['tada'] };
    case 'RENEWAL': return usd ? { title: 'Renewal', message: `${plan} renewed on ${store}${usd}.`, priority: 3, tags: ['moneybag'] } : null;
    case 'PRODUCT_CHANGE': return { title: 'Plan changed', message: `Someone moved to ${plan} on ${store}.`, priority: 3, tags: ['arrows_counterclockwise'] };
    case 'CANCELLATION': return ev.cancel_reason === 'CUSTOMER_SUPPORT' ? { title: 'Refund issued', message: `A ${plan} purchase on ${store} was refunded.`, priority: 3, tags: ['leftwards_arrow_with_hook'] } : { title: 'Subscription canceled', message: `Someone turned off ${plan} renewal on ${store}.`, priority: 3, tags: ['wave'] };
    case 'BILLING_ISSUE': return { title: 'Payment problem', message: `A ${plan} renewal on ${store} could not be charged. The store will retry.`, priority: 3, tags: ['warning'] };
    default: return null;
  }
}
async function push(env, n, click) {
  const base = (env.NOTIFY_SERVER || 'https://ntfy.sh').replace(/\/+$/, '');
  const r = await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ topic: env.NOTIFY_TOPIC, title: n.title, message: n.message, priority: n.priority, tags: n.tags, click }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined });
  return r.ok;
}
/** Same as notifyOwner, for RevenueCat events. Never throws. */
export async function notifyRC(env, ev) {
  try { if (!env.NOTIFY_TOPIC) return false; const n = describeRC(ev); return n ? await push(env, n, 'https://app.revenuecat.com/') : false; } catch { return false; }
}

/** Sends one notification. Never throws: a notification problem must never break a payment. */
export async function notifyOwner(env, ev) {
  try {
    if (!env.NOTIFY_TOPIC) return false;
    const n = describeEvent(ev); if (!n) return false;
    const base = (env.NOTIFY_SERVER || 'https://ntfy.sh').replace(/\/+$/, '');
    const r = await fetch(base, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: env.NOTIFY_TOPIC, title: n.title, message: n.message, priority: n.priority, tags: n.tags, click: 'https://dashboard.stripe.com/' }),
      signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined });
    return r.ok;
  } catch { return false; }
}
