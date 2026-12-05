/* Owestar bill scanner: camera (with permission), file upload, OCR, receipt parsing, AI split. */
let SC = null; // scanner state while the scan screen is open

function startScan(from) {
  if (!S.groups.length) return say('Make a group first, then scan a bill.');
  const g = G() || S.groups[0];
  SC = { step: 'start', g: g.id, devices: [], deviceId: S.settings.camId || '', stream: null, image: null, progress: 0, status: '', result: null, assign: '', err: '' };
  go({ v: 'scan', g: route.g, from: from || { v: route.v, g: route.g } });
}
function scanLeave() { stopCamera(); if (typeof claimClose === "function") claimClose(); SC = null; }
function stopCamera() { if (SC && SC.stream) { SC.stream.getTracks().forEach(t => t.stop()); SC.stream = null; } }

async function cameraPermission() {
  try { if (navigator.permissions) return (await navigator.permissions.query({ name: 'camera' })).state; } catch (e) { /* not supported */ }
  return 'prompt';
}
async function openCamera() {
  SC.err = '';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { SC.step = 'nocam'; return render(); }
  // macOS asks at the system level first; this shows Apple's own camera prompt.
  if (DESK && DESK.askCamera) { const ok = await DESK.askCamera(); if (ok === false) { SC.step = 'denied'; return render(); } }
  try {
    const want = { video: SC.deviceId ? { deviceId: { exact: SC.deviceId }, width: { ideal: 1920 }, height: { ideal: 1440 } } : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false };
    stopCamera();
    SC.stream = await navigator.mediaDevices.getUserMedia(want);
    S.settings.camAsked = true; save();
    const all = await navigator.mediaDevices.enumerateDevices();
    SC.devices = all.filter(d => d.kind === 'videoinput');
    const track = SC.stream.getVideoTracks()[0];
    SC.deviceId = (track.getSettings && track.getSettings().deviceId) || SC.deviceId;
    SC.step = 'camera';
  } catch (e) {
    SC.step = e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'denied' : e.name === 'NotFoundError' || e.name === 'OverconstrainedError' ? 'nocam' : 'camerr';
    SC.err = e.message || e.name;
  }
  render();
}
function scanTestCamera() { startScan({ v: 'settings' }); }

const OS_HELP = () => {
  if (PLATFORM === 'darwin') return ['Open System Settings', 'Go to Privacy & Security, then Camera', 'Turn on Owestar, then reopen Owestar'];
  if (PLATFORM === 'win32') return ['Open Settings', 'Go to Privacy & security, then Camera', 'Turn on Camera access and "Let desktop apps access your camera"'];
  if (PLATFORM === 'linux') return ['Check the camera is plugged in and not used by another app', 'If your laptop has a camera switch or key, turn it on', 'Some systems ask you to join the "video" group: sudo usermod -aG video $USER, then log out and in'];
  return ['Click the camera icon in the address bar', 'Choose Allow for this site', 'Reload the page'];
};

