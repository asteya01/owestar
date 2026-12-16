/* Look: the Appearance card in Settings. A style gallery with live miniatures, named theme swatches with Free/Pro/Max
   badges, light/dark tiles and Pip. It keeps the same actions as before (accent, mode, style, pipset), so Premium
   gating in pro.js still applies. */
function lookIcon(n, fb) { return (typeof ICONS !== 'undefined' && ICONS[n]) ? ms(n, 20) : ms(fb || 'palette', 20); }
function lookMini(k) {
  const bar = '<i class="lm-bar"></i>';
  return `<span class="lm lm-${k}" aria-hidden="true"><span class="lm-bg"></span><span class="lm-card"><i></i><i></i></span><span class="lm-pill"></span>${bar}</span>`;
}
function appearanceCard() {
  const st = S.settings, tier = i => (i >= 7 ? 'max' : i !== 6 ? 'pro' : 'free');
  const styles = [['quiet', 'Quiet', 'Calm and structured'], ['soft', 'Soft', 'Lilac and pastel'], ['auto', 'Match device', PLATFORM === 'darwin' ? 'Looks like macOS' : PLATFORM === 'linux' ? 'Looks like GNOME' : 'Your device\'s look'], ['glass', 'Liquid Glass', 'Frosted and luminous'], ['material', 'Material', 'Bold and tactile']];
  const modes = [['auto', 'Auto', 'brightness_auto', 'desktop_windows'], ['light', 'Light', 'light_mode', 'sunny'], ['dark', 'Dark', 'dark_mode', 'dark_mode']];
  return `<div class="sec">Appearance</div>
  <div class="card setgroup lookcard">
    <div class="lk-head"><div class="lk-t">Make it yours</div><div class="lk-d">Pick a look, a colour and a mode. Changes show instantly.</div></div>
    <div class="lk-sec"><div class="lk-lab">Look</div>
      <div class="lk-styles" role="group" aria-label="Style">${styles.map(([k, l, d]) => `<button class="lk-style${st.style === k ? ' on' : ''}" data-a="style" data-s="${k}" aria-pressed="${st.style === k}">${lookMini(k)}<b>${l}</b><small>${d}</small></button>`).join('')}</div></div>
    <div class="lk-sec"><div class="lk-lab">Colour <span class="lk-cur">${st.style === 'auto' && st.accent === 6 ? 'From your device' : ACCENTS[st.accent][0]}</span></div>
      <div class="lk-sw" role="group" aria-label="Theme">${ACCENTS.map((a, i) => { const t = tier(i); return `<button class="lk-sw1 ${t}${st.accent === i ? ' on' : ''}" data-a="accent" data-i="${i}" aria-pressed="${st.accent === i}" aria-label="${a[0]} theme" title="${a[0]}"><span class="lk-dot" style="background:linear-gradient(135deg,${a[2]},${a[1]} 60%,${a[3]})">${st.accent === i ? ms('check', 18) : ''}</span><span class="lk-nm">${a[0]}</span>${t === 'free' ? '' : `<span class="lk-tag ${t}">${t === 'max' ? 'Max' : 'Pro'}</span>`}</button>`; }).join('')}</div></div>
    <div class="lk-sec"><div class="lk-lab">Light or dark</div>
      <div class="lk-modes" role="group" aria-label="Appearance">${modes.map(([k, l, ic, fb]) => `<button class="lk-mode lk-m-${k}${st.mode === k ? ' on' : ''}" data-a="mode" data-m="${k}" aria-pressed="${st.mode === k}"><span class="lk-mp"></span>${lookIcon(ic, fb)}<b>${l}</b></button>`).join('')}</div></div>
    <div class="setrow lk-pip"><div class="si" style="--c:#8F5330">${ms('auto_awesome')}</div><div class="grow"><div class="st">Pip, your AI companion</div><div class="sd">Ask Pip about your bills, friends and groups. He also cheers on good moments.</div></div><button class="toggle" data-a="pipset" data-k="${typeof pipOn === 'function' && pipOn() ? 'off' : 'on'}" aria-pressed="${typeof pipOn === 'function' && pipOn()}" aria-label="Pip"><i></i></button></div>
  </div>`;
}
