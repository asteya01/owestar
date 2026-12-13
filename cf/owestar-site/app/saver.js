/* Screen saver: six generative environments, a quiet watch-face clock with three world clocks, and a thin bill-progress line.
   Environments live in saverenv.js. Everything here runs offline on a plain 2D canvas. Controls fade away when you stop moving;
   Escape (or the exit button) leaves. Settings are saved on this device in S.settings.sv. */

const SV_DEF = { h12: 'auto', zones: { ny: true, ldn: true, tok: true }, bills: true, auto: true, done: 7, total: 10, rotate: 120, face: 'bold', pin: false, quality: 'auto', sound: false, last: null };
const SV_ZONES = [{ k: 'ny', z: 'America/New_York', name: 'New York' }, { k: 'ldn', z: 'Europe/London', name: 'London' }, { k: 'tok', z: 'Asia/Tokyo', name: 'Tokyo' }];
const homeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } };
function svCfg() { const c = S.settings.sv || (S.settings.sv = {}); for (const k in SV_DEF) if (c[k] === undefined) c[k] = k === 'zones' ? Object.assign({}, SV_DEF.zones) : SV_DEF[k]; for (const k in SV_DEF.zones) if (c.zones[k] === undefined) c.zones[k] = true; return c; }
const svSystem12 = () => { try { const h = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle; return h === 'h12' || h === 'h11'; } catch (e) { return false; } };
const svIs12 = c => c.h12 === 'auto' ? svSystem12() : c.h12 === '12';

