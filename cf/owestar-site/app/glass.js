// Glass and colour, v2. Loaded after storeprep.js, so it wins over the older Liquid Glass block in quiet.css.
//  1. Accent colours now paint the whole app (background wash, surfaces, hero cards), not just the small bits.
//  2. Liquid Glass follows Apple's recipe: neutral (never blue), glass on the controls layer (tab bar, buttons, chips, sheets, toasts)
//     over a calm content layer, a lit specular rim, adaptive fill (lighter over light, darker over dark), lensing at the edges
//     (SVG displacement, Chromium only) and a swell when pressed.
(() => {
  const css = `
/* ---------- accent paints the app ---------- */
#app.screen.quiet:not([class*="vibe-"]){
  --bg:light-dark(color-mix(in srgb,var(--p) 8%,#FBFAF8),color-mix(in srgb,var(--p) 15%,#0D0D10));
  --side:light-dark(color-mix(in srgb,var(--p) 11%,#F4F3F0),color-mix(in srgb,var(--p) 18%,#111114));
  --s1:light-dark(color-mix(in srgb,var(--p) 2.5%,#fff),color-mix(in srgb,var(--p) 7%,#15151A));
  --s2:light-dark(color-mix(in srgb,var(--p) 11%,#F3F2EF),color-mix(in srgb,var(--p) 14%,#1C1C21));
  --s3:light-dark(color-mix(in srgb,var(--p) 17%,#EAE9E5),color-mix(in srgb,var(--p) 20%,#25252B));
  --line:light-dark(color-mix(in srgb,var(--p) 16%,#ECEAE6),color-mix(in srgb,var(--p) 22%,#222228));
  --line2:light-dark(color-mix(in srgb,var(--p) 24%,#DDDBD6),color-mix(in srgb,var(--p) 28%,#2E2E34));
  --p-soft:color-mix(in srgb,var(--p) 14%,var(--s1));
  background:radial-gradient(120% 46% at 0% -6%,color-mix(in srgb,var(--p) 26%,transparent),transparent 70%),radial-gradient(90% 40% at 104% 2%,color-mix(in srgb,var(--g1,var(--p)) 20%,transparent),transparent 72%),var(--bg);
}
#app.screen.quiet .demobtn,#app.screen.quiet .demobtn.demohero{background:linear-gradient(120deg,color-mix(in srgb,var(--p) 72%,#000),var(--p) 48%,var(--g1,var(--p)));box-shadow:0 18px 40px -18px var(--p)}
#app.screen.quiet .demobtn:hover{box-shadow:0 14px 30px -14px var(--p)}
#app.screen.quiet .gbtn.pro{background:linear-gradient(135deg,var(--p),color-mix(in srgb,var(--p) 78%,var(--g1,var(--p))))}
#app.screen.quiet .bar{background:color-mix(in srgb,var(--bg) 82%,transparent)}

/* ---------- Liquid Glass, neutral ---------- */
#app.screen.quiet.lg{
  --lg-fill:light-dark(rgba(255,255,255,.42),rgba(48,48,56,.38));
  --lg-fill2:light-dark(rgba(255,255,255,.7),rgba(40,40,48,.66));
  --lg-hi:inset 0 0 0 1px light-dark(rgba(255,255,255,.38),rgba(255,255,255,.09)),inset 2px 2.5px 1px -2px light-dark(rgba(255,255,255,1),rgba(255,255,255,.42)),inset -1.5px -2px 1px -2px light-dark(rgba(255,255,255,.75),rgba(255,255,255,.2)),inset 0 0 14px light-dark(rgba(255,255,255,.28),rgba(255,255,255,.04));
  --lg-sh:var(--lg-hi),0 12px 32px -10px light-dark(rgba(20,20,40,.28),rgba(0,0,0,.6)),0 2px 6px light-dark(rgba(20,20,40,.08),rgba(0,0,0,.3));
  --lg-blur:blur(12px) saturate(1.85) brightness(light-dark(1.06,.92));
  background:radial-gradient(70% 34% at 4% -4%,color-mix(in srgb,var(--p) 30%,transparent),transparent 72%),radial-gradient(60% 30% at 100% 2%,color-mix(in srgb,var(--g1,var(--p)) 22%,transparent),transparent 74%),radial-gradient(90% 40% at 50% 112%,color-mix(in srgb,var(--p) 18%,transparent),transparent 74%),var(--bg);
}
/* content layer: calm, solid, clearly separated from the glass above it */
#app.screen.quiet.lg :is(.card,.stat,.qa,.gcard,.setgroup,.lookcard){background:var(--s1);border:1px solid var(--line);box-shadow:0 1px 2px rgba(0,0,0,.04),0 10px 26px -14px light-dark(rgba(20,20,40,.2),rgba(0,0,0,.6))}
#app.screen.quiet.lg .qacts .qa{background:linear-gradient(180deg,color-mix(in srgb,var(--p) 7%,var(--s1)),var(--s1))}
/* controls layer: glass */
#app.screen.quiet.lg :is(.toast,.wsel,.chip:not([aria-pressed=true]),.gbtn:not(.pro):not(.ghost):not(.lnk):not(.sm.pro)){background:var(--lg-fill);border:0;box-shadow:var(--lg-sh);-webkit-backdrop-filter:var(--lg-blur);backdrop-filter:var(--lg-blur)}
#app.screen.quiet.lg .gbtn.pro,#app.screen.quiet.lg .fab,#app.screen.quiet.lg .sadd{background:linear-gradient(180deg,color-mix(in srgb,var(--p) 86%,#fff),var(--p) 60%,color-mix(in srgb,var(--p) 88%,#000));color:#fff;box-shadow:inset 0 1.5px 1px -.5px rgba(255,255,255,.7),inset 0 -2px 3px -1px rgba(0,0,0,.25),0 10px 24px -10px var(--p)}
#app.screen.quiet.lg .chip[aria-pressed=true]{background:linear-gradient(180deg,color-mix(in srgb,var(--p) 86%,#fff),var(--p));color:#fff;border:0;box-shadow:inset 0 1px 1px -.5px rgba(255,255,255,.6),0 6px 14px -8px var(--p)}
#app.screen.quiet.lg:not(.wide) .tabs{left:16px;right:16px;bottom:calc(14px + var(--sab,0px));padding:6px;border:0;border-radius:36px;background:var(--lg-fill);-webkit-backdrop-filter:var(--lg-blur);backdrop-filter:var(--lg-blur);box-shadow:var(--lg-sh);isolation:isolate;overflow:visible}
#app.screen.quiet.lg:not(.wide) .tabs::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1;background:radial-gradient(130px 90px at var(--lx,50%) var(--ly,-30%),light-dark(rgba(255,255,255,.75),rgba(255,255,255,.2)),transparent 70%);opacity:var(--lo,.55);transition:opacity .3s}
#app.screen.quiet.lg:not(.wide) .tabs button{border-radius:30px;color:var(--t2);transition:transform .45s var(--spring),background .3s,color .2s}
#app.screen.quiet.lg:not(.wide) .tabs button:active{transform:scale(1.14)}
#app.screen.quiet.lg:not(.wide) .tabs button[aria-pressed=true]{color:var(--p-ink);background:light-dark(rgba(120,120,128,.16),rgba(255,255,255,.14));box-shadow:inset 0 1px 1px -.5px light-dark(#fff,rgba(255,255,255,.3)),inset 0 -1px 2px -1px rgba(0,0,0,.14),0 4px 14px -8px rgba(0,0,0,.4)}
#app.screen.quiet.lg:not(.wide) .tabs button[aria-pressed=true] .ms{color:var(--p)}
#app.screen.quiet.lg:not(.wide) .fab,#app.screen.quiet.lg:not(.wide) .sadd{margin-bottom:calc(88px + var(--sab,0px))}
#app.screen.quiet.lg :is(.gbtn,.chip,.fab,.sadd):active{transform:scale(1.05);transition:transform .35s var(--spring)}
/* sheets, dialogs: thick glass that materialises (blur and scale in, as Apple describes) */
#app.screen.quiet.lg .sheet,#app.screen.quiet.lg .modal{background:light-dark(rgba(20,20,30,.16),rgba(0,0,0,.45));-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#app.screen.quiet.lg :is(.mpanel,.sheet .panel){border:0;background:var(--lg-fill2);-webkit-backdrop-filter:blur(30px) saturate(1.9);backdrop-filter:blur(30px) saturate(1.9);box-shadow:var(--lg-hi),0 40px 80px -28px rgba(0,0,0,.45);animation:lgmat .5s var(--spring) both}
@keyframes lgmat{from{opacity:0;transform:scale(.94) translateY(10px);filter:blur(8px)}to{opacity:1;transform:none;filter:none}}
#app.screen.quiet.lg .toast{background:light-dark(rgba(28,28,34,.6),rgba(250,250,252,.62));color:light-dark(#fff,#111);border-radius:26px;animation:lgmat .5s var(--spring) both}
#app.screen.quiet.lg .bar.lifted,#app.screen.quiet.lg.scrolled .bar{background:color-mix(in srgb,var(--bg) 55%,transparent);-webkit-backdrop-filter:blur(18px) saturate(1.8);backdrop-filter:blur(18px) saturate(1.8)}
#app.screen.quiet.lg .qhero{filter:none}
@media (prefers-reduced-transparency:reduce){#app.screen.quiet.lg{--lg-fill:var(--s1);--lg-fill2:var(--s1);--lg-blur:none}}
/* Android keeps its flat bar (see quiet.css) */
html.plat-android #app.screen.quiet.lg:not(.wide) .tabs{left:0;right:0;bottom:0;border-radius:0;padding:6px 4px calc(6px + var(--sab,0px));background:var(--s1);box-shadow:none;border-top:1px solid var(--line);-webkit-backdrop-filter:none;backdrop-filter:none}
html.plat-android #app.screen.quiet.lg:not(.wide) .tabs::before{display:none}
html.plat-android #app.screen.quiet.lg:not(.wide) .tabs button,html.plat-android #app.screen.quiet.lg:not(.wide) .tabs button[aria-pressed=true]{border-radius:0;box-shadow:none}
`;
  const st = document.createElement('style'); st.id = 'glass-css'; st.textContent = css; document.head.appendChild(st);

  // ---- lensing: real edge refraction on the biggest glass pieces (Chromium only; elsewhere it stays a clean blur) ----
  const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some(b => /Chromium|Chrome/.test(b.brand))) && !/Firefox/.test(navigator.userAgent);
  let defs = null; const made = new Set();
  const mapFor = (w, h, r, bez) => {                      // red/green channels hold the push direction, strongest at the rim
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = i + .5, py = j + .5, cx = Math.min(Math.max(px, r), w - r), cy = Math.min(Math.max(py, r), h - r);
      let dx = px - cx, dy = py - cy, len = Math.hypot(dx, dy), inside = r - len;            // distance from the rim, inside the rounded rect
      if (len < 1e-3) { const ex = Math.min(px, w - px), ey = Math.min(py, h - py); inside = Math.min(ex, ey); if (ex < ey) { dx = px < w / 2 ? -1 : 1; dy = 0; } else { dx = 0; dy = py < h / 2 ? -1 : 1; } len = 1; }
      const t = Math.max(0, 1 - inside / bez), m = t * t * (3 - 2 * t), o = (j * w + i) * 4;
      d[o] = 128 + 127 * m * (dx / len); d[o + 1] = 128 + 127 * m * (dy / len); d[o + 2] = 128; d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); return c.toDataURL();
  };
  const lens = (el, r, bez, scale) => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (w < 20 || h < 20) return;
    const id = `lgl-${w}-${h}-${r}`;
    if (!made.has(id)) {
      if (!defs) { defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.style.cssText = 'position:fixed;pointer-events:none'; document.body.appendChild(defs); }
      defs.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${mapFor(w, h, r, bez)}" x="0" y="0" width="${w}" height="${h}" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`);
      made.add(id); if (made.size > 40) { const f = defs.firstElementChild; made.delete(f.id); f.remove(); }
    }
    el.style.backdropFilter = el.style.webkitBackdropFilter = `blur(3px) url(#${id}) blur(9px) saturate(1.85)`; el.dataset.lens = id;
  };
  let raf = 0;
  const sweep = () => {
    raf = 0; const app = document.getElementById('app'); if (!app || !app.classList.contains('lg') || !chromium || app.classList.contains('wide') || document.documentElement.classList.contains('plat-android')) return;
    app.querySelectorAll('.tabs,.toast').forEach(el => { const w = el.offsetWidth, h = el.offsetHeight, key = w + 'x' + h; if (el.dataset.lk !== key) { el.dataset.lk = key; lens(el, Math.round(Math.min(h / 2, 36)), el.classList.contains('tabs') ? 20 : 12, el.classList.contains('tabs') ? 26 : 16); } });
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(sweep); };
  new MutationObserver(ask).observe(document.body, { childList: true, subtree: true }); addEventListener('resize', ask);
  // ---- a light that follows your finger or pointer across the tab bar ----
  document.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('.tabs'); if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--lx', (e.clientX - r.left) + 'px'); t.style.setProperty('--ly', (e.clientY - r.top) + 'px'); t.style.setProperty('--lo', '1'); }, { passive: true });
  document.addEventListener('pointerout', e => { const t = e.target.closest && e.target.closest('.tabs'); if (t && !t.contains(e.relatedTarget)) { t.style.removeProperty('--lo'); t.style.setProperty('--lx', '50%'); t.style.setProperty('--ly', '-30%'); } }, { passive: true });
})();

