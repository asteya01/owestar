/* Sharper receipt reading. The scanner always reads a bill on the device first (free, private, instant). When the numbers
   look wrong, "Read it sharper" sends ONE shrunk photo to the Owestar reader, a vision model that runs on a GPU, and fills the
   items, tax, tip and total again. The photo is read once and not kept. Free gets a couple a month, Pro 15, Max 60.
   You always check the amounts before anything is saved. */
(() => {
  const base = () => { try { return String(proServer() || '').replace(/^ws/, 'http').replace(/\/+$/, ''); } catch (e) { return ''; } };
  const gid = () => (typeof spVoiceId === 'function' ? spVoiceId() : (S.pro && S.pro.id) || '');
  const GS = window.GS = { busy: false };

  { const _s = scanScreen; scanScreen = function () {
    let h = _s.apply(this, arguments);
    if (typeof h !== 'string' || !SC || SC.step !== 'review' || !SC.image || !h.includes('data-a="scretake"')) return h;
    const r = SC.result || {}, odd = !r.items || !r.items.length || (r.total && r.items.reduce((a, it) => a + (it.price || 0), 0) + r.tax + r.tip + r.fees - r.discount - r.total > 2);
    if (r.engine === 'gpu') h = h.replace('Read on this device', 'Read on the sharper reader');
    const left = GS.left != null ? `<span class="faint">${GS.left} of ${GS.limit} left this month</span>` : '';
    const hint = odd ? 'The numbers look off. A sharper reader may get them right.' : 'Not quite right? Try a sharper reader.';
    const row = `<div class="card gsrow">${GS.busy ? `<span class="spin"></span><span class="muted grow">Waking the reader. The first one can take up to a minute.</span>` : `<span class="muted grow">${hint}${left ? '<br>' + left : ''}</span><button class="gbtn sm" data-gs="go">${ms('auto_awesome', 18)} Read it sharper</button>`}</div>`;
    return h.replace(/(data-a="scretake">[^]*?<\/button><\/div>)/, c => c + row); }; }

  async function read() {
    if (!SC || !SC.image || GS.busy) return;
    const g = S.groups.find(x => x.id === SC.g), b = base();
    if (!b) return say('Sharper reading needs the Owestar server, which isn’t connected on this copy yet.');
    if (!S.settings.gpuOk) {
      return wowOpen(() => wowModal('Read it sharper', `${wowHead('auto_awesome', 'Read it sharper?')}
        <div class="mbd"><p class="muted" style="margin:0 0 10px">This sends the photo of your bill once to the Owestar reader, a vision model on a powerful server. It reads the items and prices and does not keep the photo.</p>
        <p class="faint" style="margin:0 0 14px">Reading on your device stays free and private. You can still check every amount before saving.</p></div>
        <div class="mft"><button class="gbtn" data-a="closemodal">Not now</button><span class="grow"></span><button class="gbtn pro" data-gs="yes">Send this bill</button></div>`, 420));
    }
    GS.busy = true; render();
    try {
      const small = await shrinkImage(SC.image, 1600), blob = await (await fetch(small)).blob();
      const rs = await fetch(`${b}/ai/receipt?id=${gid()}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: blob }), j = await rs.json().catch(() => ({}));
      if (!SC) return;
      if (rs.status === 429 && j.error === 'quota') { GS.left = 0; GS.limit = j.limit; if (typeof isPro === 'function' && !isPro() && needPro('sharpscan') === false) return; say(`You’ve used all ${j.limit} sharper reads this month. The device reader still works.`); }
      else if (rs.status === 429) say(j.error === 'ip' ? 'Too many sharper reads from this network today. Try again tomorrow.' : 'The sharper reader is very busy. Try again later.');
      else if (rs.status === 501) say('Sharper reading isn’t switched on for this copy of Owestar yet.');
      else if (rs.status === 422) say('The sharper reader couldn’t find prices either. Try a flatter, brighter photo.');
      else if (!rs.ok || !j.receipt) say('Couldn’t reach the sharper reader. What you have is still good.');
      else {
        GS.left = j.left; GS.limit = j.limit;
        const ids = g.members.map(m => m.id), r = j.receipt;
        SC.result = Object.assign(r, { items: r.items.map(it => ({ name: it.name, price: it.price, who: ids.slice() })), raw: '' });
        if (!SC.result.items.length) SC.result.items = [{ name: 'Bill total', price: Math.max(0, r.total - r.tax - r.tip - r.fees + r.discount), who: ids.slice() }];
        SC.note = 'Read again on the sharper reader. Check the amounts, then split.';
        if (window.phTrack) phTrack('receipt_scanned', { engine: 'gpu', ok: true });
        say(`Read again · ${j.left} of ${j.limit} left this month`);
      }
    } catch (e) { say('Couldn’t reach the sharper reader. What you have is still good.'); }
    GS.busy = false; if (SC) render();
  }
  window.addEventListener('click', ev => {
    const t = ev.target.closest && ev.target.closest('[data-gs]'); if (!t) return;
    ev.preventDefault(); ev.stopPropagation();
    if (t.dataset.gs === 'yes') { S.settings.gpuOk = true; save(); modal = null; render(); return read(); }
    if (t.dataset.gs === 'go') return read();
  }, true);
  { const _ss = saveScan; saveScan = function () { try { if (window.PH) PH.via = 'scan'; if (window.phTrack && SC && SC.result && SC.result.engine !== 'gpu') phTrack('receipt_scanned', { engine: SC.result.engine || 'device', ok: true }); } catch (e) { } return _ss.apply(this, arguments); }; }

  PRO_WHY.sharpscan = ['Sharper receipt reading', 'Pro reads 15 receipts a month on a powerful reader, Max reads 60. The free reader on your device always works.', 'auto_awesome', 'pro'];
  FEATS.pro.push(['auto_awesome', 'Sharper receipt reading', '15 a month on a powerful reader']);
  FEATS.max.push(['auto_awesome', 'More sharper reads', '60 a month']);
  const css = document.createElement('style'); css.textContent = '.gsrow{display:flex;align-items:center;gap:12px;padding:10px 14px;margin-top:10px}.gsrow .grow{font-size:13px;line-height:1.35}';
  document.head.appendChild(css);
})();
