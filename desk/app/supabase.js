/* Supabase, the optional cloud side of Owestar: sign in with email code / Google / Apple, an encrypted backup,
   ideas that people can vote on, and (opt-in) error reports. Everything here stays dormant until
   OWESTAR_SUPABASE.url and .anon are filled in (desk/tools/set_supabase.py). No SDK: plain fetch against
   Supabase's open REST and Auth APIs, so there is nothing to install and nothing extra to load.

   Privacy: balances, groups and chats are encrypted on the device before upload (same key as sync).
   Error reports never carry amounts, names or messages. The session lives in its own storage key and is
   never part of the synced data. */
const SBK = 'owestar.sb.v1', SBQ = 'owestar.sbq.v1';
const SB = {
  on: () => !!(OWESTAR_SUPABASE && OWESTAR_SUPABASE.url && OWESTAR_SUPABASE.anon),
  ses: null, busy: false, err: '', step: 'email', email: '', ideas: null, mine: new Set(),
  load() { try { this.ses = JSON.parse(localStorage.getItem(SBK) || 'null'); } catch (e) { this.ses = null; } },
  keep() { try { this.ses ? localStorage.setItem(SBK, JSON.stringify(this.ses)) : localStorage.removeItem(SBK); } catch (e) { } },
  user() { return this.ses && !this.ses.pending && this.ses.user || null; },
  async req(path, { method = 'GET', body, headers = {}, auth = true, prefer } = {}) {
    if (!this.on()) throw new Error('off');
    if (auth) await this.fresh();
    const h = { apikey: OWESTAR_SUPABASE.anon, 'content-type': 'application/json', Authorization: 'Bearer ' + ((auth && this.ses && this.ses.access) || OWESTAR_SUPABASE.anon), ...headers };
    if (prefer) h.Prefer = prefer;
    const r = await fetch(OWESTAR_SUPABASE.url + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body) });
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) throw Object.assign(new Error((j && (j.msg || j.message || j.error_description || j.error)) || 'Something went wrong'), { status: r.status });
    return j;
  },
  async fresh() {
    const s = this.ses; if (!s || !s.refresh || Date.now() < (s.exp || 0) - 60000) return;
    try { const j = await this.req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh }, auth: false }); this.take(j); }
    catch (e) { if (e.status === 400 || e.status === 401) { this.ses = null; this.keep(); } }
  },
  take(j) {
    if (!j || !j.access_token) return false;
    this.ses = { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, user: { id: (j.user || {}).id, email: (j.user || {}).email } };
    if (!this.ses.user.id) { try { const b = j.access_token.split('.')[1]; this.ses.user.id = JSON.parse(atob(b.replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch (e) { } }
    this.keep(); return true;
  },
  // ---- sign in ----
  async sendCode(email) { this.thr('otp', 5, 36e5); this.thr('otpgap', 1, 30000); this.thrAdd('otp', 36e5); this.thrAdd('otpgap', 30000); await this.req('/auth/v1/otp', { method: 'POST', body: { email, create_user: true }, auth: false }); },
  async verify(email, token) { this.thr('otpfail', 5, 15 * 6e4); let j; try { j = await this.req('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token }, auth: false }); } catch (e) { this.thrAdd('otpfail', 15 * 6e4); throw e; } if (!this.take(j)) { this.thrAdd('otpfail', 15 * 6e4); throw new Error('That code didn’t work'); } await this.checkMfa(); },
  oauth(provider) { location.href = `${OWESTAR_SUPABASE.url}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`; },
  fromHash() {   // coming back from Google / Apple
    const h = location.hash || ''; if (!/access_token=/.test(h)) return false;
    const q = new URLSearchParams(h.slice(1)); const ok = this.take({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: +q.get('expires_in') || 3600 });
    history.replaceState(null, '', location.pathname + location.search); return ok;
  },
  // ---- extra sign-in protection: throttles, two-step sign-in (authenticator app), sign out everywhere ----
  thr(name, max, ms) { let a = []; try { a = JSON.parse(localStorage.getItem('owestar.sb.thr.' + name) || '[]'); } catch (e) { } const now = Date.now(); a = a.filter(t => now - t < ms); if (a.length >= max) throw new Error(`Too many tries. Try again in ${Math.max(1, Math.ceil((ms - (now - a[0])) / 60000))} min.`); },
  thrAdd(name, ms) { let a = []; const k = 'owestar.sb.thr.' + name; try { a = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { } const now = Date.now(); a = a.filter(t => now - t < ms); a.push(now); try { localStorage.setItem(k, JSON.stringify(a)); } catch (e) { } },
  pending: '',   // id of the authenticator factor we still need a code from
  async checkMfa() { try { const f = await this.factors(); if (f.length && this.ses) { this.pending = f[0].id; this.ses.pending = true; this.keep(); } } catch (e) { } return !!this.pending; },
  async factors() { const u = await this.req('/auth/v1/user'); return ((u && u.factors) || []).filter(f => f.factor_type === 'totp' && f.status === 'verified'); },
  async mfaEnroll() { const j = await this.req('/auth/v1/factors', { method: 'POST', body: { factor_type: 'totp', friendly_name: 'Owestar ' + new Date().toISOString().slice(0, 10) + ' ' + Math.random().toString(36).slice(2, 6) } }); this.enroll = { id: j.id, qr: (j.totp || {}).qr_code, secret: (j.totp || {}).secret }; },
  async mfaCode(factorId, code) {
    this.thr('mfa', 5, 15 * 6e4);
    try {
      const ch = await this.req(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', body: {} });
      const j = await this.req(`/auth/v1/factors/${factorId}/verify`, { method: 'POST', body: { challenge_id: ch.id, code } });
      if (!this.take(j)) throw new Error('That code didn’t work');
    } catch (e) { this.thrAdd('mfa', 15 * 6e4); throw e; }
    this.pending = ''; this.mfaOn = factorId;
  },
  async mfaRemove() { if (!this.mfaOn) return; await this.req('/auth/v1/factors/' + this.mfaOn, { method: 'DELETE' }); this.mfaOn = ''; },
  async signOutAll() { try { await this.req('/auth/v1/logout?scope=global', { method: 'POST' }); } catch (e) { } this.ses = null; this.pending = ''; this.keep(); },
  async signOut() { try { await this.req('/auth/v1/logout', { method: 'POST' }); } catch (e) { } this.ses = null; this.keep(); },
  async deleteAccount() { await this.req('/functions/v1/delete-account', { method: 'POST', body: {} }); this.ses = null; this.keep(); },
  // ---- ideas ----
  async topIdeas() { const j = await this.req('/rest/v1/suggestions?select=id,title,body,category,status,vote_count,created_at&order=vote_count.desc,created_at.desc&limit=30', { auth: !!this.ses }); this.ideas = j || []; if (this.ses) { try { const v = await this.req('/rest/v1/suggestion_votes?select=suggestion_id'); this.mine = new Set((v || []).map(x => x.suggestion_id)); } catch (e) { } } return this.ideas; },
  async suggest({ title, body, category }) {
    const row = { title: String(title).trim().slice(0, 120), body: String(body || '').trim().slice(0, 2000) || null, category: category || 'idea', user_id: (this.user() || {}).id || null };
    try { await this.req('/rest/v1/suggestions', { method: 'POST', body: row, auth: !!this.ses, prefer: 'return=minimal' }); return true; }
    catch (e) { if (e.status && e.status < 500 && e.status !== 408) throw e; this.queue('suggest', row); return false; }   // offline: sent later
  },
  async vote(id) {
    const on = this.mine.has(id);
    if (on) await this.req(`/rest/v1/suggestion_votes?suggestion_id=eq.${id}&user_id=eq.${this.user().id}`, { method: 'DELETE' });
    else await this.req('/rest/v1/suggestion_votes', { method: 'POST', body: { suggestion_id: id, user_id: this.user().id }, prefer: 'return=minimal' });
    on ? this.mine.delete(id) : this.mine.add(id);
    const it = (this.ideas || []).find(x => x.id === id); if (it) it.vote_count += on ? -1 : 1;
  },
  // ---- logs (opt-in, no personal data) ----
  log(event, meta, level) {
    try {
      if (!this.on() || !(S.settings && S.settings.reports)) return;
      this.queue('log', { event: String(event).slice(0, 80), level: level || 'info', meta: this.clean(meta), user_id: (this.user() || {}).id || null, app_version: typeof WEB_VERSION !== 'undefined' ? WEB_VERSION : null, platform: (document.documentElement.className.match(/plat-\w+/) || ['plat-web'])[0].slice(5) });
      clearTimeout(this._lt); this._lt = setTimeout(() => this.flush(), 4000);
    } catch (e) { }
  },
  clean(m) {   // only short plain values; nothing that looks like money, a name or a message
    const out = {}; Object.entries(m || {}).slice(0, 12).forEach(([k, v]) => { if (typeof v === 'number' || typeof v === 'boolean') out[k] = v; else if (typeof v === 'string') out[k] = v.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').slice(0, 160); });
    return out;
  },
  queue(kind, row) { try { const q = JSON.parse(localStorage.getItem(SBQ) || '[]'); q.push({ kind, row, at: Date.now() }); localStorage.setItem(SBQ, JSON.stringify(q.slice(-100))); } catch (e) { } },
  async flush() {
    if (!this.on() || this.busy || !navigator.onLine) return; let q = []; try { q = JSON.parse(localStorage.getItem(SBQ) || '[]'); } catch (e) { } if (!q.length) return;
    this.busy = true;
    try {
      for (const kind of ['log', 'suggest']) {
        const rows = q.filter(x => x.kind === kind).map(x => x.row); if (!rows.length) continue;
        try { await this.req(kind === 'log' ? '/rest/v1/app_logs' : '/rest/v1/suggestions', { method: 'POST', body: rows, auth: !!this.ses, prefer: 'return=minimal' }); q = q.filter(x => x.kind !== kind); }
        catch (e) { if (e.status && e.status < 500) q = q.filter(x => x.kind !== kind); }   // rejected for good: drop it
      }
      localStorage.setItem(SBQ, JSON.stringify(q));
    } finally { this.busy = false; }
  },
  // ---- encrypted backup (same key as sync, so only you can read it) ----
  async backupPush() {
    if (!(S.sync && S.sync.key)) throw new Error('Turn on sync first (Settings → Your account), so there is a key to lock the backup with.');
    const v = await vault(), pk = await packJSON(v.aes, payload(S)), uid0 = this.user().id;
    const cur = await this.req(`/rest/v1/vaults?select=id,rev&owner_id=eq.${uid0}&slot=eq.account`);
    if (cur && cur[0]) await this.req(`/rest/v1/vaults?id=eq.${cur[0].id}`, { method: 'PATCH', body: { iv: pk.iv, ciphertext: pk.c, rev: (cur[0].rev || 0) + 1 }, prefer: 'return=minimal' });
    else await this.req('/rest/v1/vaults', { method: 'POST', body: { owner_id: uid0, slot: 'account', kind: 'account', iv: pk.iv, ciphertext: pk.c }, prefer: 'return=minimal' });
    S.settings.sbBackup = Date.now(); save();
  },
  async backupPull() {
    if (!(S.sync && S.sync.key)) throw new Error('Enter your account key first (Settings → Your account).');
    const r = await this.req(`/rest/v1/vaults?select=iv,ciphertext,updated_at&owner_id=eq.${this.user().id}&slot=eq.account`);
    if (!r || !r[0]) throw new Error('No backup found yet.');
    const v = await vault(), remote = await unpackJSON(v.aes, { iv: r[0].iv, c: r[0].ciphertext });
    mergeInto(S, remote); syncFriends(); save(); render();
  },
};
SB.load();
try { if (SB.fromHash()) SB.checkMfa().then(p => setTimeout(() => { try { if (p) { SB.step = 'mfa'; modal = { kind: 'sbin', html: sbModalSignIn }; } else say('Signed in', null, { icon: 'check' }); render(); } catch (e) { } }, 600)); } catch (e) { }
addEventListener('online', () => SB.flush()); setTimeout(() => SB.flush(), 5000);
// real errors only, and only when the person turned reports on
addEventListener('error', e => SB.log('js_error', { msg: e.message, file: String(e.filename || '').split('/').pop(), line: e.lineno }, 'error'));
addEventListener('unhandledrejection', e => SB.log('promise_rejected', { msg: String((e.reason && e.reason.message) || e.reason || '') }, 'error'));

// ---------- screens ----------
const sbEsc = s => esc(String(s == null ? '' : s));
function sbCard() {
  if (!SB.on()) return '';
  const u = SB.user(), rep = !!(S.settings && S.settings.reports), bk = S.settings && S.settings.sbBackup;
  return `<div class="sec">Cloud and feedback</div><div class="card flush sbcard">
    <div class="lrow">${ms('cloud', 20)}<div class="grow"><div class="t">${u ? sbEsc(u.email || 'Signed in') : 'Cloud account'}</div><div class="faint">${u ? 'Your backup and ideas are tied to this account.' : 'Sign in to back up (encrypted) and vote on ideas.'}</div></div>${u ? `<button class="gbtn sm" data-a="sb" data-k="out">Sign out</button>` : `<button class="gbtn pro sm" data-a="sb" data-k="in">Sign in</button>`}</div>
    ${u ? `<div class="lrow">${ms('cloud', 20)}<div class="grow"><div class="t">Encrypted cloud backup</div><div class="faint">${bk ? 'Last backup ' + sbEsc(new Date(bk).toLocaleString()) : 'Locked with your account key before it leaves this device.'}</div></div><button class="gbtn sm" data-a="sb" data-k="push">Back up</button><button class="gbtn sm ghost" data-a="sb" data-k="pull">Restore</button></div>` : ''}
    ${u ? sbSecRows() : ''}
    <div class="lrow tap" data-a="sb" data-k="ideas" tabindex="0" role="button">${ms('bolt', 20)}<div class="grow"><div class="t">Ideas and bugs</div><div class="faint">Tell us what to build next. Vote on what others want.</div></div>${ms('chevron_right', 18)}</div>
    <div class="lrow">${ms('info', 20)}<div class="grow"><div class="t">Send error reports</div><div class="faint">Helps us fix crashes. No amounts, names or messages. Off by default.</div></div><label class="switch"><input type="checkbox" data-a="sb" data-k="rep" ${rep ? 'checked' : ''} aria-label="Send error reports"></label></div>
  </div>`;
}
function sbSecRows() {
  if (SB.mfaOn === undefined) { SB.mfaOn = null; SB.factors().then(f => { SB.mfaOn = f.length ? f[0].id : ''; render(); }).catch(() => { SB.mfaOn = ''; }); }
  return `<div class="lrow">${ms('shield_lock', 20)}<div class="grow"><div class="t">Two-step sign-in</div><div class="faint">${SB.mfaOn ? 'On. A code from your authenticator app is needed to sign in.' : 'Add an authenticator app so email alone can’t open your account.'}</div></div>${SB.mfaOn ? `<button class="gbtn sm" data-a="sb" data-k="mfaoff">Turn off</button>` : `<button class="gbtn sm pro" data-a="sb" data-k="mfaon">Set up</button>`}</div>
    <div class="lrow">${ms('logout', 20)}<div class="grow"><div class="t">Sign out everywhere</div><div class="faint">Ends every Owestar Cloud session, on every device.</div></div><button class="gbtn sm" data-a="sb" data-k="outall">Sign out</button></div>`;
}
function sbModalSignIn() {
  const e1 = SB.step === 'email', m2 = SB.step === 'mfa';
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Sign in" style="max-width:420px">
    <div class="mhd">${ms('cloud', 20)}<b class="grow">Sign in</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd">
      ${e1 ? `<div class="muted" style="margin:0 0 10px">We’ll email you a 6-digit code. No password to remember.</div>
        <input class="field" id="sb-email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" aria-label="Email" value="${sbEsc(SB.email)}">`
        : `<div class="muted" style="margin:0 0 10px">${m2 ? 'One more step. Enter the 6-digit code from your authenticator app.' : `We sent a code to <b>${sbEsc(SB.email)}</b>. It can take a minute.`}</div>
        <input class="field" id="sb-code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456" aria-label="Code" style="letter-spacing:.2em;text-align:center;font-size:22px">`}
      ${SB.err ? `<div class="err">${ms('info', 16)} ${sbEsc(SB.err)}</div>` : ''}
      ${e1 ? `<div class="row" style="gap:8px;margin-top:12px"><button class="gbtn" data-a="sb" data-k="google">Google</button><button class="gbtn" data-a="sb" data-k="apple">Apple</button></div>` : ''}
    </div>
    <div class="mft">${e1 ? '' : `<button class="gbtn ghost" data-a="sb" data-k="${m2 ? 'cancel2' : 'back'}">${m2 ? 'Cancel' : 'Use another email'}</button>`}<span class="grow"></span><button class="gbtn pro" data-a="sb" data-k="${e1 ? 'send' : m2 ? 'mfaverify' : 'verify'}" ${SB.busy ? 'disabled' : ''}>${e1 ? 'Email me a code' : 'Sign in'}</button></div></div></div>`;
}
function sbModalMfa() {
  const e = SB.enroll || {};
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Two-step sign-in" style="max-width:420px">
    <div class="mhd">${ms('shield_lock', 20)}<b class="grow">Two-step sign-in</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="muted" style="margin:0 0 10px">Scan this with an authenticator app (1Password, Google Authenticator, Authy). Then type the 6-digit code it shows.</div>
      ${e.qr ? `<div style="display:flex;justify-content:center;margin:6px 0 10px"><img src="${sbEsc(e.qr)}" alt="QR code for your authenticator app" width="180" height="180" style="background:#fff;border-radius:12px;padding:8px"></div>` : ''}
      ${e.secret ? `<div class="faint" style="text-align:center;margin-bottom:10px">Or enter this key: <b style="user-select:all;letter-spacing:.06em">${sbEsc(e.secret)}</b></div>` : ''}
      <input class="field" id="sb-mcode" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456" aria-label="Code from your authenticator" style="letter-spacing:.2em;text-align:center;font-size:22px">
      ${SB.err ? `<div class="err">${ms('info', 16)} ${sbEsc(SB.err)}</div>` : ''}</div>
    <div class="mft"><span class="grow"></span><button class="gbtn pro" data-a="sb" data-k="mfaconfirm" ${SB.busy ? 'disabled' : ''}>Turn on</button></div></div></div>`;
}
const SB_ST = { new: 'New', planned: 'Planned', building: 'Building', shipped: 'Shipped', declined: 'Not now' };
function sbModalIdeas() {
  const list = SB.ideas;
  return `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="Ideas and bugs" style="max-width:480px;max-height:92vh;display:flex;flex-direction:column">
    <div class="mhd">${ms('bolt', 20)}<b class="grow">Ideas and bugs</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd" style="overflow:auto">
      <input class="field" id="sb-title" maxlength="120" placeholder="What should we build or fix?" aria-label="Idea title" value="${sbEsc(SB.draft && SB.draft.t)}">
      <textarea class="field" id="sb-body" maxlength="2000" placeholder="More detail (optional)" aria-label="Details" style="margin-top:8px">${sbEsc(SB.draft && SB.draft.b)}</textarea>
      <div class="qxchips" style="margin-top:8px" role="group" aria-label="Kind">${[['idea', 'Idea'], ['bug', 'Bug'], ['design', 'Design']].map(([k, l]) => `<button class="qxc" data-a="sb" data-k="cat" data-v="${k}" aria-pressed="${(SB.cat || 'idea') === k}"><span>${l}</span></button>`).join('')}<span class="grow"></span><button class="gbtn pro sm" data-a="sb" data-k="post" ${SB.busy ? 'disabled' : ''}>Send</button></div>
      ${SB.err ? `<div class="err">${ms('info', 16)} ${sbEsc(SB.err)}</div>` : ''}
      <div class="qxlab" style="margin-top:14px">What people are asking for</div>
      ${!list ? `<div class="faint" style="padding:8px 0">Loading…</div>` : !list.length ? `<div class="faint" style="padding:8px 0">Nothing yet. Be the first.</div>` : list.map(i => `<div class="lrow" style="min-height:52px"><div class="grow"><div class="t">${sbEsc(i.title)}</div><div class="faint">${sbEsc(SB_ST[i.status] || i.status)} · ${sbEsc(i.category)}</div></div><button class="gbtn sm ${SB.mine.has(i.id) ? 'pro' : ''}" data-a="sb" data-k="vote" data-v="${i.id}" ${SB.user() ? '' : 'title="Sign in to vote"'} aria-pressed="${SB.mine.has(i.id)}">${ms('arrow_upward', 14)} ${i.vote_count}</button></div>`).join('')}
    </div></div></div>`;
}
async function sbDo(fn, after) { SB.busy = true; SB.err = ''; render(); try { await fn(); } catch (e) { SB.err = e.message === 'Failed to fetch' ? 'Can’t reach the cloud right now. Check your connection.' : e.message; } SB.busy = false; if (after) after(); render(); }
function sbClick(t) {
  const k = t.dataset.k, v = t.dataset.v;
  if (k === 'in') { SB.step = 'email'; SB.err = ''; modal = { kind: 'sbin', html: sbModalSignIn }; render(); setTimeout(() => document.getElementById('sb-email')?.focus(), 60); }
  else if (k === 'send') { const em = (document.getElementById('sb-email') || {}).value || SB.email; SB.email = String(em).trim(); if (!/^\S+@\S+\.\S+$/.test(SB.email)) { SB.err = 'Enter a valid email.'; return render(); } sbDo(() => SB.sendCode(SB.email), () => { if (!SB.err) { SB.step = 'code'; setTimeout(() => document.getElementById('sb-code')?.focus(), 60); } }); }
  else if (k === 'back') { SB.step = 'email'; SB.err = ''; render(); }
  else if (k === 'mfaverify') { const c = ((document.getElementById('sb-code') || {}).value || '').trim(); sbDo(() => SB.mfaCode(SB.pending, c), () => { if (!SB.err) { modal = null; say('Signed in', null, { icon: 'check' }); } }); }
  else if (k === 'cancel2') { SB.signOut().then(() => { SB.pending = ''; SB.step = 'email'; modal = null; render(); }); }
  else if (k === 'mfaon') { SB.err = ''; sbDo(() => SB.mfaEnroll(), () => { if (!SB.err) modal = { kind: 'sbmfa', html: sbModalMfa }; }); }
  else if (k === 'mfaconfirm') { const c = ((document.getElementById('sb-mcode') || {}).value || '').trim(); sbDo(() => SB.mfaCode(SB.enroll.id, c), () => { if (!SB.err) { modal = null; SB.enroll = null; say('Two-step sign-in is on', null, { icon: 'shield_lock' }); } }); }
  else if (k === 'mfaoff') { sheet = { title: 'Turn off two-step sign-in? Anyone with your email could then sign in.', opts: [{ icon: 'shield_lock', label: 'Turn off', fn: () => SB.mfaRemove().then(() => { say('Two-step sign-in is off'); render(); }).catch(e => say(e.message)) }] }; render(); }
  else if (k === 'outall') { sheet = { title: 'Sign out of Owestar Cloud on every device?', opts: [{ icon: 'logout', label: 'Sign out everywhere', fn: () => SB.signOutAll().then(() => { say('Signed out everywhere'); render(); }) }] }; render(); }
  else if (k === 'verify') { const c = ((document.getElementById('sb-code') || {}).value || '').trim(); sbDo(() => SB.verify(SB.email, c), () => { if (!SB.err) { if (SB.pending) { SB.step = 'mfa'; setTimeout(() => document.getElementById('sb-code')?.focus(), 60); } else { modal = null; say('Signed in', null, { icon: 'check' }); } } }); }
  else if (k === 'google' || k === 'apple') SB.oauth(k);
  else if (k === 'out') SB.signOut().then(() => { say('Signed out'); render(); });
  else if (k === 'push') { SB.backupPush().then(() => { say('Backed up (encrypted)'); render(); }).catch(e => say(e.message)); }
  else if (k === 'pull') { sheet = { title: 'Restore from your cloud backup? It is merged with what is on this device.', opts: [{ icon: 'cloud', label: 'Restore', fn: () => SB.backupPull().then(() => say('Restored')).catch(e => say(e.message)) }] }; render(); }
  else if (k === 'ideas') { SB.err = ''; SB.draft = { t: '', b: '' }; modal = { kind: 'sbideas', html: sbModalIdeas }; render(); SB.topIdeas().then(render).catch(e => { SB.ideas = []; SB.err = 'Can’t load ideas right now.'; render(); }); }
  else if (k === 'cat') { SB.cat = v; render(); }
  else if (k === 'post') {
    const ti = (document.getElementById('sb-title') || {}).value || '', bo = (document.getElementById('sb-body') || {}).value || '';
    if (ti.trim().length < 3) { SB.err = 'Give it a short title.'; return render(); }
    sbDo(async () => { const sent = await SB.suggest({ title: ti, body: bo, category: SB.cat || 'idea' }); SB.draft = { t: '', b: '' }; say(sent ? 'Thanks. We read every one.' : 'Saved. It will send when you’re back online.'); if (sent) SB.topIdeas().then(render).catch(() => { }); });
  }
  else if (k === 'vote') { if (!SB.user()) { SB.err = 'Sign in to vote.'; return render(); } SB.vote(v).then(render).catch(e => { SB.err = e.message; render(); }); }
  else if (k === 'rep') { S.settings.reports = !!t.checked; save(); if (t.checked) say('Error reports on. Thank you.'); }
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a=sb]'); if (!t) return; if (t.dataset.k === 'rep') return; e.stopPropagation(); sbClick(t); }, true);
document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.a === 'sb' && t.dataset.k === 'rep') sbClick(t); }, true);
document.addEventListener('input', e => { const id = e.target && e.target.id; if (id === 'sb-title') (SB.draft = SB.draft || {}).t = e.target.value; else if (id === 'sb-body') (SB.draft = SB.draft || {}).b = e.target.value; else if (id === 'sb-email') SB.email = e.target.value; }, true);
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || !modal) return; if (modal.kind === 'sbin') { e.preventDefault(); sbClick({ dataset: { k: SB.step === 'email' ? 'send' : SB.step === 'mfa' ? 'mfaverify' : 'verify' } }); } else if (modal.kind === 'sbmfa') { e.preventDefault(); sbClick({ dataset: { k: 'mfaconfirm' } }); } }, true);
{ const _st = settingsScreen; settingsScreen = function () { const h = _st.apply(this, arguments); if (typeof h !== 'string' || !SB.on() || h.includes('Cloud and feedback')) return h; const i = h.indexOf('Delete my account and data'); const at = i > 0 ? h.lastIndexOf('<div class="sec"', i) : -1; return at > 0 ? h.slice(0, at) + sbCard() + h.slice(at) : h + sbCard(); }; }