function scanScreen() {
  if (!SC) SC = { step: 'start', g: (S.groups[0] || {}).id, devices: [], deviceId: S.settings.camId || '', stream: null, image: null, progress: 0, status: '', result: null, assign: '', err: '' };
  const g = S.groups.find(x => x.id === SC.g) || S.groups[0];
  const top = bar('Scan a bill', true, '', true);
  const grp = `<div class="pickrow" data-a="scgroup" role="button" tabindex="0">${badge(g, 32)}<div class="grow"><div class="muted" style="font-size:12px">Split with</div><b>${esc(g.name)}</b> <span class="muted">· ${g.members.length} people</span></div><span class="chg">Change</span></div>`;
  const engine = S.settings.ai === 'claude' && DESK && S.settings.aiKey ? 'Claude AI' : 'on-device reading';
  const upload = (label = 'Upload a photo instead') => `<label class="gbtn sm" style="cursor:pointer">${ms('upload', 18)} ${label}<input type="file" id="sc-file" accept="image/*" hidden></label>`;
  let h = '';
  if (SC.step === 'start') {
    h = `${grp}<div class="card permcard"><div class="permicon">${ms('photo_camera', 44)}</div>
      <h2>Allow camera for scanning?</h2>
      <div class="muted" style="font-size:15px">Owestar uses your ${DESK ? "computer's built-in camera (or any camera you plug in)" : 'camera'} to photograph a bill or tax statement, then reads it and splits it for you.</div>
      <div class="permlist">
        <div>${ms('videocam', 20)}<span>Camera turns on only on this screen, and off as soon as you leave it.</span></div>
        <div>${ms('lock', 20)}<span>${engine === 'Claude AI' ? 'The photo is sent to Claude AI to read it, using your own API key.' : 'The photo is read on this device. Nothing is uploaded.'}</span></div>
        <div>${ms('block', 20)}<span>No video is recorded. You can say no and upload a photo instead.</span></div>
      </div>
      <div class="row" style="justify-content:center;gap:10px;flex-wrap:wrap"><button class="gbtn pro" data-a="scallow">${ms('photo_camera', 20)} Allow camera</button>${upload('Not now, upload a photo')}</div>
      <div class="muted" style="margin-top:12px">Your ${PLATFORM === 'darwin' ? 'Mac' : DESK ? 'computer' : 'browser'} will ask you to confirm. You can change this any time${PLATFORM === 'darwin' ? ' in System Settings' : PLATFORM === 'win32' ? ' in Windows Settings' : ''}.</div></div>
      <div class="muted" style="text-align:center">Tip: you can also paste a screenshot of an online bill with ${MODK}V.</div>`;
  } else if (SC.step === 'camera') {
    h = `<div class="camwrap"><video id="sc-video" autoplay playsinline muted class="${S.settings.camMirror ? 'mirror' : ''}"></video><div class="frame"></div></div>
      <div class="row" style="justify-content:center;gap:18px;margin:8px 0 16px">
        ${SC.devices.length > 1 ? `<button class="gbtn sm" data-a="sccam">${ms('cameraswitch', 18)} Switch camera</button>` : '<span style="width:120px"></span>'}
        <button class="gbtn sm" data-a="scmirror" aria-pressed="${!!S.settings.camMirror}" title="Mirror the camera (M)">${ms('flip', 18)} Mirror</button>
        <button class="shutter" data-a="scsnap" aria-label="Take photo" title="Take photo (Space)">${ms('photo_camera', 30)}</button>
        ${upload('Upload')}</div>
      ${grp}<div class="muted" style="text-align:center">Lay the bill flat in good light. Hold steady, then press the button or Space. Text looks backwards? Press Mirror (M).</div>`;
  } else if (SC.step === 'denied' || SC.step === 'nocam' || SC.step === 'camerr') {
    const t = SC.step === 'denied' ? ['Camera access is off', 'Owestar can only scan with the camera once you allow it. Here is how to turn it on:', OS_HELP()]
      : SC.step === 'nocam' ? ['No camera found', 'Owestar could not find a camera on this device.', ['Plug in a webcam, or open the laptop lid', 'Close other apps that are using the camera', 'Or upload a photo of the bill instead']]
        : ['The camera did not start', 'Something else may be using it.', ['Close video-call apps, then try again', ...OS_HELP().slice(0, 2)]];
    h = `<div class="card permcard"><div class="permicon" style="background:linear-gradient(135deg,#ff9f0a,#ff375f)">${ms(SC.step === 'denied' ? 'videocam_off' : 'no_photography', 44)}</div><h2 style="margin:0 0 6px;font-size:22px">${t[0]}</h2><div class="muted" style="font-size:15px">${t[1]}</div>
      <ol style="text-align:left;max-width:420px;margin:14px auto;padding-left:22px">${t[2].map(x => `<li style="margin-bottom:6px">${esc(x)}</li>`).join('')}</ol>
      ${SC.err ? `<div class="muted" style="font-size:12px">Details: ${esc(SC.err)}</div>` : ''}
      <div class="row" style="justify-content:center;gap:10px;margin-top:14px;flex-wrap:wrap">${DESK && DESK.openCameraSettings && PLATFORM !== 'linux' && SC.step === 'denied' ? `<button class="gbtn sm" data-a="scsettings">${ms('settings', 18)} Open camera settings</button>` : ''}<button class="gbtn pro sm" data-a="scallow">${ms('refresh', 18)} Try again</button>${upload()}</div></div>`;
  } else if (SC.step === 'reading') {
    h = `<div class="camwrap" style="aspect-ratio:auto;max-height:46vh"><img src="${SC.image}" alt="Your bill"></div>
      <div class="card"><div class="row" style="margin-bottom:10px"><b class="grow shimmer" id="sc-status">${esc(SC.status || 'Reading your bill…')}</b><span class="muted" id="sc-pct">${Math.round(SC.progress * 100)}%</span></div><div class="prog"><i id="sc-bar" style="width:${Math.round(SC.progress * 100)}%"></i></div></div>`;
  } else if (SC.step === 'review') {
    const r = SC.result, cur = g.cur, ids = g.members.map(m => m.id);
    const itemsSum = r.items.reduce((a, it) => a + (it.price || 0), 0);
    const calc = itemsSum + r.tax + r.tip + r.fees - r.discount;
    const total = r.total || calc;
    const unassigned = r.items.filter(it => it.price > 0 && !it.who.length);
    const shares = unassigned.length ? null : splitItemized(r.items, { tax: r.tax, tip: r.tip, fees: r.fees, discount: r.discount }, total);
    const mism = r.total && Math.abs(calc - r.total) > 2 ? `Items and charges add up to ${formatMoney(calc, cur)} but the bill says ${formatMoney(r.total, cur)}. Check the amounts below; the difference is shared out in proportion.` : '';
    h = `${grp}
      <div class="card row">${SC.image ? `<img src="${SC.image}" alt="Your bill" style="width:64px;height:84px;object-fit:cover;border-radius:10px;cursor:zoom-in" data-a="scview">` : ''}<div class="grow">
        <input class="field" id="sc-merchant" value="${esc(r.merchant)}" placeholder="Where is it from?" aria-label="Merchant" style="margin:0 0 6px;font-weight:700">
        <div class="muted">${r.engine === 'claude' ? 'Read by Claude AI' : 'Read on this device'} · ${r.items.length} item${r.items.length === 1 ? '' : 's'}${r.kind === 'tax' ? ' · tax or fee bill' : ''}</div></div><button class="gbtn sm" data-a="scretake">${ms('photo_camera', 18)} Rescan</button></div>
      ${mism ? `<div class="warnbox">${ms('warning', 20)}<span>${esc(mism)}</span></div>` : ''}
      <div class="sec">Who had what? <span class="faint" style="margin-left:auto;font-weight:500">tell Owestar in plain words</span></div>
      <div class="card"><div class="row" style="gap:8px;align-items:flex-start"><textarea class="field" id="sc-assign" style="margin:0;min-height:54px" placeholder="e.g. ${esc(g.members[1] ? g.members[1].name : 'Sam')} had the burger, ${esc(g.members[2] ? g.members[2].name + ' and I' : 'we')} shared the wine, everyone split the fries">${esc(SC.assign)}</textarea><button class="gbtn pro sm" data-a="scauto" style="flex:none">${ms('wand_stars', 18)} Split it</button></div>
      ${SC.note ? `<div class="muted" style="margin-top:8px">${esc(SC.note)}</div>` : ''}</div>
      ${claimCard(g)}
      <div class="sec">Items <button class="lnk" data-a="scall">Everyone shares all</button></div>
      <div class="card flush">${r.items.map((it, i) => `<div class="item"><input class="field iname" data-it="${i}" data-f="name" value="${esc(it.name)}" aria-label="Item name"><input class="field iprice" data-it="${i}" data-f="price" inputmode="decimal" value="${it.price ? (it.price / 100).toFixed(2) : ''}" aria-label="Item price"><button class="icon del" data-a="scdel" data-i="${i}" aria-label="Remove item">${ms('close', 18)}</button>
        <div class="mchips">${g.members.map(m => `<button class="mchip" data-a="scwho" data-i="${i}" data-m="${m.id}" aria-pressed="${it.who.includes(m.id)}">${av(m.name, 1)}${esc(m.name)}</button>`).join('')}<button class="mchip" data-a="scevery" data-i="${i}">All</button></div></div>`).join('')}
        <div style="padding:4px 18px 14px"><button class="gbtn sm" data-a="scadd">${ms('add', 18)} Add item</button></div></div>
      <div class="sec">Tax, tip and fees</div>
      <div class="card">${[['tax', 'Tax / VAT / GST'], ['tip', 'Tip'], ['fees', 'Service & other fees'], ['discount', 'Discounts'], ['total', 'Bill total']].map(([k, l]) => `<div class="row" style="padding:3px 0"><span class="grow">${l}</span><input class="field mini" data-ex="${k}" inputmode="decimal" value="${r[k] ? (r[k] / 100).toFixed(2) : ''}" placeholder="${k === 'total' ? (calc / 100).toFixed(2) : '0.00'}" aria-label="${l}"></div>`).join('')}
        <div class="muted" style="margin-top:6px">Tax, tip and fees are shared in proportion to what each person had. Discounts lower everyone's share the same way.</div></div>
      <div class="sec">Each person pays</div>
      <div class="card">${shares ? ids.filter(id => shares[id]).map(id => `<div class="row" style="padding:4px 0">${av(name(g, id), 1)}<span class="grow">${esc(name(g, id))}</span><b>${esc(formatMoney(shares[id], cur))}</b></div>`).join('') + `<div class="sumrow" style="border-top:1px solid #8883;margin-top:6px;padding-top:8px"><b>Total</b><b>${esc(formatMoney(total, cur))}</b></div>`
        : `<div class="muted">${unassigned.length} item${unassigned.length === 1 ? '' : 's'} still need${unassigned.length === 1 ? 's' : ''} someone. Tap names under each item, or type who had what above.</div>`}</div>
      <div style="height:20px"></div>`;
    const ok = shares && total > 0;
    return top + body(h) + `<button class="gbtn pro fab" data-a="scsave" ${ok ? '' : 'disabled'}>${ms('check', 20)} Review and save</button>`;
  }
  return top + body(h);
}

