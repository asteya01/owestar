// Say an expense out loud. The app records a few seconds of audio and sends it here; we pass it to Deepgram (Nova-3)
// and return the words. The Deepgram key never leaves the server. Audio is not stored, not logged, and Deepgram is told
// not to keep it for model training (mip_opt_out). Friend names ride along only so names like "Priya" are heard right.
//
//   POST /stt?id=<32 hex>&lang=en&terms=Dana,Priya     body = the audio (audio/webm, audio/mp4 ...)
//   -> { text, confidence, left, limit, tier }   or  { error: 'quota' | 'busy' | 'too_short' | 'too_big' | ... }
// Secret: DEEPGRAM_API_KEY (npm run server:growth). Plain settings (optional): STT_FREE / STT_PRO / STT_MAX (uses a month),
// STT_DAILY_CAP, DEEPGRAM_API (tests point this at a fake).
import { takeQuota, num } from './limits.js';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...CORS } });
const LANGS = new Set(['en', 'es', 'fr', 'de', 'pt', 'it', 'ja', 'zh', 'ko', 'ru', 'hi', 'nl']);
const MAX_BYTES = 1_500_000;      // about a minute of voice
const MIN_BYTES = 800;

export const cleanTerms = s => String(s || '').split(',').map(t => t.replace(/[^\p{L}\p{N} '’.-]/gu, '').trim().slice(0, 24)).filter(Boolean).slice(0, 12);

export async function handleStt(req, env, url) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!env.DEEPGRAM_API_KEY) return json({ error: 'voice_not_configured', setup: true }, 501);
  const id = url.searchParams.get('id') || ''; if (!/^[a-f0-9]{32}$/.test(id)) return json({ error: 'bad_id' }, 400);
  const lang = LANGS.has(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'en';
  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!/^(audio\/|video\/(webm|mp4)$)/.test(type)) return json({ error: 'bad_type' }, 415);
  const audio = await req.arrayBuffer();
  if (audio.byteLength > MAX_BYTES) return json({ error: 'too_big' }, 413);
  if (audio.byteLength < MIN_BYTES) return json({ error: 'too_short' }, 400);

  const q = await takeQuota(env, req, { feature: 'stt', id, dailyCap: num(env.STT_DAILY_CAP, 3000), ipDaily: num(env.STT_IP_DAILY, 60), limits: { free: num(env.STT_FREE, 8), pro: num(env.STT_PRO, 200), max: num(env.STT_MAX, 1000) } });
  if (!q.ok) return json({ error: q.why, tier: q.tier, limit: q.limit, left: 0 }, 429);

  const base = (env.DEEPGRAM_API || 'https://api.deepgram.com') + '/v1/listen?';
  const full = new URLSearchParams({ model: 'nova-3', language: lang, smart_format: 'true', numerals: 'true', mip_opt_out: 'true' });
  cleanTerms(url.searchParams.get('terms')).forEach(t => full.append('keyterm', t));
  const plain = new URLSearchParams({ model: 'nova-3', language: lang, smart_format: 'true' });
  const ask = qs => fetch(base + qs, { method: 'POST', headers: { authorization: 'Token ' + env.DEEPGRAM_API_KEY, 'content-type': type }, body: audio, signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
  try {
    let r = await ask(full.toString());
    if (r.status === 400) r = await ask(plain.toString());       // an optional setting this model rejects: try the plain request once
    if (!r.ok) { await q.refund(); return json({ error: 'voice_unavailable' }, 502); }
    const d = await r.json(), alt = d && d.results && d.results.channels && d.results.channels[0] && d.results.channels[0].alternatives && d.results.channels[0].alternatives[0];
    const text = String((alt && alt.transcript) || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!text) { await q.refund(); return json({ text: '', empty: true, tier: q.tier, limit: q.limit, left: q.left + 1 }); }   // nothing heard costs nothing
    return json({ text, confidence: alt.confidence || null, tier: q.tier, limit: q.limit, left: q.left });
  } catch { await q.refund(); return json({ error: 'voice_unreachable' }, 502); }
}
