// Crystal, v1.8: one material system for the whole app (Settings > Appearance > Material).
// It replaces the look of Liquid Glass (Quiet + Liquid glass, and the Liquid Glass Look) everywhere, with one engine and five materials.
// Ideas borrowed as PRINCIPLES (not as anyone's look), from the design notes in VoltAgent/awesome-design-md, rendered in Owestar's ink and violet:
//   Apple     frosted bars (about 80% fill + blur), translucent round chip controls, pill primary buttons, tight negative tracking on big type, one soft shadow.
//   Raycast   hairlines at 8% and 16% white, a surface ladder instead of heavy shadows, brighter hairline on focus.
//   Linear    near-black with a blue tint, four-step surface ladder, hairline-strong on inputs.
//   Stripe    atmospheric gradient mesh as the depth medium, accent-tinted layered shadows, tabular figures for money.
//   Vercel    stacked three-layer shadows at 4 to 12% (never one heavy drop), weight ceiling 600 for display.
//   Arc       sticky bar with ~20px blur and a soft shadow once content scrolls under it.
//   Framer    accent only for focus, selection and links; a spotlight that follows the pointer on a card.
//   Spotify / Revolut   pill and circle geometry, true-black canvas, very large numerals.
// Performance: real backdrop blur only on the 4 things that float (tab bar, header once scrolled, toast, sheet). Cards are "faux glass"
// (translucent gradient + inset rim, no blur), the mesh moves with transform only, and a frame-time governor switches to Lite when the device struggles.
(() => {
  const MATS = [
    { id: 'crystal', n: 'Crystal', t: 'free', d: 'Frosted glass over a soft colour mesh', sw: ['#EDE8FF', '#FFE3D6', '#D8F2EA'] },
    { id: 'parchment', n: 'Parchment', t: 'free', d: 'Bright, quiet tiles with one soft shadow', sw: ['#F5F5F7', '#FFFFFF', '#E8E4F6'] },
    { id: 'aurora', n: 'Aurora', t: 'pro', d: 'Deep colour mesh, tinted glow', sw: ['#7B5CFF', '#FF6AA8', '#2FD3C0'] },
    { id: 'obsidian', n: 'Obsidian', t: 'pro', d: 'Near-black, hairlines, no shadows', sw: ['#08080D', '#1A1B24', '#5E6AD2'] },
    { id: 'pulse', n: 'Pulse', t: 'max', d: 'True black, pills, huge numbers', sw: ['#000000', '#1B1B1F', '#8A55FC'] },
  ];
  const matOf = id => MATS.find(m => m.id === id) || MATS[0];
  window.CG_MATS = MATS;

  const CG = '#app.screen:is(.quiet.lg,.glass)';
  const css = `
@property --cgl{syntax:"<number>";inherits:false;initial-value:0}
@property --mx{syntax:"<length-percentage>";inherits:false;initial-value:50%}
@property --my{syntax:"<length-percentage>";inherits:false;initial-value:0%}

/* ============ tokens (Crystal is the base; other materials only change tokens) ============ */
${CG}{
  --cg-r:20px;--cg-r2:14px;
  --cg-wall-a:light-dark(color-mix(in srgb,var(--p) 30%,transparent),color-mix(in srgb,var(--p) 40%,transparent));
  --cg-wall-b:light-dark(color-mix(in srgb,var(--g1,var(--p)) 24%,transparent),color-mix(in srgb,var(--g1,var(--p)) 34%,transparent));
  --cg-wall-c:light-dark(rgba(255,170,130,.30),rgba(255,120,150,.16));
  --cg-wall-d:light-dark(rgba(110,220,200,.28),rgba(40,190,170,.15));
  --cg-base:light-dark(color-mix(in srgb,var(--p) 5%,#F6F5FA),color-mix(in srgb,var(--p) 10%,#0B0B10));
  --cg-card:light-dark(rgba(255,255,255,.66),rgba(36,36,48,.56));
  --cg-card2:light-dark(rgba(255,255,255,.44),rgba(28,28,38,.50));
  --cg-ctl:light-dark(rgba(255,255,255,.55),rgba(60,60,74,.45));
  --cg-hair:light-dark(rgba(22,18,48,.07),rgba(255,255,255,.08));
  --cg-hair2:light-dark(rgba(22,18,48,.14),rgba(255,255,255,.17));
  --cg-top:light-dark(rgba(255,255,255,.95),rgba(255,255,255,.15));
  --cg-rim:inset 0 1px 0 var(--cg-top),inset 0 0 0 1px var(--cg-hair),inset 0 -1px 0 light-dark(rgba(22,18,48,.04),rgba(0,0,0,.45));
  --cg-lift:0 1px 2px light-dark(rgba(30,20,70,.05),rgba(0,0,0,.4)),0 6px 16px -6px light-dark(rgba(30,20,70,.08),rgba(0,0,0,.5)),0 16px 32px -16px light-dark(color-mix(in srgb,var(--p) 26%,transparent),color-mix(in srgb,var(--p) 34%,transparent));
  --cg-float:0 2px 4px light-dark(rgba(20,16,50,.08),rgba(0,0,0,.4)),0 14px 28px -10px light-dark(rgba(20,16,50,.22),rgba(0,0,0,.65)),0 32px 64px -24px light-dark(rgba(20,16,50,.28),rgba(0,0,0,.7));
  --cg-blur:blur(22px) saturate(1.8);
  --cg-spot:light-dark(rgba(255,255,255,.7),rgba(255,255,255,.11));
  --cg-btn:linear-gradient(180deg,color-mix(in srgb,var(--p) 80%,#fff) 0%,var(--p) 55%,color-mix(in srgb,var(--p) 86%,#000) 100%);
  --cg-btn-sh:inset 0 1px 0 rgba(255,255,255,.55),inset 0 -2px 4px rgba(0,0,0,.2),0 1px 2px rgba(0,0,0,.2),0 10px 22px -8px color-mix(in srgb,var(--p) 85%,transparent);
  --cg-track:-.022em;--line:var(--cg-hair);--line2:var(--cg-hair2);
}
/* ---------- the other materials: tokens only ---------- */
${CG}.mat-parchment{--cg-wall-a:transparent;--cg-wall-b:transparent;--cg-wall-c:transparent;--cg-wall-d:transparent;color-scheme:light;
  --cg-base:#F5F5F7;--cg-card:#FFFFFF;--cg-card2:#FFFFFF;--cg-ctl:rgba(210,210,215,.64);--cg-hair:rgba(0,0,0,.08);--cg-hair2:rgba(0,0,0,.16);--cg-top:rgba(255,255,255,0);
  --cg-rim:inset 0 0 0 1px var(--cg-hair);--cg-lift:none;--cg-float:rgba(0,0,0,.22) 3px 5px 30px 0;--cg-spot:rgba(94,67,200,.06);--cg-r:18px;--cg-blur:blur(20px) saturate(1.8)}
${CG}.mat-aurora{--cg-wall-a:light-dark(color-mix(in srgb,var(--p) 58%,transparent),color-mix(in srgb,var(--p) 66%,transparent));--cg-wall-b:light-dark(rgba(255,100,170,.5),rgba(255,70,150,.34));--cg-wall-c:light-dark(rgba(60,220,200,.46),rgba(30,200,180,.28));--cg-wall-d:light-dark(rgba(255,190,90,.4),rgba(255,160,60,.2));
  --cg-card:light-dark(rgba(255,255,255,.5),rgba(30,24,52,.5));--cg-card2:light-dark(rgba(255,255,255,.3),rgba(22,18,42,.42));--cg-ctl:light-dark(rgba(255,255,255,.42),rgba(80,70,120,.4));
  --cg-lift:0 1px 2px light-dark(rgba(30,20,70,.05),rgba(0,0,0,.4)),0 14px 30px -10px light-dark(color-mix(in srgb,var(--p) 40%,transparent),color-mix(in srgb,var(--p) 52%,transparent)),0 28px 56px -22px light-dark(rgba(255,90,170,.3),rgba(255,90,170,.22));--cg-blur:blur(26px) saturate(2.1)}
${CG}.mat-obsidian{color-scheme:dark;--cg-wall-a:rgba(94,106,210,.20);--cg-wall-b:rgba(94,106,210,.07);--cg-wall-c:transparent;--cg-wall-d:transparent;
  --cg-base:#08080D;--cg-card:#101118;--cg-card2:#0D0E14;--cg-ctl:rgba(255,255,255,.06);--cg-hair:rgba(255,255,255,.08);--cg-hair2:rgba(255,255,255,.16);--cg-top:rgba(255,255,255,.05);
  --cg-rim:inset 0 0 0 1px var(--cg-hair);--cg-lift:none;--cg-float:0 0 0 1px rgba(255,255,255,.1),0 30px 60px -20px rgba(0,0,0,.9);--cg-spot:rgba(255,255,255,.07);--cg-r:12px;--cg-r2:8px;--cg-blur:blur(16px) saturate(1.4)}
${CG}.mat-pulse{color-scheme:dark;--cg-wall-a:color-mix(in srgb,var(--p) 26%,transparent);--cg-wall-b:transparent;--cg-wall-c:transparent;--cg-wall-d:transparent;
  --cg-base:#000;--cg-card:#141417;--cg-card2:#0F0F12;--cg-ctl:rgba(255,255,255,.1);--cg-hair:rgba(255,255,255,.06);--cg-hair2:rgba(255,255,255,.14);--cg-top:rgba(255,255,255,.04);
  --cg-rim:inset 0 0 0 1px var(--cg-hair);--cg-lift:0 8px 24px rgba(0,0,0,.5);--cg-float:0 8px 24px rgba(0,0,0,.5),0 24px 60px rgba(0,0,0,.7);--cg-spot:rgba(255,255,255,.06);--cg-r:14px;--cg-track:-.035em}

/* ============ wallpaper: a mesh that drifts (transform only, so it costs the GPU nothing to repaint) ============ */
${CG}{background:var(--cg-base);isolation:isolate}
${CG}::before{content:"";position:fixed;inset:-22% -18%;z-index:-1;pointer-events:none;
  background:radial-gradient(46% 38% at 14% 12%,var(--cg-wall-a),transparent 70%),radial-gradient(40% 34% at 88% 8%,var(--cg-wall-b),transparent 70%),radial-gradient(44% 40% at 78% 92%,var(--cg-wall-c),transparent 70%),radial-gradient(38% 34% at 8% 84%,var(--cg-wall-d),transparent 70%);
  animation:cgdrift 46s ease-in-out infinite alternate;will-change:transform}
@keyframes cgdrift{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(2.5%,-2%,0) scale(1.06)}100%{transform:translate3d(-2%,2.5%,0) scale(1.02)}}
html.cg-lite ${CG}::before,${CG}.calm::before{animation:none;will-change:auto}
@media (prefers-reduced-motion:reduce){${CG}::before{animation:none}}

/* ============ surfaces: faux glass (no blur), rim, tinted lift, pointer spotlight ============ */
${CG} :is(.card,.stat,.qa,.gcard,.setgroup,.lookcard,.hnext,.htip,.hstrip,.mstrip,.bd-card,.lk-card){
  background:radial-gradient(260px circle at var(--mx) var(--my),color-mix(in srgb,var(--cg-spot) calc(var(--cgl) * 100%),transparent),transparent 62%),radial-gradient(260px circle at var(--mx) var(--my),color-mix(in srgb,var(--p) calc(var(--cgl) * 14%),transparent),transparent 62%),linear-gradient(180deg,var(--cg-card),var(--cg-card2));
  --cgs:var(--cg-spot);border:0;border-radius:var(--cg-r);box-shadow:var(--cg-rim),var(--cg-lift);transition:--cgl .35s ease,transform .4s var(--spring,cubic-bezier(.22,1.28,.36,1)),box-shadow .3s;
  -webkit-backdrop-filter:none;backdrop-filter:none}
${CG} :is(.card,.stat,.qa,.gcard,.hnext,.htip,.setgroup):hover{--cgl:.9}
${CG} .card.flush{overflow:hidden}
${CG} .qacts .qa{background:radial-gradient(220px circle at var(--mx) var(--my),color-mix(in srgb,var(--cg-spot) calc(var(--cgl) * 100%),transparent),transparent 62%),linear-gradient(180deg,color-mix(in srgb,var(--p) 9%,var(--cg-card)),var(--cg-card2))}
${CG} :is(.card.tap,.lrow.tap,.qa,.gcard):active{transform:scale(.982);transition-duration:.12s}
${CG} .lrow{border-radius:0}${CG} .card.flush .lrow:last-child{border-radius:0 0 var(--cg-r) var(--cg-r)}
${CG} .lrow.tap:hover{background:color-mix(in srgb,var(--p) 7%,transparent)}
${CG} .lrow+.lrow{box-shadow:inset 0 1px 0 var(--cg-hair)}
${CG} .hero{border-radius:calc(var(--cg-r) + 6px);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -40px 80px rgba(255,255,255,.06),0 2px 4px rgba(0,0,0,.12),0 26px 50px -22px color-mix(in srgb,var(--p) 80%,#000)}

/* ============ controls ============ */
${CG} :is(.gbtn:not(.pro):not(.ghost):not(.lnk),.chip:not([aria-pressed=true]),.wsel,.pick .opt){background:linear-gradient(180deg,var(--cg-ctl),color-mix(in srgb,var(--cg-ctl) 70%,transparent));border:0;border-radius:999px;box-shadow:var(--cg-rim),0 1px 2px light-dark(rgba(20,16,50,.08),rgba(0,0,0,.35));-webkit-backdrop-filter:none;backdrop-filter:none;color:var(--t1)}
${CG} .gbtn.sm{border-radius:999px}
${CG} :is(.gbtn.pro,.fab,.sadd){background:var(--cg-btn);border:0;color:#fff;border-radius:999px;box-shadow:var(--cg-btn-sh);font-weight:600;letter-spacing:-.01em}
${CG} :is(.gbtn.pro,.fab,.sadd):hover{filter:brightness(1.06) saturate(1.05)}
${CG} :is(.gbtn,.chip,.fab,.sadd,.tabs button):active{transform:scale(.96);transition:transform .12s ease-out}
${CG} :is(.gbtn,.chip,.fab,.sadd){transition:transform .5s var(--spring,cubic-bezier(.22,1.28,.36,1)),filter .2s,box-shadow .25s}
${CG} .chip[aria-pressed=true]{background:var(--cg-btn);color:#fff;border:0;box-shadow:var(--cg-btn-sh)}
${CG} .field{background:light-dark(rgba(255,255,255,.7),rgba(255,255,255,.06));border:0;border-radius:var(--cg-r2);box-shadow:inset 0 0 0 1px var(--cg-hair),inset 0 1px 2px light-dark(rgba(20,16,50,.06),rgba(0,0,0,.4));transition:box-shadow .2s,background .2s}
${CG} .field:focus{outline:0;box-shadow:inset 0 0 0 1px var(--cg-hair2),0 0 0 3.5px color-mix(in srgb,var(--p) 30%,transparent),inset 0 1px 2px rgba(0,0,0,.05)}
${CG} :is(button,[role=button],a,.tap,.field,.sitem):focus-visible{outline:2px solid var(--p);outline-offset:2px}
${CG} .seg{background:light-dark(rgba(118,118,128,.16),rgba(255,255,255,.08));border-radius:999px;box-shadow:inset 0 0 0 1px var(--cg-hair)}
${CG} .seg button{border-radius:999px}
${CG} .seg button[aria-pressed=true]{background:light-dark(#fff,rgba(255,255,255,.2));color:var(--t1);box-shadow:inset 0 1px 0 var(--cg-top),0 2px 8px -2px rgba(0,0,0,.25)}
${CG} .toggle{box-shadow:inset 0 0 0 1px var(--cg-hair)}
${CG} .toggle i{box-shadow:0 2px 6px rgba(0,0,0,.3),inset 0 -1px 1px rgba(0,0,0,.08);background:#fff}
${CG} .toggle[aria-pressed=true]{background:linear-gradient(180deg,color-mix(in srgb,var(--p) 85%,#fff),var(--p))}

/* ============ floating layer: the only real blur ============ */
${CG}:not(.wide) .tabs{background:linear-gradient(180deg,var(--cg-ctl),color-mix(in srgb,var(--cg-ctl) 80%,transparent));-webkit-backdrop-filter:var(--cg-blur);backdrop-filter:var(--cg-blur);box-shadow:var(--cg-rim),var(--cg-float);border:0}
${CG}:not(.wide) .tabs button[aria-pressed=true]{background:light-dark(rgba(255,255,255,.85),rgba(255,255,255,.16));box-shadow:inset 0 1px 0 var(--cg-top),0 4px 14px -6px rgba(0,0,0,.35)}
${CG} .toast{-webkit-backdrop-filter:var(--cg-blur);backdrop-filter:var(--cg-blur);box-shadow:var(--cg-rim),var(--cg-float)}
${CG} :is(.mpanel,.sheet .panel){background:linear-gradient(180deg,light-dark(rgba(255,255,255,.8),rgba(34,34,46,.76)),light-dark(rgba(255,255,255,.66),rgba(24,24,34,.7)));-webkit-backdrop-filter:blur(34px) saturate(1.9);backdrop-filter:blur(34px) saturate(1.9);border-radius:28px;box-shadow:var(--cg-rim),var(--cg-float)}
${CG} :is(.sheet,.modal){background:light-dark(rgba(24,20,46,.22),rgba(0,0,0,.55));-webkit-backdrop-filter:none;backdrop-filter:none}
${CG} .bar{background:transparent;transition:background .25s,box-shadow .25s,backdrop-filter .25s}
${CG} .bar.lifted,${CG}.scrolled .bar{background:light-dark(rgba(250,249,253,.74),rgba(14,14,20,.7));-webkit-backdrop-filter:blur(20px) saturate(1.8);backdrop-filter:blur(20px) saturate(1.8);box-shadow:0 1px 0 var(--cg-hair),0 10px 24px -14px rgba(20,16,50,.28)}
${CG}.wide .side{background:linear-gradient(180deg,var(--cg-card),var(--cg-card2));box-shadow:inset -1px 0 0 var(--cg-hair);border:0;-webkit-backdrop-filter:none;backdrop-filter:none}
${CG} .sitem{border-radius:var(--cg-r2);transition:background .2s,transform .3s var(--spring,cubic-bezier(.22,1.28,.36,1))}
${CG} .sitem:hover{background:color-mix(in srgb,var(--p) 8%,transparent)}
${CG} .sitem[aria-current=page]{background:light-dark(rgba(255,255,255,.88),rgba(255,255,255,.1));box-shadow:var(--cg-rim),0 4px 12px -6px rgba(0,0,0,.3);color:var(--t1)}

/* ============ type: tight display, tabular money ============ */
${CG}{font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1,"ss01" 0}
${CG} .large{letter-spacing:var(--cg-track);font-weight:650}
${CG} :is(.bigm,.stat-v){letter-spacing:-.04em;font-weight:600}
${CG} :is(h1,h2,h3){letter-spacing:-.018em}
${CG} :is(.muted,.faint,.sd){letter-spacing:-.005em}
::selection{background:color-mix(in srgb,var(--p) 30%,transparent)}

/* ============ lite: kept pretty, kept fast ============ */
html.cg-lite ${CG} :is(.tabs,.toast,.bar.lifted,.mpanel,.sheet .panel){-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html.cg-lite ${CG} :is(.tabs,.toast,.mpanel,.sheet .panel){background:light-dark(rgba(252,251,255,.96),rgba(26,26,36,.97))}
html.cg-lite ${CG} .bar.lifted{background:light-dark(rgba(250,249,253,.96),rgba(14,14,20,.96))}
@media (prefers-reduced-transparency:reduce){${CG}{--cg-ctl:var(--cg-card);--cg-blur:none}${CG} :is(.tabs,.toast,.mpanel,.sheet .panel,.bar.lifted){-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--cg-card)}}
@media (prefers-reduced-motion:reduce){${CG} *{transition-duration:.01ms!important}}
html.plat-android ${CG}:not(.wide) .tabs{background:var(--cg-card);box-shadow:inset 0 1px 0 var(--cg-hair);-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0}

/* ============ Settings: material picker ============ */
.cg-mats{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
.cg-m{position:relative;border:0;padding:0;background:none;text-align:left;cursor:pointer;font:inherit;color:var(--t1);border-radius:16px;transition:transform .4s var(--spring,cubic-bezier(.22,1.28,.36,1))}
.cg-m:active{transform:scale(.96)}
.cg-m .sw{display:block;height:70px;border-radius:16px;position:relative;overflow:hidden;box-shadow:inset 0 0 0 1px light-dark(rgba(0,0,0,.08),rgba(255,255,255,.12))}
.cg-m .sw u{position:absolute;inset:0;text-decoration:none}
.cg-m .sw i{position:absolute;left:10px;right:10px;bottom:9px;height:22px;border-radius:9px;background:rgba(255,255,255,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.8);backdrop-filter:blur(6px)}
.cg-m b{display:block;font-size:13.5px;margin:7px 2px 0}.cg-m b small{margin-left:5px;font-size:10.5px;font-weight:700;color:var(--p-ink,var(--p))}
.cg-m span.d{display:block;font-size:11.5px;color:var(--t3);margin:1px 2px 0;line-height:1.25}
.cg-m.on .sw{box-shadow:0 0 0 2.5px var(--p),0 8px 18px -8px var(--p)}
`;
  const st = document.createElement('style'); st.id = 'crystal-css'; st.textContent = css; document.head.appendChild(st);

  // ---- material: class on #app, with free / Pro / Max tiers ----
  { const _t = applyTheme; applyTheme = function () {
      const r = _t.apply(this, arguments);
      MATS.forEach(m => app.classList.remove('mat-' + m.id));
      const id = S.settings.material || 'crystal'; let m = matOf(id);
      if ((m.t === 'pro' && !isPro()) || (m.t === 'max' && !isMax())) m = MATS[0];
      app.classList.add('mat-' + m.id);
      if (m.id === 'obsidian' || m.id === 'pulse') app.style.colorScheme = 'dark'; else if (m.id === 'parchment') app.style.colorScheme = 'light';
      return r;
    }; }

  // ---- the picker, above Vibe ----
  function cgSection() {
    const cur = matOf(S.settings.material).id, lite = document.documentElement.classList.contains('cg-lite');
    const tile = m => `<button class="cg-m${cur === m.id ? ' on' : ''}" data-cg="mat" data-id="${m.id}" aria-pressed="${cur === m.id}" aria-label="${esc(m.n)}"><span class="sw" style="background:${m.id === 'obsidian' || m.id === 'pulse' ? m.sw[0] : `linear-gradient(135deg,${m.sw[0]},${m.sw[2]})`}"><u style="background:radial-gradient(60% 80% at 20% 10%,${m.sw[0]},transparent 70%),radial-gradient(60% 80% at 90% 0%,${m.sw[1]},transparent 70%),radial-gradient(70% 90% at 70% 100%,${m.sw[2]},transparent 70%)"></u><i></i></span><b>${esc(m.n)}${m.t !== 'free' ? `<small>${m.t === 'max' ? 'Max' : 'Pro'}</small>` : ''}</b><span class="d">${esc(m.d)}</span></button>`;
    return `<div class="lk-sec"><div class="lk-lab">Material <span class="lk-cur">${esc(matOf(cur).n)}</span></div><div class="cg-mats" role="group" aria-label="Material">${MATS.map(tile).join('')}</div>
      <div class="setrow" style="padding:8px 2px 2px"><div class="grow"><div class="st">Lighter glass</div><div class="sd">${S.settings.cgLite == null ? 'Automatic: Owestar switches this on by itself if your device struggles' : 'Fewer blurs, calmer background. Faster on older phones'}</div></div><button class="toggle" data-cg="lite" aria-pressed="${lite}" aria-label="Lighter glass"><i></i></button></div></div>`;
  }
  if (typeof appearanceCard === 'function') { const _a = appearanceCard; appearanceCard = function () { const h = _a.apply(this, arguments); return typeof h === 'string' ? h.replace('<div class="lk-sec"><div class="lk-lab">Vibe', cgSection() + '<div class="lk-sec"><div class="lk-lab">Vibe') : h; }; }
  if (typeof FEATS !== 'undefined') { FEATS.pro.push(['texture', 'Aurora and Obsidian materials', 'Deep colour mesh, or near-black with hairlines.']); FEATS.max.push(['blur_on', 'Pulse material', 'True black, pills and very large numbers.']); }
  if (typeof PRO_WHY !== 'undefined') PRO_WHY.material = ['Premium materials', 'Aurora and Obsidian are Pro. Pulse is Max.', 'texture', 'pro'];
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-cg]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    if (t.dataset.cg === 'mat') {
      const m = matOf(t.dataset.id);
      if (m.t === 'pro' && !isPro() && !needPro('material')) return;
      if (m.t === 'max' && !isMax() && !needMax('material')) return;
      const was = S.settings.material || 'crystal'; S.settings.material = m.id; save(); applyTheme(); render(); try { haptic('select'); } catch (x) {}
      say(`${m.n} is on`, () => { S.settings.material = was; save(); applyTheme(); render(); }, { icon: 'texture' });
    } else if (t.dataset.cg === 'lite') {
      const lite = document.documentElement.classList.contains('cg-lite'); S.settings.cgLite = !lite; save(); cgApply(); render();
    }
  }, true);

  // ---- pointer spotlight on cards (one rAF, only the card under the finger repaints) ----
  let tgt = null, px = 0, py = 0, raf = 0;
  const SEL = '.card,.stat,.qa,.gcard,.hnext,.htip,.setgroup,.bd-card,.lk-card';
  const paint = () => { raf = 0; if (!tgt) return; const r = tgt.getBoundingClientRect(); tgt.style.setProperty('--mx', (px - r.left) + 'px'); tgt.style.setProperty('--my', (py - r.top) + 'px'); };
  const move = e => { const t = e.target.closest && e.target.closest(SEL); if (!t || !t.closest('#app.screen')) return; tgt = t; px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(paint); };
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerdown', e => { move(e); const t = tgt; if (t && e.pointerType !== 'mouse') { t.style.setProperty('--cgl', '1'); const off = () => { t.style.removeProperty('--cgl'); removeEventListener('pointerup', off, true); removeEventListener('pointercancel', off, true); }; addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true); } }, { passive: true });

  // ---- frame governor: if the device can't hold ~45 fps while it animates, switch to Lite (and remember) ----
  function cgApply() { const f = S.settings.cgLite, auto = localStorage.getItem('owestar.cg.lite') === '1'; document.documentElement.classList.toggle('cg-lite', f == null ? auto : !!f); }
  window.cgApply = cgApply; cgApply();
  { let n = 0, last = 0, slow = 0, run = false;
    const probe = t => { if (!run) return; if (last) { const dt = t - last; if (dt < 250) { n++; if (dt > 26) slow++; } } last = t; if (n < 70) requestAnimationFrame(probe); else { run = false; if (S.settings.cgLite == null && slow / n > .4) { try { localStorage.setItem('owestar.cg.lite', '1'); } catch (e) {} cgApply(); } } };
    const start = () => { if (run || S.settings.cgLite != null || localStorage.getItem('owestar.cg.lite') || navigator.webdriver || document.hidden) return; run = true; n = slow = last = 0; requestAnimationFrame(probe); };
    setTimeout(start, 4500); addEventListener('scroll', () => { if (!run && !n) start(); }, { once: true, capture: true, passive: true });
  }
})();