// ---------- Liquid Glass look (Settings > Look > Liquid Glass): real translucent glass, no blue wash ----------
document.head.insertAdjacentHTML('beforeend', `<style id="glass2-css">
/* wallpaper behind the glass: soft, multi-hue, tinted a little by the accent. Glass only looks like glass when there is something colourful behind it. */
#app.screen.glass{--t1:light-dark(#0c0c10,#ffffff);--t2:light-dark(#35353f,#dcdce3);--t3:light-dark(#585864,#aeaeba);
 --gl-fill:light-dark(#ffffff6b,#26262c73);--gl-fill2:light-dark(#ffffff3d,#1c1c2147);--gl-rim:light-dark(#ffffffe6,#ffffff40);
 --gl-ink:light-dark(color-mix(in srgb,var(--p) 82%,#000),color-mix(in srgb,var(--p) 50%,#fff));
 --gl-acc:linear-gradient(160deg,color-mix(in srgb,var(--p) 90%,#000),color-mix(in srgb,var(--p) 66%,#000));
 background:radial-gradient(62% 52% at 8% 4%,light-dark(color-mix(in srgb,var(--p) 34%,#fff),color-mix(in srgb,var(--p) 42%,#000)),transparent 68%),
  radial-gradient(52% 46% at 96% 14%,light-dark(#ffd2b8,#5b2a52),transparent 66%),
  radial-gradient(60% 50% at 66% 100%,light-dark(#bdeedd,#12493f),transparent 66%),
  radial-gradient(40% 40% at 30% 70%,light-dark(#e1d3ff,#2d2766),transparent 70%),light-dark(#eceef4,#0b0b10)}
#app.screen.glass .card,#app.screen.glass .stats,#app.screen.glass .panel,#app.screen.glass .mpanel,#app.screen.glass .side,#app.screen.glass .tabs,#app.screen.glass .hnext,#app.screen.glass .htip,#app.screen.glass .hstrip,#app.screen.glass .mstrip,#app.screen.glass .toast{
 background:linear-gradient(165deg,var(--gl-fill),var(--gl-fill2));backdrop-filter:blur(28px) saturate(1.9) brightness(1.04);-webkit-backdrop-filter:blur(28px) saturate(1.9) brightness(1.04);
 border:0;box-shadow:inset 0 1px 0 var(--gl-rim),inset 1px 0 0 light-dark(#ffffffa0,#ffffff1f),inset 0 -1px 0 light-dark(#ffffff55,#0000004d),inset 0 0 0 .5px light-dark(#0000001a,#ffffff1c),0 14px 34px -14px light-dark(#1b1b3a38,#000000b0)}
#app.screen.glass .card:hover{transform:none}
#app.screen.glass .sitem{color:var(--t2);font-weight:600}
#app.screen.glass .sitem[aria-current=page]{color:var(--t1);font-weight:700;background:light-dark(#ffffffe0,#ffffff30);box-shadow:inset 0 1px 0 #ffffffcc,inset 0 0 0 .5px light-dark(#0000001a,#ffffff30),0 6px 14px -6px #0004}
#app.screen.glass .sitem[aria-current=page] :is(svg,.ms,i){color:var(--gl-ink)}
#app.screen.glass .tabs button[aria-pressed=true]{background:light-dark(#ffffffe0,#ffffff30);color:var(--t1)}
#app.screen.glass .gbtn:not(.pro),#app.screen.glass .chip:not([aria-pressed=true]){background:linear-gradient(180deg,light-dark(#ffffffcc,#ffffff2b),light-dark(#ffffff80,#ffffff14));color:var(--t1);border:0;box-shadow:inset 0 1px 0 var(--gl-rim),inset 0 0 0 .5px light-dark(#00000022,#ffffff26),0 4px 12px -6px #0003}
#app.screen.glass .gbtn.pro,#app.screen.glass .fab,#app.screen.glass .sadd{background:var(--gl-acc);color:#fff;border:0;box-shadow:inset 0 1.5px 0 #ffffff80,inset 0 -2px 6px #0003,0 12px 26px -10px color-mix(in srgb,var(--p) 80%,#000)}
#app.screen.glass .hero,#app.screen.glass .demohero,#app.screen.glass .demobtn{background:var(--gl-acc);color:#fff;border:0;box-shadow:inset 0 1.5px 0 #ffffff80,inset 0 -30px 60px #ffffff10,0 24px 48px -20px color-mix(in srgb,var(--p) 85%,#000)}
#app.screen.glass .hero *,#app.screen.glass .demohero *{--t1:#fff;--t2:#ffffffe6;--t3:#ffffffc7}
#app.screen.glass .field{background:light-dark(#ffffffa6,#ffffff17);border:0;box-shadow:inset 0 0 0 .5px light-dark(#00000026,#ffffff2e),inset 0 1px 2px #0000000f;color:var(--t1)}
#app.screen.glass .seg{background:light-dark(#76768029,#ffffff17)}#app.screen.glass .seg button[aria-pressed=true]{background:light-dark(#fff,#6a6a72);color:var(--t1)}
#app.screen.glass :is(.link,a.lnk,.see){color:var(--gl-ink);font-weight:700}
#app.screen.glass .muted,#app.screen.glass .faint{color:var(--t3)}
@media (prefers-reduced-transparency:reduce){#app.screen.glass{--gl-fill:light-dark(#fffffff2,#1d1d22f2);--gl-fill2:light-dark(#fffffff2,#1d1d22f2)}}
/* every look: a little more contrast between text, lines and the accent-tinted surfaces */
#app.screen.quiet:not([class*="vibe-"]){--t3:light-dark(#66636f,#a3a0aa);--line:light-dark(color-mix(in srgb,var(--p) 14%,#d6d4de),color-mix(in srgb,var(--p) 18%,#34343e));--p-ink:light-dark(color-mix(in srgb,var(--p) 78%,#000),color-mix(in srgb,var(--p) 55%,#fff))}
</style>`);