function scanAfterRender() {
  if (!SC) return;
  const v = document.getElementById('sc-video');
  if (v && SC.stream) { v.srcObject = SC.stream; v.play().catch(() => {}); }
}

function scanClick(a, t) {
  if (a === 'scan') { startScan(); return true; }
  if (!SC || !a.startsWith('sc')) return false;
  const g = S.groups.find(x => x.id === SC.g), r = SC.result;
  if (a === 'scclaim') { startClaim(); return true; }
  if (a === 'scclaimcopy') { copy(SC.claim.link, 'Link copied. Send it to the group.'); return true; }
  if (a === 'scclaimchat') { const c = chatFor(SC.g); if (c) { sendChat(c, { k: 'text', text: `Tap what you had on ${SC.result.merchant || 'the bill'} so we can split it: ${SC.claim.link}` }); say('Sent to the group chat'); } return true; }
  if (a === 'scallow') openCamera();
  else if (a === 'scsettings') DESK.openCameraSettings();
  else if (a === 'scgroup') { sheet = { title: 'Split with which group?', opts: S.groups.map(x => ({ html: `${badge(x, 26)}<span>${esc(x.name)}</span>`, fn: () => { SC.g = x.id; if (SC.result) SC.result.items.forEach(it => { it.who = it.who.filter(id => x.members.some(m => m.id === id)); }); } })) }; render(); }
  else if (a === 'sccam') { const i = SC.devices.findIndex(d => d.deviceId === SC.deviceId); SC.deviceId = SC.devices[(i + 1) % SC.devices.length].deviceId; S.settings.camId = SC.deviceId; save(); openCamera(); }
  else if (a === 'scsnap') snap();
  else if (a === 'scmirror') { S.settings.camMirror = !S.settings.camMirror; save(); const v = document.getElementById('sc-video'); if (v) v.classList.toggle('mirror', S.settings.camMirror); t.setAttribute('aria-pressed', String(S.settings.camMirror)); say(S.settings.camMirror ? 'Camera mirrored' : 'Camera not mirrored'); }
  else if (a === 'scretake') { SC.result = null; SC.image = null; SC.step = 'start'; cameraPermission().then(p => { if (p === 'granted') openCamera(); else render(); }); }
  else if (a === 'scview') { modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel card" style="max-width:640px"><div class="row"><b class="grow">Your bill</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div><img src="${SC.image}" alt="Your bill" style="max-width:100%;max-height:70vh;border-radius:12px;display:block;margin:auto"></div></div>` }; render(); }
  else if (a === 'scwho') { const it = r.items[+t.dataset.i], m = t.dataset.m; it.who = it.who.includes(m) ? it.who.filter(x => x !== m) : [...it.who, m]; render(); }
  else if (a === 'scevery') { r.items[+t.dataset.i].who = g.members.map(m => m.id); render(); }
  else if (a === 'scall') { r.items.forEach(it => { it.who = g.members.map(m => m.id); }); SC.note = 'Everyone shares every item.'; render(); }
  else if (a === 'scdel') { r.items.splice(+t.dataset.i, 1); render(); }
  else if (a === 'scadd') { r.items.push({ name: 'Item', price: 0, who: [] }); render(); }
  else if (a === 'scauto') autoAssign();
  else if (a === 'scsave') saveScan();
  else return false;
  return true;
}
function scanInput(t) {
  if (!SC) return false;
  const r = SC.result;
  if (t.id === 'sc-assign') { SC.assign = t.value; return true; }
  if (t.id === 'sc-merchant') { r.merchant = t.value; return true; }
  if (t.dataset.it != null) { const it = r.items[+t.dataset.it]; if (t.dataset.f === 'name') { it.name = t.value; return true; } it.price = parseMoney(t.value) || 0; render(); return true; }
  if (t.dataset.ex) { r[t.dataset.ex] = parseMoney(t.value) || 0; render(); return true; }
  return false;
}
async function scanChange(t) {
  if (t.id !== 'sc-file' || !t.files[0]) return;
  try { readBill(await shrinkImage(t.files[0], 2000)); } catch (e) { say(e.message); }
}
document.addEventListener('paste', async ev => {
  if (route.v !== 'scan' || !SC) return;
  const f = [...(ev.clipboardData ? ev.clipboardData.items : [])].find(i => i.type.startsWith('image/'));
  if (f) { ev.preventDefault(); readBill(await shrinkImage(f.getAsFile(), 2000)); }
});
document.addEventListener('keydown', ev => { if (route.v === 'scan' && SC && SC.step === 'camera' && !ev.target.matches('input,textarea')) { if (ev.key === ' ') { ev.preventDefault(); snap(); } else if (ev.key.toLowerCase() === 'm' && !ev.metaKey && !ev.ctrlKey) app.querySelector('[data-a=scmirror]')?.click(); } });

function snap() {
  const v = document.getElementById('sc-video'); if (!v || !v.videoWidth) return say('The camera is still starting. Try again in a second.');
  const c = document.createElement('canvas'), s = Math.min(1, 2000 / Math.max(v.videoWidth, v.videoHeight));
  c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
  const cx = c.getContext('2d');
  // What you see is what gets read: a mirrored preview gives a mirrored photo.
  if (S.settings.camMirror) { cx.translate(c.width, 0); cx.scale(-1, 1); }
  cx.drawImage(v, 0, 0, c.width, c.height);
  stopCamera();
  readBill(c.toDataURL('image/jpeg', 0.9));
}

// ---------- reading ----------
let ocrWorker = null;
async function ocr(image, onProgress) {
  if (!window.Tesseract) throw new Error('bill reading runs in the Owestar desktop app');
  if (!ocrWorker) {
    ocrWorker = await Tesseract.createWorker('eng', 1, {
      workerPath: new URL('vendor/worker.min.js', location.href).href,
      corePath: new URL('vendor/core', location.href).href,
      langPath: new URL('vendor/lang', location.href).href,
      gzip: true, workerBlobURL: false,
      logger: m => onProgress(m),
    });
    await ocrWorker.setParameters({ preserve_interword_spaces: '1' });
  }
  const res = await ocrWorker.recognize(await prepImage(image));
  return res.data.text;
}
// Greyscale + contrast boost helps receipts photographed by webcams.
function prepImage(src) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const s = Math.max(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) { let l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; l = Math.max(0, Math.min(255, (l - 128) * 1.5 + 140)); p[i] = p[i + 1] = p[i + 2] = l; }
      x.putImageData(d, 0, 0); res(c.toDataURL('image/png'));
    };
    img.onerror = () => res(src);
    img.src = src;
  });
}
function setProgress(p, status) {
  if (!SC) return;
  SC.progress = p; if (status) SC.status = status;
  const b = document.getElementById('sc-bar'), pc = document.getElementById('sc-pct'), st = document.getElementById('sc-status');
  if (b) b.style.width = Math.round(p * 100) + '%'; if (pc) pc.textContent = Math.round(p * 100) + '%'; if (st && status) st.textContent = status;
}
async function readBill(image) {
  stopCamera();
  SC.image = image; SC.step = 'reading'; SC.progress = 0; SC.status = 'Getting ready…'; render();
  const g = S.groups.find(x => x.id === SC.g);
  try {
    let result = null;
    if (S.settings.ai === 'claude' && DESK && S.settings.aiKey) {
      setProgress(0.2, 'Claude is reading your bill…');
      try { result = await claudeRead(image, g, ''); } catch (e) { say('Claude could not read it (' + e.message + '). Reading on this device instead.'); }
    }
    if (!result) {
      const text = await ocr(image, m => {
        if (m.status === 'recognizing text') setProgress(0.3 + m.progress * 0.7, 'Reading the text…');
        else if (/load|initializ/.test(m.status)) setProgress(Math.min(0.3, SC.progress + 0.03), 'Loading the text reader…');
      });
      result = parseReceipt(text); result.engine = 'device'; result.raw = text;
    }
    if (!SC) return;
    if (!result.items.length && result.total) result.items = [{ name: result.kind === 'tax' ? (result.merchant || 'Tax bill') : 'Bill total', price: result.total - result.tax - result.tip - result.fees + result.discount, who: [] }];
    if (!result.items.length) { SC.step = 'review'; SC.result = Object.assign(result, { items: [{ name: 'Item', price: 0, who: [] }] }); SC.note = 'Owestar could not find prices on that photo. Type them in, or rescan in brighter light.'; return render(); }
    SC.result = result;
    // Default: everyone shares anything Claude or the reader did not assign.
    const allIds = g.members.map(m => m.id);
    result.items.forEach(it => { if (!it.who || !it.who.length) it.who = allIds.slice(); });
    SC.note = 'Everyone shares every item for now. Tap names, or type who had what and press Split it.';
    SC.step = 'review'; render();
  } catch (e) { if (!SC) return; SC.step = 'start'; render(); say('Could not read that bill: ' + e.message); }
}

