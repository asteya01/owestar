/* Say it. Tap the mic, say "Dinner 45 with Sam, I paid", and the Add expense sheet opens already filled in.
   The audio goes to the Owestar server (/stt), which asks Deepgram for the words and keeps nothing. Free gets a few a month,
   Pro and Max get plenty. If the server can't be reached the browser's own speech recognition is used when it has one.
   Nothing is ever saved without you pressing Add: the words become a prefilled sheet you check first. */
(() => {
  const SP = window.SP = { st: 'idle', text: '', err: '', left: null, limit: null, tier: null, lv: 0, secs: 0, parsed: null, stream: null, rec: null, raf: 0, abort: false };
  const base = () => { try { return String(proServer() || '').replace(/^ws/, 'http').replace(/\/+$/, ''); } catch (e) { return ''; } };
  const voiceId = () => { if (S.pro && S.pro.id) return S.pro.id; if (!S.voiceId) { S.voiceId = proIdNew(); save(); } return S.voiceId; };
  const LANG = () => { const l = (S.settings && S.settings.lang) || 'en'; return /^(en|es|fr|de|pt|it|ja|zh|ko|ru|hi|nl)$/.test(l) ? l : 'en'; };
  const known = () => {
    const names = new Map(); (S.friends || []).forEach(f => names.set(f.name.trim().toLowerCase(), f.name.trim()));
    S.groups.forEach(g => g.members.forEach(m => { if (m.id !== me(g)) names.set(m.name.trim().toLowerCase(), m.name.trim()); }));
    return [...names.values()].filter(n => n && n.toLowerCase() !== 'you');
  };
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const esc2 = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // ---- words -> a prefilled Add expense sheet ----
  function spParse(raw) {
    let t = ' ' + String(raw || '').replace(/\s+/g, ' ').trim() + ' ', amount = '';
    let m = t.match(/(\d+)\s*(?:dollars?|bucks|euros?|pounds?)\s*(?:and\s*)?(\d{1,2})\b/i);
    if (m) { amount = m[1] + '.' + m[2].padStart(2, '0'); t = t.replace(m[0], ' '); }
    else if ((m = t.match(/[$€£]?\s*(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:dollars?|bucks|euros?|pounds?|usd|eur|gbp)?(?![\d])/i))) { amount = m[1].replace(',', '.'); t = t.replace(m[0], ' '); }
    const people = known(), names = [], groups = [];
    S.groups.forEach(g => { const re = new RegExp('\\b(?:in|for|on|at)?\\s*\\b' + esc2(g.name) + '\\b', 'i'); if (g.name.length > 2 && re.test(t)) { groups.push(g); t = t.replace(re, ' '); } });
    // an "X paid" / "paid by X" tells who paid
    let payer = 'me', who = null;
    const pm = t.match(/\bpaid by (\p{L}[\p{L}'-]*)/iu) || t.match(/\b(\p{L}[\p{L}'-]*) (?:paid|covered|treated)\b/iu);
    if (pm && !/^(i|we|you|who|he|she|they|it)$/i.test(pm[1])) who = pm[1];
    for (const n of people) { const re = new RegExp('(^|[^\\p{L}])' + esc2(n) + '(?=$|[^\\p{L}])', 'iu'); if (re.test(t)) { names.push(n); if (who && who.toLowerCase() === n.toLowerCase()) payer = n.toLowerCase(); t = t.replace(re, '$1 '); } }
    // a capitalised name after "with" that we do not know yet becomes "someone new"
    const wm = t.match(/\bwith ((?:\p{Lu}[\p{L}'-]*)(?:(?:,| and|,? and) \p{Lu}[\p{L}'-]*)*)/u);
    if (wm) wm[1].split(/,| and /).map(s => s.trim()).filter(Boolean).forEach(n => { if (!names.some(k => k.toLowerCase() === n.toLowerCase())) names.push(n); t = t.replace(new RegExp('\\b' + esc2(n) + '\\b'), ' '); });
    if (who && payer === 'me' && !/^(i|we)$/i.test(who) && !names.some(k => k.toLowerCase() === who.toLowerCase())) { names.push(cap(who)); payer = who.toLowerCase(); }
    const covered = /\b(i covered|covered|my treat|on me|treated)\b/i.test(t) && payer === 'me';
    const desc = cap(t.replace(/\b(i|we)\s+(paid|covered|got|treated)\b/ig, ' ').replace(/\bpaid( for| by)?\b|\bcovered\b|\btreated\b|\bsplit( it)?( equally| evenly| with)?\b|\bmy treat\b|\bon me\b/ig, ' ')
      .replace(/\b(add|please|an expense|expense|dollars?|bucks|with|and)\b/ig, ' ').replace(/[,.;]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(for|on|at|the) /i, '').replace(/ (for|on|at|in)$/i, '').trim());
    return { amount, desc, names, groups, payer, mode: covered ? 'covered' : 'split' };
  }
  const spSummary = p => [p.amount ? formatMoney(Math.round(parseFloat(p.amount) * 100), (S.groups[0] && S.groups[0].cur) || '$') : 'no amount yet', p.desc || 'no description yet', p.names.length ? 'with ' + p.names.join(', ') : p.groups.length ? 'in ' + p.groups[0].name : '', p.payer !== 'me' ? cap(p.payer) + ' paid' : p.mode === 'covered' ? 'you covered them' : ''].filter(Boolean).join(' · ');
  window.spParse = spParse;

  // ---- the sheet ----
  const open = () => { modal = { kind: 'html', spk: true, html: spHTML }; render(); };
  const draw = () => { if (modal && modal.spk) render(); };
  function spHTML() {
    const q = SP.left != null ? `<div class="faint spk-q">${SP.left} of ${SP.limit} left this month${SP.tier === 'free' ? ' · Pro gets more' : ''}</div>` : '';
    let body = '';
    if (SP.st === 'idle') body = `<button class="spk-mic" data-sp="mic" aria-label="Start talking">${ms('mic', 34)}</button><div class="spk-t">Tap and say it</div>
      <div class="spk-ex"><span>“Dinner 45 with Sam, I paid”</span><span>“Sam paid 12.50 for coffee”</span></div>${q}`;
    else if (SP.st === 'rec') body = `<button class="spk-mic rec" id="sp-ring" data-sp="stop" style="--lv:${SP.lv}" aria-label="Done talking">${ms('stop', 30)}</button><div class="spk-t">Listening…</div><div class="faint">Stops by itself when you pause</div>`;
    else if (SP.st === 'work') body = `<div class="spk-work"><span class="spin"></span></div><div class="spk-t">Getting the words…</div>`;
    else if (SP.st === 'text') body = `<div class="spk-t" style="margin-bottom:8px">Did I hear that right?</div><input class="field" id="sp-text" value="${esc(SP.text)}" aria-label="What you said" autocomplete="off">
      <div class="spk-sum">${esc(SP.parsed ? spSummary(SP.parsed) : '')}</div>${q}`;
    else body = `<div class="spk-err">${ms('info', 20)}<span>${esc(SP.err)}</span></div>`;
    const foot = SP.st === 'text' ? `<button class="gbtn" data-sp="again">Say it again</button><span class="grow"></span><button class="gbtn pro" data-sp="use">Open Add expense</button>`
      : SP.st === 'err' ? `<button class="gbtn" data-a="closemodal">Close</button><span class="grow"></span><button class="gbtn pro" data-sp="again">Try again</button>`
      : `<span class="grow"></span><button class="gbtn" data-sp="cancel">${SP.st === 'idle' ? 'Close' : 'Cancel'}</button>`;
    return `<div class="modal wowm" data-sp="outside"><div class="mpanel wowp spk" role="dialog" aria-label="Say it" style="max-width:400px"><div class="spk-body">${body}</div><div class="mft">${foot}</div></div></div>`;
  }
  function spStop(hard) {
    SP.abort = !!hard; cancelAnimationFrame(SP.raf);
    try { if (SP.rec && SP.rec.state !== 'inactive') SP.rec.stop(); } catch (e) { }
    if (hard) { try { SP.stream && SP.stream.getTracks().forEach(t => t.stop()); } catch (e) { } SP.stream = null; }
  }
  const fail = msg => { SP.st = 'err'; SP.err = msg; draw(); };
  async function spStart() {
    SP.err = ''; SP.text = ''; SP.parsed = null;
    if (!navigator.mediaDevices || !window.MediaRecorder) return browserListen('Recording isn’t available here.');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { return fail('Owestar can’t use the microphone. Allow it in your device or browser settings, then try again.'); }
    SP.stream = stream; SP.st = 'rec'; SP.lv = 0; SP.abort = false; draw();
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
    const chunks = []; let rec; try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined); } catch (e) { stream.getTracks().forEach(t => t.stop()); return fail('Recording isn’t available here.'); }
    SP.rec = rec; rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); SP.stream = null; cancelAnimationFrame(SP.raf); if (SP.abort || !modal || !modal.spk) return; send(new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' })); };
    rec.start(250);
    // level ring + "stop when they pause" (needs some speech first, then 1.4 s of quiet), never longer than 25 s
    let spoke = false, last = performance.now(); const t0 = last, an = (() => { try { const c = new (window.AudioContext || window.webkitAudioContext)(), a = c.createAnalyser(); a.fftSize = 512; c.createMediaStreamSource(stream).connect(a); a._c = c; return a; } catch (e) { return null; } })(), buf = new Uint8Array(512);
    const tick = now => {
      if (SP.abort || !modal || !modal.spk || SP.st !== 'rec') { try { an && an._c.close(); } catch (e) { } if (SP.st === 'rec' && (!modal || !modal.spk)) spStop(true); return; }
      let lv = 0; if (an) { an.getByteTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; } lv = Math.min(1, Math.sqrt(s / buf.length) * 6); }
      SP.lv = +(SP.lv * .6 + lv * .4).toFixed(2); const el = document.getElementById('sp-ring'); if (el) el.style.setProperty('--lv', SP.lv);
      if (lv > .08) { spoke = true; last = now; }
      if (an ? (spoke && now - last > 1400) : now - t0 > 6000) { try { an && an._c.close(); } catch (e) { } return spStop(false); }
      if (!spoke && now - t0 > 9000) { try { an && an._c.close(); } catch (e) { } SP.abort = true; spStop(true); return fail('I didn’t hear anything. Hold the phone a little closer and try again.'); }
      if (now - t0 > 25000) { try { an && an._c.close(); } catch (e) { } return spStop(false); }
      SP.raf = requestAnimationFrame(tick);
    };
    SP.raf = requestAnimationFrame(tick);
  }
  async function send(blob) {
    if (blob.size < 800) return fail('That was too short. Tap the mic and say the whole thing.');
    SP.st = 'work'; draw();
    const b = base(); if (!b) return browserListen('Voice needs the Owestar server, which isn’t connected on this copy yet.');
    const terms = known().slice(0, 12).map(n => n.replace(/[,&=#]/g, ' ')).join(',');
    try {
      const r = await fetch(`${b}/stt?id=${voiceId()}&lang=${LANG()}${terms ? '&terms=' + encodeURIComponent(terms) : ''}`, { method: 'POST', headers: { 'content-type': (blob.type || 'audio/webm').split(';')[0] }, body: blob });
      const j = await r.json().catch(() => ({}));
      if (r.status === 429 && j.error === 'quota') {
        SP.left = 0; SP.limit = j.limit; SP.tier = j.tier;
        if (typeof isPro === 'function' && !isPro() && needPro('voice') === false) return;      // the Pro paywall takes over
        return fail(`You’ve used all ${j.limit} voice adds this month. Typing always works, and they reset on the 1st.`);
      }
      if (r.status === 429) return fail(j.error === 'ip' ? 'Too many voice adds from this network today. Try again tomorrow, or type it.' : 'Voice is very busy right now. Type it for now and try again later.');
      if (r.status === 501) return browserListen('Voice isn’t switched on for this copy of Owestar yet.');
      if (!r.ok) return browserListen('Couldn’t reach the voice service.');
      SP.left = j.left; SP.limit = j.limit; SP.tier = j.tier;
      if (!j.text) return fail('I didn’t catch any words. Try again a little closer to the mic.');
      got(j.text);
    } catch (e) { browserListen('Couldn’t reach Owestar. Check your connection.'); }
  }
  // free backup when the server can't be reached: the browser's own speech recognition, if it has one
  function browserListen(why) {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return fail(why + ' You can still type it with Add expense.');
    try {
      const r = new R(); r.lang = LANG(); r.interimResults = false; r.maxAlternatives = 1; SP.st = 'rec'; SP.lv = .3; draw();
      r.onresult = e => { const t = e.results[0] && e.results[0][0] && e.results[0][0].transcript; if (t) got(t); else fail('I didn’t catch any words.'); };
      r.onerror = () => fail(why + ' You can still type it with Add expense.'); r.onend = () => { if (SP.st === 'rec') fail('I didn’t catch any words.'); };
      SP.browserRec = r; r.start();
    } catch (e) { fail(why); }
  }
  function got(text) { SP.text = text.trim(); SP.parsed = spParse(SP.text); SP.st = 'text'; if (window.phTrack) phTrack('voice_used', { ok: true }); draw(); setTimeout(() => { const i = document.getElementById('sp-text'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 80); }
  function spUse() {
    const p = SP.parsed || spParse(SP.text), sel = [];
    if (p.groups[0] && !p.names.length) sel.push({ k: 'g', v: p.groups[0].id }); else p.names.forEach(n => sel.push({ k: 'p', v: n }));
    if (window.PH) PH.via = 'voice';
    modal = null; render();
    qxOpen({ amount: p.amount, desc: p.desc, sel, payer: p.payer, mode: p.mode });
  }

  window.spVoiceId = voiceId;
  window.spOpen = () => { SP.st = 'idle'; SP.text = ''; SP.parsed = null; open(); };
  window.addEventListener('click', ev => {
    const t = ev.target.closest && ev.target.closest('[data-sp]'); if (!t) return;
    const a = t.dataset.sp; if (a === 'outside' && ev.target !== t) return;
    ev.preventDefault(); ev.stopPropagation();
    if (a === 'say') { if (typeof haptic === 'function') haptic('tap'); return spOpen(); }
    if (a === 'mic') { if (typeof haptic === 'function') haptic('select'); return spStart(); }
    if (a === 'stop') return spStop(false);
    if (a === 'again') { SP.st = 'idle'; SP.err = ''; draw(); return spStart(); }
    if (a === 'use') return spUse();
    if (a === 'cancel' || a === 'outside') { spStop(true); try { SP.browserRec && SP.browserRec.abort(); } catch (e) { } modal = null; return render(); }
  }, true);
  window.addEventListener('input', ev => { if (ev.target && ev.target.id === 'sp-text') { SP.text = ev.target.value; SP.parsed = spParse(SP.text); const s = document.querySelector('.spk-sum'); if (s) s.textContent = spSummary(SP.parsed); } }, true);
  window.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target && ev.target.id === 'sp-text') { ev.preventDefault(); spUse(); } }, true);

  // ---- where it lives: the Add expense sheet and the Home tiles ----
  { const _q = qxHTML; qxHTML = function () { const h = _q.apply(this, arguments); return typeof h === 'string' ? h.replace(/(<button class="gbtn ghost" data-a="qx" data-k="text"[^>]*>[^]*?<\/button>)/, c => c + `<button class="gbtn ghost" data-sp="say" title="Say it" aria-label="Say it">${ms('mic', 16)}</button>`) : h; }; }
  { const _h = home; home = function () { const h = _h.apply(this, arguments); if (typeof h !== 'string' || h.includes('data-sp="say"')) return h;
    return h.replace(/(<button class="qa" data-w="perks">)/, `<button class="qa" data-sp="say">${ms('mic', 18)} Say it</button>$1`); }; }
// Two more tiles so the Home grid ends on a full row (15 = 5 rows of 3 on phones, 3 rows of 5 on desktop)
{ const _h2 = home; home = function () { const h = _h2.apply(this, arguments); if (typeof h !== 'string' || h.includes('data-sp="pip"')) return h;
    return h.replace(/(<button class="qa" data-sp="say">[^]*?<\/button>)/, c => c + `<button class="qa" data-sp="pip">${ms('chat_bubble', 18)} Ask Pip</button><button class="qa" data-sp="locks">${ms('lock', 18)} Locks</button>`); }; }
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-sp=pip],[data-sp=locks]'); if (!t) return; e.preventDefault(); e.stopPropagation();
  if (t.dataset.sp === 'pip') { if (typeof pcOpen === 'function') pcOpen(); } else go({ v: 'friends' }); }, true);

  PRO_WHY.voice = ['Say it, don’t type it', 'Pro gives you 200 voice adds a month, Max 1,000. Typing is always free.', 'mic', 'pro'];
  FEATS.pro.push(['mic', 'Say it, don’t type it', '200 voice adds a month']);
  FEATS.max.push(['mic', 'More voice adds', '1,000 a month']);
  const css = document.createElement('style');
  css.textContent = `.spk-body{display:flex;flex-direction:column;align-items:center;text-align:center;padding:10px 4px 6px;min-height:200px;justify-content:center}
.spk-mic{width:88px;height:88px;border-radius:50%;border:0;display:grid;place-items:center;color:#fff;cursor:pointer;background:linear-gradient(140deg,var(--p),color-mix(in srgb,var(--p) 55%,#4DA8FE));box-shadow:0 10px 30px color-mix(in srgb,var(--p) 40%,transparent),inset 0 1px 0 rgba(255,255,255,.35);transition:transform .25s var(--spring,cubic-bezier(.22,1.28,.36,1))}
.spk-mic:active{transform:scale(.94)}.spk-mic.rec{--lv:0;box-shadow:0 0 0 calc(6px + var(--lv)*26px) color-mix(in srgb,var(--p) 22%,transparent),0 10px 30px color-mix(in srgb,var(--p) 40%,transparent)}
.spk-t{font-weight:650;font-size:17px;margin:16px 0 6px}.spk-ex{display:grid;gap:6px;color:var(--muted,#6b6878);font-size:13px;margin:6px 0 8px}
.spk-q{margin-top:6px}.spk-sum{margin-top:10px;font-size:14px;color:var(--muted,#6b6878);min-height:20px}.spk-work{height:88px;display:grid;place-items:center}
.spk-err{display:flex;gap:10px;align-items:flex-start;text-align:left;padding:4px}.spk-err .ms,.spk-err svg{flex:none}
@media (prefers-reduced-motion:reduce){.spk-mic{transition:none}}`;
  document.head.appendChild(css);
})();