// Time in any zone, straight from Intl (so daylight saving and the computer's own time zone are always right).
const svDtf = {};
const svFmt = (tz, key, opts) => svDtf[tz + key] || (svDtf[tz + key] = new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: tz }, opts)));
function svClock(date, tz, h12) {
  const p = {}; svFmt(tz, h12 ? 'a' : 'b', { hour: 'numeric', minute: '2-digit', second: '2-digit', hourCycle: h12 ? 'h12' : 'h23' }).formatToParts(date).forEach(x => { p[x.type] = x.value; });
  let h = p.hour; if (!h12 && h.length < 2) h = '0' + h; if (!h12 && h === '24') h = '00';
  return { h, m: p.minute, s: p.second, ap: h12 ? (p.dayPeriod || '').toUpperCase() : '' };
}
function svYMD(date, tz) { const p = {}; svFmt(tz, 'd', { year: 'numeric', month: 'numeric', day: 'numeric', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(date).forEach(x => { p[x.type] = +x.value; }); return p; }
function svOffset(date, tz) { const p = svYMD(date, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000; }
function svRelative(date, tz, home) {
  const a = svYMD(date, tz), b = svYMD(date, home), dd = Math.round((Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)) / 864e5);
  const diff = (svOffset(date, tz) - svOffset(date, home)) / 36e5, ad = Math.abs(diff), hh = Math.floor(ad), mm = Math.round((ad - hh) * 60);
  const off = Math.abs(diff) < .01 ? 'same time' : (diff > 0 ? '+' : '−') + hh + (mm ? ':' + String(mm).padStart(2, '0') : '') + ' h';
  return (dd === 0 ? 'Today' : dd > 0 ? 'Tomorrow' : 'Yesterday') + ' · ' + off;
}

// How many bills are dealt with. Counted from your own groups (settled payments against what is still open), or typed in by hand.
function svBills(c) {
  if (c.auto) { let done = 0, open = 0; S.groups.forEach(g => { g.expenses.forEach(e => { if (e.settle) done++; }); try { open += settlePlan(g).length; } catch (e) { /* skip */ } }); return { done, total: done + open }; }
  const total = Math.max(0, c.total | 0); return { done: Math.min(Math.max(0, c.done | 0), total), total };
}
// Kept for other screens that show how much is dealt with, in money.
function billsProgress() {
  let settled = 0, open = 0, today = 0, todayN = 0; const t0 = new Date(); t0.setHours(0, 0, 0, 0);
  S.groups.forEach(g => { g.expenses.forEach(e => { if (e.settle) settled += e.amount; else if (e.date >= t0) { today += e.amount; todayN++; } }); try { settlePlan(g).forEach(t => { open += t.amount; }); } catch (e) { /* skip */ } });
  return { pct: settled + open ? settled / (settled + open) : 1, settled, open, today, todayN };
}
function countUp(node, to, suffix = '', ms = 1200) { const from = +node.dataset.v || 0; node.dataset.v = to; const s = performance.now(); const f = t => { const p = Math.min(1, (t - s) / ms), v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); node.textContent = v + suffix; if (p < 1 && node.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }

// A very quiet bit of sound: a soft tick for buttons and a two-note chime for a change of scene. Off unless switched on.
let svAudio = null;
function svSfx(kind) {
  try {
    if (!svCfg().sound) return; svAudio = svAudio || new (window.AudioContext || window.webkitAudioContext)(); const a = svAudio, t = a.currentTime;
    const tone = (f, at, len, vol) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(vol, t + at + .01); g.gain.exponentialRampToValueAtTime(.0001, t + at + len); o.connect(g); g.connect(a.destination); o.start(t + at); o.stop(t + at + len + .05); };
    if (kind === 'tick') tone(1760, 0, .09, .03); else if (kind === 'scene') { tone(523.25, 0, 1.1, .035); tone(784, .12, 1.4, .028); } else tone(1320, 0, .07, .025);
  } catch (e) { /* no audio */ }
}

const SVI = {
  prev: '<path d="M14.5 6l-6 6 6 6"/>', next: '<path d="M9.5 6l6 6-6 6"/>',
  shuffle: '<path d="M4 7h3c1.7 0 3.1.8 4 2.2l2 3.6c.9 1.4 2.300 2.200 4 2.200h3M4 17h3c1.200 0 2.200-.5 3-1.300M13.500 8.700C14.300 7.600 15.500 7 17 7h3M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500"/>',
  tune: '<path d="M4 8h8M17 8h3M4 16h3M12 16h8"/><circle cx="14.500" cy="8" r="2.200"/><circle cx="9.500" cy="16" r="2.200"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', exit: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 6v12M6 12h12"/>', minus: '<path d="M6 12h12"/>'
};
const svIcon = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVI[n]}</svg>`;

function svStyle() {
  if (document.getElementById('sv-css')) return;
  const st = document.createElement('style'); st.id = 'sv-css';
  st.textContent = `
#saver{position:fixed;inset:0;z-index:9998;container:sv/size;background:#03040a;color:#F4F2FA;font-family:"DM Sans",system-ui,sans-serif;overflow:hidden;opacity:0;transition:opacity 1s ease;user-select:none;-webkit-user-select:none;touch-action:manipulation;cursor:none;-webkit-tap-highlight-color:transparent}
#saver.in{opacity:1}#saver.on{cursor:default}#saver.out{opacity:0;transition:opacity .7s ease}
#saver *{box-sizing:border-box}
.sx-stage{position:absolute;inset:0;overflow:hidden}.sx-cv{position:absolute;inset:0;width:100%;height:100%;display:block}
.sx-scrim{position:absolute;inset:0;pointer-events:none;background:radial-gradient(130% 95% at 50% 50%,rgba(0,0,0,0) 48%,rgba(0,0,0,.42) 100%),linear-gradient(180deg,rgba(0,0,0,.34),rgba(0,0,0,0) 20%,rgba(0,0,0,0) 58%,rgba(0,0,0,.5))}
.sx-bill{position:absolute;left:max(22px,5cqw);right:max(22px,5cqw);top:max(16px,3.4cqh);pointer-events:none;transition:opacity .8s}.sx-bill.hide{opacity:0;visibility:hidden}
.sx-bl{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;font-size:clamp(10px,min(1.3cqw,2cqh),12px);letter-spacing:.3em;text-transform:uppercase;font-weight:500;color:rgba(244,242,250,.72)}
.sx-num{letter-spacing:.16em;font-variant-numeric:tabular-nums;color:rgba(244,242,250,.92)}.sx-num i{font-style:normal;opacity:.5;margin:0 .5em}.sx-num em{font-style:normal;margin-left:1.4em;color:#fff}
.sx-track{height:2px;background:rgba(255,255,255,.16);border-radius:2px;overflow:hidden}
.sx-fill{height:100%;width:0;background:linear-gradient(90deg,#8A55FC,#4DA8FE);border-radius:2px;transition:width 1.5s cubic-bezier(.22,.8,.2,1)}
.sx-mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-shadow:0 2px 36px rgba(0,0,0,.4);padding-bottom:max(0px,6cqh)}
.sx-clock{display:flex;align-items:baseline;justify-content:center;font-family:"Owestar Clock","DM Sans",system-ui,sans-serif;font-size:min(36cqw,34cqh);font-weight:700;letter-spacing:.01em;line-height:.86;color:var(--ck,#fff);text-shadow:0 0 .22em var(--ckg,rgba(255,255,255,.18)),0 .04em .5em rgba(0,0,0,.35);font-variant-numeric:tabular-nums;font-feature-settings:"tnum","lnum";white-space:nowrap}
.sx-colon{opacity:.5;margin:0 .03em;transform:translateY(-.05em);animation:sxpulse 2s ease-in-out infinite}
#saver[data-env=galaxy]{--ck:#F3EEFF;--ckg:rgba(150,120,255,.45)}
#saver[data-env=aurora]{--ck:#E9FFF4;--ckg:rgba(90,240,180,.42)}
#saver[data-env=cyber]{--ck:#FFE9FB;--ckg:rgba(255,60,200,.55)}
#saver[data-env=chrome]{--ck:#F4F7FB;--ckg:rgba(170,200,255,.4)}
#saver[data-env=dream]{--ck:#FFF1F0;--ckg:rgba(255,150,170,.42)}
#saver[data-env=energy]{--ck:#FFF6DD;--ckg:rgba(255,190,70,.5)}
#saver[data-env=cyber] .sx-clock{background:linear-gradient(180deg,#fff 10%,#ff7ae0 60%,#7a5cff);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none;filter:drop-shadow(0 0 .12em rgba(255,60,200,.55))}
#saver[data-env=chrome] .sx-clock{background:linear-gradient(180deg,#fff 0%,#b9c7de 45%,#f6f9ff 55%,#8ea0c0);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none;filter:drop-shadow(0 .04em .2em rgba(0,0,0,.4))}
#saver[data-env=energy] .sx-clock{background:linear-gradient(180deg,#fff7df,#ffc24a 70%,#ff8a3d);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none;filter:drop-shadow(0 0 .14em rgba(255,170,60,.55))}
.sx-clock.flip{font-size:min(19cqw,25cqh);gap:.05em;align-items:flex-end;background:none!important;-webkit-text-fill-color:currentColor!important;text-shadow:none!important;filter:none!important;letter-spacing:0;font-variant-numeric:tabular-nums}
.fl{position:relative;display:inline-block;width:.66em;height:.98em;margin:0 .018em;perspective:2.2em;border-radius:.09em;color:var(--ck,#fff);box-shadow:0 .05em .28em rgba(0,0,0,.45),0 0 .5em var(--ckg,rgba(255,255,255,.1))}
.fl::after{content:'';position:absolute;left:0;right:0;top:50%;height:.012em;background:rgba(0,0,0,.65);z-index:6;box-shadow:0 .008em 0 rgba(255,255,255,.07)}
.fl-t,.fl-b,.fl-f1,.fl-f2{position:absolute;left:0;right:0;height:50%;overflow:hidden;background:linear-gradient(180deg,#2b2c33,#1d1e24);backface-visibility:hidden}
.fl-b,.fl-f2{background:linear-gradient(180deg,#18191e,#222329)}
.fl-t,.fl-f1{top:0;border-radius:.09em .09em 0 0}.fl-b,.fl-f2{bottom:0;border-radius:0 0 .09em .09em}
.fl b{position:absolute;left:0;right:0;height:200%;display:grid;place-items:center;font-weight:700;font-size:.84em;line-height:1.2;text-shadow:0 0 .2em var(--ckg,transparent)}
.fl-t b,.fl-f1 b{top:0}.fl-b b,.fl-f2 b{bottom:0}
.fl-f1{z-index:3;transform-origin:50% 100%}.fl-f2{z-index:4;transform-origin:50% 0;transform:rotateX(90deg)}
.fl.go .fl-f1{animation:flA .3s ease-in both}.fl.go .fl-f2{animation:flB .3s .3s ease-out both}
@keyframes flA{to{transform:rotateX(-90deg);filter:brightness(.6)}}@keyframes flB{from{transform:rotateX(90deg);filter:brightness(.6)}to{transform:rotateX(0)}}
.fl-c{display:inline-flex;flex-direction:column;justify-content:center;gap:.2em;height:.98em;margin:0 .06em}.fl-c i{width:.075em;height:.075em;border-radius:50%;background:var(--ck,#fff);opacity:.8;box-shadow:0 0 .2em var(--ckg,transparent)}
.fl-sec{display:inline-flex;align-items:flex-end;font-size:.42em;margin-left:.3em;gap:.05em}.fl-sec .fl-c{margin:0 .04em}
.fl-ap{font-style:normal;font-size:.5em;font-weight:600;letter-spacing:.06em;opacity:.7;margin-left:.4em;align-self:flex-start;padding-top:.2em;font-family:"DM Sans",system-ui,sans-serif}
@container sv (max-width:520px){.sx-clock.flip{font-size:min(17cqw,22cqh)}}
@media (prefers-reduced-motion:reduce){.fl.go .fl-f1,.fl.go .fl-f2{animation-duration:.01s;animation-delay:0s}}
@keyframes sxpulse{0%,100%{opacity:.34}50%{opacity:.7}}
.sx-side{display:flex;flex-direction:column;align-items:flex-start;margin-left:.3em;font-size:.2em;font-weight:600;letter-spacing:.02em;line-height:1.15}.sx-side b{font-weight:300;opacity:.72}.sx-side i{font-style:normal;font-size:.5em;letter-spacing:.3em;font-weight:500;opacity:.6;margin-top:.15em;min-height:1em}
.sx-rule{position:relative;width:min(58cqw,640px);height:1px;background:rgba(255,255,255,.22);margin:max(14px,3cqh) 0 max(16px,3.4cqh)}
.sx-rule:after{content:"";position:absolute;left:0;right:0;top:5px;height:4px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.3) 0 1px,transparent 1px calc(100% / 60))}
.sx-dot{position:absolute;top:-2px;left:0;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:#fff;box-shadow:0 0 12px rgba(255,255,255,.55)}
.sx-date{font-size:clamp(11px,min(1.75cqw,3cqh),17px);letter-spacing:.36em;text-transform:uppercase;font-weight:500;color:rgba(244,242,250,.92);text-align:center;padding-left:.36em}.sx-date span{opacity:.5;margin:0 .9em}
.sx-local{margin-top:.8em;font-size:clamp(9.5px,min(1.2cqw,2cqh),11.5px);letter-spacing:.3em;text-transform:uppercase;color:rgba(244,242,250,.5);padding-left:.3em}
.sx-zones{position:absolute;left:0;right:0;bottom:max(76px,14cqh);display:flex;justify-content:center;pointer-events:none;text-shadow:0 1px 24px rgba(0,0,0,.5)}
.sx-z{padding:0 min(4.4cqw,56px);text-align:center;border-left:1px solid rgba(255,255,255,.16)}.sx-z:first-child{border-left:0}
.sx-zn{font-size:clamp(9.5px,min(1.2cqw,2cqh),11.5px);letter-spacing:.32em;text-transform:uppercase;font-weight:500;color:rgba(244,242,250,.62);padding-left:.32em}
.sx-zt{margin:.5em 0 .35em;font-size:clamp(18px,min(3.5cqw,6cqh),34px);font-weight:300;letter-spacing:-.02em;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}.sx-zt small{font-size:.54em;opacity:.55;margin-left:.22em;letter-spacing:0}.sx-zt i{font-style:normal;font-size:.36em;letter-spacing:.2em;opacity:.55;margin-left:.5em;font-weight:500}
.sx-zr{font-size:clamp(9px,min(1.1cqw,1.8cqh),11px);letter-spacing:.14em;color:rgba(244,242,250,.46);white-space:nowrap}
.sx-env{position:absolute;left:max(22px,5cqw);top:calc(max(16px,3.4cqh) + 34px);font-size:clamp(10px,min(1.3cqw,2cqh),12px);letter-spacing:.3em;text-transform:uppercase;color:rgba(244,242,250,.72);opacity:0;transition:opacity .8s;pointer-events:none}.sx-env b{font-weight:500;color:#fff}.sx-env span{opacity:.5;margin-right:1.1em}
#saver.on .sx-env,#saver.chg .sx-env{opacity:1}
.sx-ctrl{position:absolute;left:50%;bottom:max(16px,3cqh);transform:translateX(-50%);display:flex;gap:10px;align-items:center;opacity:0;transition:opacity .7s;pointer-events:none}
#saver.on .sx-ctrl{opacity:1;pointer-events:auto}
.sx-b{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.26);background:rgba(8,9,18,.3);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#fff;display:grid;place-items:center;cursor:pointer;padding:0;transition:background .25s,border-color .25s,transform .25s}
.sx-b:hover{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.5)}.sx-b:active{transform:scale(.94)}.sx-b:focus-visible{outline:2px solid #fff;outline-offset:3px}
.sx-sep{width:1px;height:22px;background:rgba(255,255,255,.2);margin:0 6px}
.sx-panel{position:absolute;top:0;right:0;bottom:0;width:min(410px,100%);background:rgba(7,8,16,.88);-webkit-backdrop-filter:blur(26px);backdrop-filter:blur(26px);border-left:1px solid rgba(255,255,255,.1);transform:translateX(103%);transition:transform .6s cubic-bezier(.22,.8,.2,1);overflow-y:auto;padding:26px 24px 34px;cursor:default;visibility:hidden;overscroll-behavior:contain}
.sx-panel.open{transform:none;visibility:visible}
@container sv (max-width:640px){.sx-panel{top:auto;left:0;width:100%;height:84%;border-left:0;border-top:1px solid rgba(255,255,255,.1);border-radius:18px 18px 0 0;transform:translateY(103%)}.sx-panel.open{transform:none}}
.sx-ph{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}.sx-ph h3{margin:0;font-size:13px;letter-spacing:.3em;text-transform:uppercase;font-weight:500}
.sx-h{margin:26px 0 10px;font-size:10.5px;letter-spacing:.3em;text-transform:uppercase;font-weight:500;color:rgba(244,242,250,.5)}
.sx-grid{margin-bottom:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}@container sv (max-width:640px){.sx-grid{grid-template-columns:repeat(2,1fr)}}
.sx-th{padding:0;border:0;background:none;color:#fff;text-align:left;cursor:pointer;font:inherit}.sx-lk{font-style:normal;font-size:10px;font-weight:700;margin-left:6px;padding:2px 6px;border-radius:99px;background:linear-gradient(135deg,#8A55FC,#4DA8FE);color:#fff;vertical-align:1px}.sx-th.lk canvas{filter:saturate(.6) brightness(.7)}.sx-th canvas{display:block;width:100%;aspect-ratio:8/5;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:#0a0b14;transition:border-color .3s,transform .3s}.sx-th:hover canvas{border-color:rgba(255,255,255,.4)}.sx-th.sel canvas{border-color:#fff;box-shadow:0 0 0 1px #fff}.sx-th span{display:block;margin-top:7px;font-size:11px;letter-spacing:.12em;opacity:.8}
.sx-row{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:44px;border-bottom:1px solid rgba(255,255,255,.08);font-size:14px}.sx-row:last-child{border-bottom:0}.sx-row small{display:block;font-size:11.5px;opacity:.5;margin-top:2px;line-height:1.35}
.sx-row select{font:inherit;font-size:13.5px;color:#fff;background:transparent;border:0;border-bottom:1px solid rgba(255,255,255,.3);padding:6px 2px;border-radius:0;cursor:pointer}.sx-row select option{background:#0c0d18;color:#fff}
.sx-sw{width:42px;height:24px;border-radius:12px;border:1px solid rgba(255,255,255,.3);background:transparent;position:relative;cursor:pointer;padding:0;flex:none;transition:background .3s,border-color .3s}
.sx-sw:after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:rgba(255,255,255,.75);transition:transform .3s cubic-bezier(.22,.8,.2,1),background .3s}
.sx-sw[aria-checked=true]{background:linear-gradient(90deg,#8A55FC,#4DA8FE);border-color:transparent}.sx-sw[aria-checked=true]:after{transform:translateX(18px);background:#fff}.sx-sw:focus-visible,.sx-th:focus-visible{outline:2px solid #fff;outline-offset:3px}
.sx-step{display:flex;align-items:center;gap:6px}.sx-step button{width:32px;height:32px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:transparent;color:#fff;display:grid;place-items:center;cursor:pointer;padding:0}.sx-step button:hover{background:rgba(255,255,255,.12)}.sx-step output{min-width:30px;text-align:center;font-variant-numeric:tabular-nums}
.sx-exit{margin-top:26px;width:100%;height:46px;border-radius:23px;border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;font:inherit;font-size:13px;letter-spacing:.24em;text-transform:uppercase;cursor:pointer}.sx-exit:hover{background:rgba(255,255,255,.1)}
.sx-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@container sv (max-height:520px){.sx-clock{font-size:min(24cqw,25cqh)}.sx-mid{padding-bottom:27cqh}.sx-rule{margin:max(8px,2cqh) 0 max(14px,3.4cqh)}.sx-local{display:none}.sx-zones{bottom:max(60px,16cqh)}.sx-b{width:38px;height:38px}.sx-ctrl{bottom:10px}.sx-bill{top:max(10px,2.4cqh)}.sx-bl{margin-bottom:6px}.sx-env{top:calc(max(10px,2.4cqh) + 28px)}}
@container sv (max-width:420px){.sx-z{padding:0 3.4cqw}.sx-zr{font-size:9px;letter-spacing:.06em}.sx-zn{letter-spacing:.2em}.sx-date{letter-spacing:.22em}.sx-date span{margin:0 .5em}.sx-ctrl{gap:7px}.sx-b{width:42px;height:42px}}
@media (prefers-reduced-motion:reduce){.sx-colon{animation:none}.sx-fill{transition-duration:.01s}}`;
  document.head.appendChild(st);
}

let SAVER = null;
function startSaver() {
  if (SAVER || (typeof LOCKED !== 'undefined' && LOCKED)) return;
  svStyle(); const c = svCfg();
  const el = document.createElement('div'); el.id = 'saver'; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Screen saver. Press Escape to return.');
  const full = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  el.innerHTML = `<div class="sx-stage"></div><div class="sx-scrim"></div>
  <div class="sx-bill ${c.bills ? '' : 'hide'}"><div class="sx-bl"><span class="sx-cap">Bills dealt with</span><span class="sx-num"><b id="sx-d">0</b><i>of</i><b id="sx-t">0</b><em id="sx-p">0%</em></span></div><div class="sx-track" role="progressbar" aria-label="Bills dealt with" aria-valuemin="0" aria-valuemax="100"><div class="sx-fill" id="sx-f"></div></div></div>
  <div class="sx-env" id="sx-env"></div>
  <div class="sx-mid"><div class="sx-clock" id="sx-clock" aria-live="off"></div><div class="sx-rule"><div class="sx-dot" id="sx-dot"></div></div><div class="sx-date" id="sx-date"></div><div class="sx-local" id="sx-local"></div></div>
  <div class="sx-zones" id="sx-zones"></div>
  <div class="sx-ctrl" role="toolbar" aria-label="Screen saver controls"><button class="sx-b" data-sv="prev" aria-label="Previous environment" title="Previous (←)">${svIcon('prev')}</button><button class="sx-b" data-sv="shuffle" aria-label="Shuffle" title="Shuffle (Space)">${svIcon('shuffle')}</button><button class="sx-b" data-sv="next" aria-label="Next environment" title="Next (→)">${svIcon('next')}</button><span class="sx-sep"></span><button class="sx-b" data-sv="panel" aria-label="Settings" title="Settings">${svIcon('tune')}</button>${full ? `<button class="sx-b" data-sv="full" aria-label="Full screen" title="Full screen (F)">${svIcon('full')}</button>` : ''}<button class="sx-b" data-sv="exit" aria-label="Exit screen saver" title="Exit (Esc)">${svIcon('exit')}</button></div>
  <div class="sx-panel" id="sx-panel" role="region" aria-label="Screen saver settings"></div><div class="sx-live" id="sx-live" aria-live="polite"></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s), stage = $('.sx-stage');
  const st = SAVER = { el, layers: [], cur: null, raf: 0, last: 0, avg: 16, scale: 1, maxScale: 1, W: 0, H: 0, panel: false, lastChange: Date.now(), idle: 0, timers: [], bills: null, tickAt: 0, strings: {}, fsMine: false, slow: 0, fast: 0 };
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches, speed = reduce ? .5 : 1;

  // ----- canvas layers and scene changes -----
  const dprMax = () => { const q = c.quality, d = window.devicePixelRatio || 1; return q === 'high' ? Math.min(d, 2) : q === 'battery' ? 1 : Math.min(d, 1.5); };
  const fit = () => { st.W = Math.max(2, el.clientWidth); st.H = Math.max(2, el.clientHeight); st.maxScale = dprMax(); st.scale = Math.min(st.scale || st.maxScale, st.maxScale); st.layers.forEach(L => size(L)); };
  const size = L => { L.cv.width = Math.round(st.W * st.scale); L.cv.height = Math.round(st.H * st.scale); L.ctx.setTransform(st.scale, 0, 0, st.scale, 0, 0); };
  const fps = () => c.quality === 'battery' ? 30 : c.quality === 'balanced' ? 45 : 60;
  function mount(id, instant) {
    const env = SV_ENVS.find(e => e.id === id) || SV_ENVS[0], cv = document.createElement('canvas'); cv.className = 'sx-cv'; const ctx = cv.getContext('2d', { alpha: false });
    if (!ctx) { stage.style.background = 'linear-gradient(180deg,#05060f,#0d0a1f)'; return; }
    const L = { env, cv, ctx, t: 25 + Math.random() * 40, inst: null, bad: 0 }; size(L);
    try { L.inst = env.create(st.W, st.H); } catch (e) { console.warn('saver env', e); stage.style.background = 'linear-gradient(180deg,#05060f,#0d0a1f)'; return; }
    if (!instant) { cv.style.opacity = '0'; cv.style.transform = 'scale(1.045)'; cv.style.transition = 'opacity 2.6s cubic-bezier(.4,0,.2,1),transform 3.6s cubic-bezier(.2,.7,.2,1)'; }
    stage.appendChild(cv); st.layers.push(L); st.cur = L; el.dataset.env = L.env.id; frameOne(L, 1 / 30, true);
    if (!instant) { void cv.offsetWidth; cv.style.opacity = '1'; cv.style.transform = 'none'; const old = st.layers.slice(0, -1); st.timers.push(setTimeout(() => { old.forEach(o => { o.cv.remove(); st.layers = st.layers.filter(x => x !== o); }); }, 2800)); }
  }
  function frameOne(L, dt, first) { try { L.inst.frame(L.ctx, L.t, dt); } catch (e) { if (++L.bad > 3) { stage.style.background = 'linear-gradient(180deg,#05060f,#0d0a1f)'; L.cv.style.opacity = '.0'; } } }
  const idx = () => SV_ENVS.findIndex(e => e.id === (st.cur && st.cur.env.id));
  function go(id, opts = {}) {
    if (st.cur && st.cur.env.id === id && !opts.force) return; c.last = id; save(); st.lastChange = Date.now();
    while (st.layers.length > 1) { const o = st.layers.shift(); o.cv.remove(); }
    mount(id, !!opts.instant); labelEnv(); el.classList.add('chg'); clearTimeout(st.chg); st.chg = setTimeout(() => el.classList.remove('chg'), 4500);
    if (!opts.silent) svSfx('scene'); if (st.panel) markThumbs();
  }
  const allowed = e => !e.tier || e.tier === 'free' || (e.tier === 'pro' ? (isPro() || isMax()) : isMax());
  const needTier = e => { stopSaver(); setTimeout(() => needPro(e.tier === 'pro' ? 'saver_pro' : 'saver_max'), 250); };
  const randomId = not => { const ids = SV_ENVS.filter(allowed).map(e => e.id).filter(i => i !== not); return ids[Math.floor(Math.random() * ids.length)]; };
  const labelEnv = () => { const i = idx(), e = SV_ENVS[i]; if (!e) return; $('#sx-env').innerHTML = `<span>${String(i + 1).padStart(2, '0')} / ${String(SV_ENVS.length).padStart(2, '0')}</span><b>${e.name}</b>`; $('#sx-live').textContent = e.name; };
  const next = d => { const L = SV_ENVS.filter(allowed), i = L.findIndex(e => e.id === (st.cur && st.cur.env.id)); go(L[(i + d + L.length) % L.length].id); };
  const shuffle = () => go(randomId(st.cur && st.cur.env.id));

  // ----- clock, world clocks, date -----
  const set = (key, node, html) => { if (st.strings[key] !== html) { st.strings[key] = html; node.innerHTML = html; } };
  // flip-card clock: each digit is a card that folds over when it changes
  const flTile = cls => `<span class="fl ${cls}" data-v=""><span class="fl-t"><b></b></span><span class="fl-b"><b></b></span><span class="fl-f1"><b></b></span><span class="fl-f2"><b></b></span></span>`;
  function flSet(tile, v, first) {
    const old = tile.dataset.v; if (old === v) return; tile.dataset.v = v;
    const q = s => tile.querySelector(s + ' b');
    if (first || old === '') { ['.fl-t', '.fl-b', '.fl-f1', '.fl-f2'].forEach(s => { q(s).textContent = v; }); return; }
    q('.fl-f1').textContent = old; q('.fl-b').textContent = old; q('.fl-t').textContent = v; q('.fl-f2').textContent = v;
    tile.classList.remove('go'); void tile.offsetWidth; tile.classList.add('go');
    setTimeout(() => { q('.fl-b').textContent = v; q('.fl-f1').textContent = v; tile.classList.remove('go'); }, 640);
  }
  function flipTick(k) {
    const node = $('#sx-clock'); let first = false;
    if (!node.classList.contains('flip') || !node.querySelector('.fl')) {
      node.classList.add('flip'); first = true; st.strings.clock = null;
      node.innerHTML = `${flTile('h')}${flTile('h')}<span class="fl-c"><i></i><i></i></span>${flTile('m')}${flTile('m')}<span class="fl-sec"><span class="fl-c"><i></i><i></i></span>${flTile('s')}${flTile('s')}<em class="fl-ap"></em></span>`;
    }
    const t = node.querySelectorAll('.fl'), d = (k.h.padStart(2, '0') + k.m + k.s);
    t.forEach((tile, i) => flSet(tile, d[i], first));
    const ap = node.querySelector('.fl-ap'); if (ap.textContent !== (k.ap || '')) ap.textContent = k.ap || '';
  }
  function tickText() {
    const now = new Date(), h12 = svIs12(c), hz = homeZone(), k = svClock(now, hz, h12);
    if (c.face === 'flip') flipTick(k); else { const ck = $('#sx-clock'); if (ck.classList.contains('flip')) { ck.classList.remove('flip'); st.strings.clock = null; }
      set('clock', $('#sx-clock'), `<span>${k.h}</span><span class="sx-colon">:</span><span>${k.m}</span><span class="sx-side"><b>${k.s}</b><i>${k.ap}</i></span>`); }
    const loc = (typeof LANG !== 'undefined' && LANG.code) || undefined; let dm = '', wd = '';
    try { wd = new Intl.DateTimeFormat(loc, { weekday: 'long' }).format(now); dm = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }).format(now); } catch (e) { wd = now.toDateString(); }
    set('date', $('#sx-date'), `${esc(wd)}<span>·</span>${esc(dm)}`);
    set('local', $('#sx-local'), esc(hz.replace(/_/g, ' ').replace('/', ' · ')));
    set('zones', $('#sx-zones'), SV_ZONES.filter(z => c.zones[z.k]).map(z => { const t = svClock(now, z.z, h12); return `<div class="sx-z"><div class="sx-zn">${z.name}</div><div class="sx-zt">${t.h}:${t.m}<small>:${t.s}</small>${t.ap ? `<i>${t.ap}</i>` : ''}</div><div class="sx-zr">${svRelative(now, z.z, hz)}</div></div>`; }).join(''));
    const b = svBills(c), p = b.total ? Math.round(b.done / b.total * 100) : 100, prev = st.bills;
    if (!prev || prev.done !== b.done || prev.total !== b.total) {
      st.bills = b; const first = !prev;
      countUp($('#sx-d'), b.done, '', first ? 1300 : 700); countUp($('#sx-t'), b.total, '', first ? 1300 : 700); countUp($('#sx-p'), p, '%', first ? 1500 : 900);
      setTimeout(() => { if (SAVER === st) { $('#sx-f').style.width = p + '%'; $('.sx-track').setAttribute('aria-valuenow', p); } }, first ? 500 : 20);
      $('.sx-cap').textContent = b.total ? 'Bills dealt with' : 'Bills'; $('.sx-num').classList.toggle('none', !b.total);
    }
  }
  const dotTick = () => { const n = new Date(), v = (n.getSeconds() + n.getMilliseconds() / 1000) / 60; $('#sx-dot').style.left = (v * 100).toFixed(2) + '%'; };

  // ----- the loop -----
  const loop = ts => {
    st.raf = requestAnimationFrame(loop); if (document.hidden) { st.last = 0; return; }
    const dtMs = st.last ? ts - st.last : 16.7; if (st.last && dtMs < 1000 / fps() - 3) return; st.last = ts;
    const dt = Math.min(.1, dtMs / 1000) * speed;
    for (const L of st.layers) { L.t += dt; frameOne(L, dt); }
    dotTick(); if (ts - st.tickAt > 250) { st.tickAt = ts; tickText(); }
    // Quality adapts by itself: if frames run long, draw fewer pixels; if they run short for a while, give pixels back.
    st.avg = st.avg * .94 + Math.min(dtMs, 100) * .06;
    if (c.quality === 'auto' && st.layers.length < 2) {
      if (st.avg > 26) { st.slow++; st.fast = 0; } else if (st.avg < 18.5) { st.fast++; st.slow = 0; } else { st.slow = st.fast = 0; }
      if (st.slow > 90 && st.scale > .6) { st.scale = Math.max(.6, st.scale - .2); st.slow = 0; st.layers.forEach(size); }
      else if (st.fast > 600 && st.scale < st.maxScale) { st.scale = Math.min(st.maxScale, st.scale + .2); st.fast = 0; st.layers.forEach(size); }
    }
  };

  // ----- settings panel -----
  const sw = (k, on, title, sub) => `<div class="sx-row"><div>${title}${sub ? `<small>${sub}</small>` : ''}</div><button class="sx-sw" role="switch" aria-checked="${on}" aria-label="${title}" data-sw="${k}"></button></div>`;
  const sel = (k, opts, v, title, sub) => `<div class="sx-row"><div>${title}${sub ? `<small>${sub}</small>` : ''}</div><select data-sel="${k}" aria-label="${title}">${opts.map(([val, lab]) => `<option value="${val}" ${String(v) === String(val) ? 'selected' : ''}>${lab}</option>`).join('')}</select></div>`;
  const step = (k, v, title, sub) => `<div class="sx-row"><div>${title}${sub ? `<small>${sub}</small>` : ''}</div><div class="sx-step"><button data-step="${k}" data-d="-1" aria-label="Fewer ${title}">${svIcon('minus', 16)}</button><output>${v}</output><button data-step="${k}" data-d="1" aria-label="More ${title}">${svIcon('plus', 16)}</button></div></div>`;
  function renderPanel() {
    const p = $('#sx-panel'), keep = p.scrollTop, b = svBills(c);
    p.innerHTML = `<div class="sx-ph"><h3>Screen saver</h3><button class="sx-b" data-sv="closepanel" aria-label="Close settings" style="width:36px;height:36px">${svIcon('exit', 16)}</button></div>
    <div class="sx-h">Environment</div><div class="sx-grid">${SV_ENVS.map(e => `<button class="sx-th${allowed(e) ? '' : ' lk'}" data-env="${e.id}" aria-label="${e.name}: ${e.note}${allowed(e) ? '' : ' (' + (e.tier === 'pro' ? 'Pro' : 'Max') + ')'}"><canvas width="192" height="120" data-th="${e.id}"></canvas><span>${e.name}${allowed(e) ? '' : `<em class="sx-lk">${e.tier === 'pro' ? 'Pro' : 'Max'}</em>`}</span></button>`).join('')}</div>
    ${sw('pin', c.pin, 'Keep this one', 'Stay on the scene you are watching')}
    ${sel('rotate', [[0, 'Off'], [30, 'Every 30 seconds'], [60, 'Every minute'], [120, 'Every 2 minutes'], [300, 'Every 5 minutes'], [600, 'Every 10 minutes']], c.rotate, 'Change scene automatically')}
    <div class="sx-h">Clock</div>${sel('face', [['bold', 'Bold numerals'], ['flip', 'Flip cards']], c.face, 'Clock style')}${sel('h12', [['auto', 'Same as this device'], ['12', '12 hour'], ['24', '24 hour']], c.h12, 'Time format')}
    ${SV_ZONES.map(z => sw('z-' + z.k, c.zones[z.k], z.name, z.z.replace('_', ' '))).join('')}
    <div class="sx-h">Bills</div>${sw('bills', c.bills, 'Show progress line')}${sw('auto', c.auto, 'Count from my Owestar groups', 'Payments made, against what is still open')}
    ${c.auto ? '' : step('done', c.done, 'Bills dealt with') + step('total', c.total, 'Total bills')}
    <div class="sx-row" style="opacity:.6"><div>Right now</div><div>${b.done} of ${b.total}${b.total ? ' · ' + Math.round(b.done / b.total * 100) + '%' : ''}</div></div>
    <div class="sx-h">Performance and sound</div>${sel('quality', [['auto', 'Automatic'], ['high', 'High detail'], ['balanced', 'Balanced'], ['battery', 'Battery saver']], c.quality, 'Animation quality')}
    ${sw('sound', c.sound, 'Sound effects', 'Soft ticks and a chime when the scene changes')}
    ${full ? `<div class="sx-row"><div>Full screen</div><button class="sx-sw" role="switch" aria-checked="${!!document.fullscreenElement}" aria-label="Full screen" data-sv="full"></button></div>` : ''}
    <button class="sx-exit" data-sv="exit">Exit screen saver</button>`;
    p.scrollTop = keep; drawThumbs(); markThumbs();
  }
  function drawThumbs() {
    $('#sx-panel').querySelectorAll('canvas[data-th]').forEach((cv, i) => {
      const e = SV_ENVS.find(x => x.id === cv.dataset.th); if (!e) return;
      setTimeout(() => { if (SAVER !== st || !cv.isConnected) return; try { const ctx = cv.getContext('2d'), inst = e.create(192, 120); let t = 30 + i * 7; for (let k = 0; k < (e.id === 'energy' ? 70 : e.id === 'dream' || e.id === 'cyber' ? 20 : 3); k++) { t += .06; inst.frame(ctx, t, .06); } } catch (err) { /* skip thumbnail */ } }, 40 + i * 60);
    });
  }
  const markThumbs = () => $('#sx-panel').querySelectorAll('.sx-th').forEach(b => b.classList.toggle('sel', st.cur && b.dataset.env === st.cur.env.id));
  const openPanel = on => { st.panel = on; const p = $('#sx-panel'); if (on) { renderPanel(); p.classList.add('open'); } else p.classList.remove('open'); el.classList.toggle('on', true); act(); };

  // ----- input -----
  const act = () => { el.classList.add('on'); clearTimeout(st.idle); st.idle = setTimeout(() => { if (!st.panel) el.classList.remove('on'); }, 3600); };
  const toggleFull = () => { try { if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else { st.fsMine = true; const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el); r && r.catch && r.catch(() => { }); } } catch (e) { /* not available */ } };
  const refresh = () => { st.strings = {}; st.bills = null; tickText(); };
  el.addEventListener('click', ev => {
    act(); const t = ev.target.closest('[data-sv],[data-env],[data-sw],[data-step]'); if (!t) { if (st.panel && !ev.target.closest('#sx-panel')) openPanel(false); return; }
    svSfx('tick');
    if (t.dataset.sv) { const a = t.dataset.sv; if (a === 'prev') next(-1); else if (a === 'next') next(1); else if (a === 'shuffle') shuffle(); else if (a === 'panel') openPanel(!st.panel); else if (a === 'closepanel') openPanel(false); else if (a === 'full') { toggleFull(); setTimeout(() => st.panel && renderPanel(), 400); } else if (a === 'exit') stopSaver(); return; }
    if (t.dataset.env) { const e = SV_ENVS.find(x => x.id === t.dataset.env); if (e && !allowed(e)) { needTier(e); return; } go(t.dataset.env); return; }
    if (t.dataset.sw) { const k = t.dataset.sw; if (k.startsWith('z-')) c.zones[k.slice(2)] = !c.zones[k.slice(2)]; else c[k] = !c[k]; save(); if (k === 'bills') $('.sx-bill').classList.toggle('hide', !c.bills); if (k === 'auto') st.bills = null; refresh(); renderPanel(); return; }
    if (t.dataset.step) { const k = t.dataset.step, d = +t.dataset.d; c[k] = Math.max(0, Math.min(999, (c[k] | 0) + d)); if (k === 'total' && c.done > c.total) c.done = c.total; if (k === 'done' && c.done > c.total) c.total = c.done; save(); refresh(); renderPanel(); }
  });
  el.addEventListener('change', ev => { const t = ev.target.closest('[data-sel]'); if (!t) return; const k = t.dataset.sel, v = t.value; c[k] = ['rotate'].includes(k) ? +v : v; save(); if (k === 'quality') { st.scale = dprMax(); fit(); } if (k === 'face') { st.strings.clock = null; } st.lastChange = Date.now(); refresh(); renderPanel(); });
  const move = () => act(); let sx = 0, sy = 0, sT = 0, moved = false;
  el.addEventListener('pointermove', move); el.addEventListener('pointerdown', ev => { sx = ev.clientX; sy = ev.clientY; sT = Date.now(); moved = false; });
  el.addEventListener('pointerup', ev => {                                         // touch: swipe changes scene, a tap shows or hides the controls
    if (ev.pointerType !== 'touch' || ev.target.closest('.sx-panel,.sx-ctrl')) return; const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - sT < 700) next(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { if (el.classList.contains('on')) { if (st.panel) openPanel(false); else { el.classList.remove('on'); clearTimeout(st.idle); } } else act(); }
  });
  const key = ev => {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (st.panel) openPanel(false); else stopSaver(); return; }
    if (ev.target && /^(SELECT|INPUT|TEXTAREA)$/.test(ev.target.tagName)) return; act();
    if (ev.key === 'ArrowRight') { ev.preventDefault(); next(1); } else if (ev.key === 'ArrowLeft') { ev.preventDefault(); next(-1); }
    else if (ev.key === ' ' && !(ev.target && ev.target.closest && ev.target.closest('button'))) { ev.preventDefault(); shuffle(); }
    else if (ev.key === 'f' || ev.key === 'F') toggleFull();
  };
  document.addEventListener('keydown', key, true);
  const ro = new ResizeObserver(() => { clearTimeout(st.rz); st.rz = setTimeout(() => { if (SAVER !== st) return; const w = el.clientWidth, h = el.clientHeight; if (Math.abs(w - st.W) < 2 && Math.abs(h - st.H) < 2) return; fit(); st.layers.forEach(L => { try { L.inst.resize(st.W, st.H); } catch (e) { /* keep drawing */ } }); }, 140); });
  ro.observe(el);
  const vis = () => { st.last = 0; }; document.addEventListener('visibilitychange', vis);
  const fsc = () => { if (st.panel) renderPanel(); }; document.addEventListener('fullscreenchange', fsc);
  st.off = () => { document.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', vis); document.removeEventListener('fullscreenchange', fsc); ro.disconnect(); };

  // ----- go -----
  fit(); st.scale = Math.min(st.maxScale, c.quality === 'auto' ? 1.25 : st.maxScale); fit();
  const first = c.pin && SV_ENVS.some(e => e.id === c.last && allowed(e)) ? c.last : randomId(c.last);        // a random scene, never the one you saw last
  mount(first, true); c.last = first; save(); labelEnv(); tickText(); dotTick();
  requestAnimationFrame(() => { el.classList.add('in', 'on', 'chg'); act(); }); st.timers.push(setTimeout(() => el && el.classList.remove('chg'), 5000));
  el.focus({ preventScroll: true }); st.raf = requestAnimationFrame(loop);
  st.rot = setInterval(() => { if (!c.pin && c.rotate && !st.panel && Date.now() - st.lastChange > c.rotate * 1000) shuffle(); }, 1000);
}
function stopSaver() {
  if (!SAVER) return; const st = SAVER; SAVER = null;
  cancelAnimationFrame(st.raf); clearInterval(st.rot); clearTimeout(st.idle); clearTimeout(st.rz); st.timers.forEach(clearTimeout); st.off && st.off();
  try { if (st.fsMine && (document.fullscreenElement || document.webkitFullscreenElement)) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* ignore */ }
  st.el.classList.remove('on'); st.el.classList.add('out'); setTimeout(() => st.el.remove(), 750);
  if (typeof lastActive !== 'undefined') lastActive = Date.now();
  if (S.settings.lock && S.settings.saverLock !== false) lockNow();
}
// Starts by itself after a while without use (desktop default: 10 minutes; off in the browser until switched on).
setInterval(() => { const m = S.settings.saverMins ?? (DESK ? 10 : 0); if (m && !SAVER && !LOCKED && !modal && Date.now() - lastActive > m * 6e4) startSaver(); }, 10e3);
function saverSettings() {
  const m = S.settings.saverMins ?? (DESK ? 10 : 0);
  return `<div class="sec">Screen saver</div><div class="card setgroup">
    <div class="setrow"><div class="si" style="--c:#1D1925">${ms('bedtime')}</div><div class="grow"><div class="st">Screen saver</div><div class="sd">Six live environments, a quiet clock with New York, London and Tokyo, and how many bills are dealt with. Change everything from the sliders button inside it.</div></div><button class="gbtn sm pro" data-a="saverstart">${ms('play_arrow')} Start now</button></div>
    <div class="setrow"><div class="si" style="--c:#475467">${ms('timer')}</div><div class="grow"><div class="st">Start by itself</div><div class="sd">After this long without using Owestar</div></div><select class="datein" id="s-savermins">${[[0, 'Never'], [2, '2 minutes'], [5, '5 minutes'], [10, '10 minutes'], [30, '30 minutes']].map(([v, l]) => `<option value="${v}" ${m === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>`;
}
function saverClick(a) { if (a === 'saverstart') { setTimeout(startSaver, 50); return true; } return false; }
function saverChange(t) { if (t.id === 's-savermins') { S.settings.saverMins = +t.value; save(); return true; } return false; }
