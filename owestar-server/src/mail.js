// Email reminders ("Alex asked you for $12.50 on Owestar") sent through Brevo.
// Safety: only signed-in Owestar Cloud accounts can send (we ask Supabase whether the token is real), each account is
// limited (20 emails a day, 3 to the same person a day), every field is checked and HTML-escaped, and the reminder
// always says who asked. Secrets (set with `npm run server:mail`): BREVO_API_KEY. Plain settings in wrangler.toml
// [vars]: SUPABASE_URL, SUPABASE_ANON, MAIL_FROM (a sender you verified in Brevo), MAIL_FROM_NAME.
// No BREVO_API_KEY = this does nothing and says so.

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...CORS } });
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, n);
const money = (cents, cur) => { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: String(cur || 'USD').toUpperCase() }).format(cents / 100); } catch { return (cents / 100).toFixed(2) + ' ' + clean(cur, 3); } };

const sent = new Map();   // best effort per server instance: userId -> [timestamps]; Brevo's own limits are the backstop
function allow(key, max, ms) { const now = Date.now(), a = (sent.get(key) || []).filter(t => now - t < ms); if (a.length >= max) return false; a.push(now); sent.set(key, a); if (sent.size > 5000) sent.clear(); return true; }

async function whoIs(req, env) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok || !env.SUPABASE_URL || !env.SUPABASE_ANON) return null;
  try { const r = await fetch(env.SUPABASE_URL.replace(/\/+$/, '') + '/auth/v1/user', { headers: { authorization: 'Bearer ' + tok, apikey: env.SUPABASE_ANON } }); if (!r.ok) return null; const u = await r.json(); return u && u.id ? u : null; } catch { return null; }
}
export function reminderEmail({ fromName, toName, amount, cur, group, note }) {
  const amt = money(amount, cur), who = clean(fromName, 40) || 'A friend';
  const subject = `${who} asked you for ${amt} on Owestar`;
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#17151f">
    <div style="font-size:15px;color:#6b6878">Hi ${esc(clean(toName, 40) || 'there')},</div>
    <div style="font-size:26px;font-weight:800;letter-spacing:-.02em;margin:10px 0 4px">${esc(amt)}</div>
    <div style="font-size:16px;line-height:1.5">${esc(who)} would like to settle up${group ? ' for <b>' + esc(clean(group, 60)) + '</b>' : ''}.${note ? '<br><span style="color:#6b6878">“' + esc(clean(note, 140)) + '”</span>' : ''}</div>
    <div style="margin:22px 0;padding:14px 16px;border-radius:12px;background:#f3f0ff;font-size:14px">Pay ${esc(who)} the way you usually do, then tell them so they can mark it paid. Everyone square, every time.</div>
    <div style="font-size:12px;color:#8a8697">You got this because ${esc(who)} sent it from Owestar. If it isn't for you, ignore it. Nothing else will be sent.</div></div>`;
  const text = `Hi ${clean(toName, 40) || 'there'}, ${who} asked you for ${amt}${group ? ' for ' + clean(group, 60) : ''}.${note ? ' "' + clean(note, 140) + '"' : ''} Pay them the way you usually do, then tell them so they can mark it paid.`;
  return { subject, html, text };
}
export async function handleMail(req, env, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!env.BREVO_API_KEY || !env.MAIL_FROM) return json({ error: 'Email reminders are not set up on this server yet.', setup: true }, 501);
  const user = await whoIs(req, env); if (!user) return json({ error: 'Sign in to Owestar Cloud to send email reminders.' }, 401);
  let b; try { b = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (url.pathname === '/mail/cancel') {
    const id = clean(b.id, 200); if (!id) return json({ error: 'Missing id' }, 400);
    const r = await fetch('https://api.brevo.com/v3/smtp/email/' + encodeURIComponent(id), { method: 'DELETE', headers: { 'api-key': env.BREVO_API_KEY } });
    return json({ ok: r.ok }, r.ok ? 200 : 502);
  }
  if (url.pathname !== '/mail/remind') return json({ error: 'Not found' }, 404);
  const to = clean(b.to, 120).toLowerCase(), amount = Math.round(+b.amount);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return json({ error: 'That email address doesn’t look right.' }, 400);
  if (!(amount > 0 && amount < 1e9)) return json({ error: 'The amount doesn’t look right.' }, 400);
  if (!allow('u:' + user.id, 20, 864e5)) return json({ error: 'You’ve sent a lot of reminders today. Try again tomorrow.' }, 429);
  if (!allow('t:' + user.id + ':' + to, 3, 864e5)) return json({ error: 'You already reminded them a few times today.' }, 429);
  const mail = reminderEmail({ fromName: b.fromName || (user.user_metadata && user.user_metadata.full_name) || '', toName: b.toName, amount, cur: b.cur, group: b.group, note: b.note });
  const body = { sender: { email: env.MAIL_FROM, name: clean(env.MAIL_FROM_NAME || 'Owestar', 40) }, to: [{ email: to, name: clean(b.toName, 40) || undefined }], replyTo: user.email ? { email: user.email } : undefined, subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tags: ['owestar-reminder'] };
  if (b.sendAt) { const t = Date.parse(b.sendAt); if (t > Date.now() + 60000 && t < Date.now() + 72 * 36e5) body.scheduledAt = new Date(t).toISOString(); }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch { }
  if (!r.ok) return json({ error: 'The email didn’t go out. Try again in a minute.' }, 502);
  return json({ ok: true, id: j.messageId || (j.messageIds && j.messageIds[0]) || null, scheduled: !!body.scheduledAt });
}