const MONEY_RE = /(-?)\s*[$€£₹¥]?\s*(\d{1,3}(?:[,\s]\d{3})*|\d+)[.,](\d{2})\s*(?:[A-Z]{1,2}|[*#])?\s*$/;
function parseReceipt(text) {
  const lines = text.split(/\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const r = { merchant: '', items: [], tax: 0, tip: 0, fees: 0, discount: 0, total: 0, subtotal: 0, kind: 'receipt' };
  const skip = /\b(change|cash|tender|tendered|visa|mastercard|amex|debit|credit|card|auth|approval|balance forward|payment|paid|ref|terminal|account|acct|points|saved|you saved|loyalty)\b/i;
  let seenTotal = false;
  for (const line of lines) {
    if (!r.merchant && /[a-z]{3}/i.test(line) && !MONEY_RE.test(line) && !/\d{3}[-.)\s]\d{3}|www\.|https?:|receipt|invoice|tel|phone|order/i.test(line)) r.merchant = line.replace(/[^\w &'.-]/g, '').trim().slice(0, 40);
    const m = line.match(MONEY_RE); if (!m) continue;
    const cents = Math.round(parseFloat(m[2].replace(/[,\s]/g, '') + '.' + m[3]) * 100) * (m[1] ? -1 : 1);
    const label = line.slice(0, m.index).replace(/[.:\-_]+$/, '').trim(), low = label.toLowerCase();
    if (/sub\s*-?\s*total/.test(low)) { r.subtotal = cents; continue; }
    if (/\b(tax|vat|gst|hst|pst|qst|sales tax|levy)\b/.test(low) && !/\b(before|excl|pre)\b/.test(low)) { if (/property|council|income|assessment/.test(low) && !seenTotal) { r.kind = 'tax'; r.items.push({ name: label, price: cents, who: [] }); } else r.tax += cents; continue; }
    if (/\b(tip|gratuity)\b/.test(low)) { r.tip += cents; continue; }
    if (/\b(service|svc|delivery|fee|surcharge|charge|bag|deposit|crv)\b/.test(low) && !/\btotal\b/.test(low)) { r.fees += cents; continue; }
    if (/\b(discount|coupon|promo|off|savings|voucher)\b/.test(low) || cents < 0) { r.discount += Math.abs(cents); continue; }
    if (/\b(total|amount due|balance due|grand total|to pay|amount payable|total due)\b/.test(low)) { if (!seenTotal || cents > r.total) r.total = cents; seenTotal = true; continue; }
    if (skip.test(low) || seenTotal) continue;
    if (!label || label.length < 2 || !/[a-z]/i.test(label)) continue;
    // "2 x Burger" / "2 Burger @ 7.50"
    const q = label.match(/^(\d{1,2})\s*(?:x|@|\*)?\s+(.+)$/i);
    const nm = (q ? q[2] : label).replace(/\s*@\s*[\d.,]+$/, '').replace(/^[^\w]+/, '').trim();
    r.items.push({ name: (q && +q[1] > 1 ? q[1] + '× ' : '') + nm.slice(0, 48), price: cents, who: [] });
  }
  if (/property tax|council tax|tax bill|tax statement|assessment|irs|hmrc|tax due/i.test(text)) r.kind = 'tax';
  if (!r.total && r.subtotal) r.total = r.subtotal + r.tax + r.tip + r.fees - r.discount;
  return r;
}

// Plain-language assignment: "Sam had the burger, Alex and I shared the wine, everyone split the fries"
function parseAssign(text, items, g) {
  const ids = g.members.map(m => m.id), myId = me(g);
  const words = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['the', 'and', 'had', 'got', 'for', 'with', 'shared', 'split', 'all', 'ate', 'drank', 'ordered'].includes(w));
  const clauses = text.split(/[,;.\n]+|\bthen\b/i).map(s => s.trim()).filter(Boolean);
  let hits = 0; const touched = new Set();
  for (const c of clauses) {
    const low = ' ' + c.toLowerCase() + ' ';
    let who = new Set();
    if (/\b(everyone|everybody|all of us|we all|the group|all)\b/.test(low)) ids.forEach(i => who.add(i));
    if (/\b(i|me|my|mine|myself)\b/.test(low)) who.add(myId);
    g.members.forEach(m => { if (m.id !== myId && new RegExp('\\b' + m.name.toLowerCase().replace(/[^a-z0-9]/g, '') + '\\b').test(low.replace(/[^a-z0-9 ]/g, ''))) who.add(m.id); });
    if (/\b(we|us|both)\b/.test(low)) { if (who.size === 0) ids.forEach(i => who.add(i)); else who.add(myId); }
    if (!who.size) continue;
    const cw = words(c);
    let matched = items.map((it, i) => [i, words(it.name).filter(w => cw.some(x => x === w || (x.length > 3 && (w.startsWith(x) || x.startsWith(w))))).length]).filter(([, n]) => n > 0);
    if (/\b(rest|everything else|the others|remaining)\b/.test(low)) matched = items.map((it, i) => [i, 1]).filter(([i]) => !touched.has(i));
    for (const [i] of matched) { items[i].who = [...who]; touched.add(i); hits++; }
  }
  return hits;
}
async function autoAssign() {
  const g = S.groups.find(x => x.id === SC.g), r = SC.result, text = SC.assign.trim();
  if (!text) { r.items.forEach(it => { it.who = g.members.map(m => m.id); }); SC.note = 'No instructions, so everyone shares everything.'; return render(); }
  if (S.settings.ai === 'claude' && DESK && S.settings.aiKey) {
    SC.note = 'Asking Claude…'; render();
    try {
      const out = await claudeAssign(r, g, text);
      out.forEach((who, i) => { if (r.items[i] && who.length) r.items[i].who = who; });
      SC.note = 'Claude split the bill. Check the names under each item.'; return render();
    } catch (e) { SC.note = 'Claude was not available (' + e.message + '), so Owestar used its own reading.'; }
  }
  const before = JSON.stringify(r.items.map(i => i.who));
  const n = parseAssign(text, r.items, g);
  SC.note = n ? `Matched ${n} item${n === 1 ? '' : 's'} from what you wrote.${JSON.stringify(r.items.map(i => i.who)) === before ? '' : ' Anything not mentioned stays shared.'}` : 'Could not match any items. Use the item names (e.g. "Sam had the burger"), or tap names under each item.';
  render();
}

// ---------- Claude AI (desktop app, user's own key) ----------
function membersBlock(g) { return g.members.map((m, i) => `${m.id} = ${m.name}${i === 0 ? ' (the user, "me"/"I")' : ''}`).join('\n'); }
function parseJSON(t) { const m = t.match(/\{[\s\S]*\}/); if (!m) throw new Error('no data in reply'); return JSON.parse(m[0]); }
async function claudeRead(image, g, how) {
  const prompt = `Read this bill, receipt, invoice or tax statement. Reply with JSON only:
{"merchant": string, "kind": "receipt"|"tax"|"utility"|"subscription"|"other", "items":[{"name": string, "price": number, "who": [member ids]}], "tax": number, "tip": number, "fees": number, "discount": number, "total": number}
Prices are in the bill's currency as decimals (12.50). "price" is the line total for that item (quantity included). Put sales tax/VAT/GST in "tax", gratuity in "tip", service/delivery/other charges in "fees", and discounts as a positive "discount". For a tax bill, list each tax line as an item. Leave "who" empty unless these instructions say who had it.
Group members:\n${membersBlock(g)}\nInstructions from the user: ${how || '(none)'}`;
  const reply = await DESK.claude({ key: S.settings.aiKey, model: S.settings.aiModel, image, prompt });
  const d = parseJSON(reply), c = v => Math.round((+v || 0) * 100), ids = g.members.map(m => m.id);
  return { engine: 'claude', merchant: String(d.merchant || '').slice(0, 40), kind: d.kind === 'tax' ? 'tax' : 'receipt', items: (d.items || []).map(it => ({ name: String(it.name || 'Item').slice(0, 48), price: c(it.price), who: (it.who || []).filter(x => ids.includes(x)) })).filter(it => it.price), tax: c(d.tax), tip: c(d.tip), fees: c(d.fees), discount: Math.abs(c(d.discount)), total: c(d.total), subtotal: 0 };
}
async function claudeAssign(r, g, how) {
  const prompt = `Bill items (index: name, price):\n${r.items.map((it, i) => `${i}: ${it.name}, ${(it.price / 100).toFixed(2)}`).join('\n')}
Group members:\n${membersBlock(g)}
The user says: "${how}"
Decide who shares each item. If the user does not mention an item, everyone shares it. Reply with JSON only: {"who": [[member ids for item 0], [member ids for item 1], ...]}`;
  const d = parseJSON(await DESK.claude({ key: S.settings.aiKey, model: S.settings.aiModel, prompt }));
  const ids = g.members.map(m => m.id);
  return (d.who || []).map(w => (w || []).filter(x => ids.includes(x)));
}

async function saveScan() {
  const g = S.groups.find(x => x.id === SC.g), r = SC.result;
  const itemsSum = r.items.reduce((a, it) => a + (it.price || 0), 0);
  const total = r.total || itemsSum + r.tax + r.tip + r.fees - r.discount;
  const shares = splitItemized(r.items, { tax: r.tax, tip: r.tip, fees: r.fees, discount: r.discount }, total);
  let receipt = null;
  if (SC.image) { receipt = 'r_' + uid(); await IDB.put(receipt, SC.image); }
  const desc = r.merchant || (r.kind === 'tax' ? 'Tax bill' : 'Scanned bill');
  const preset = { desc, amount: (total / 100).toFixed(2), type: 'exact', cat: r.kind === 'tax' ? guessCategory(desc + ' property tax') : guessCategory(desc + ' ' + r.items.map(i => i.name).join(' ')), picked: true, receipt,
    v: Object.fromEntries(g.members.map(m => [m.id, ((shares[m.id] || 0) / 100).toFixed(2)])),
    items: r.items.filter(it => it.price).map(it => ({ name: it.name, price: it.price, who: it.who })), extras: { tax: r.tax, tip: r.tip, fees: r.fees, discount: r.discount },
    notes: [r.tax && 'Tax ' + formatMoney(r.tax, g.cur), r.tip && 'Tip ' + formatMoney(r.tip, g.cur), r.fees && 'Fees ' + formatMoney(r.fees, g.cur), r.discount && 'Discount ' + formatMoney(r.discount, g.cur)].filter(Boolean).join(' · ') };
  if (preset.cat === 'general' && r.kind !== 'tax') preset.cat = 'food';
  scanLeave(); route.g = g.id;
  openAdd(g, null, preset);
  say('Check the split, then press Save.');
}
if (typeof module !== 'undefined') module.exports = { parseReceipt, parseAssign };
