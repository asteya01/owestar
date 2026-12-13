/* Screen saver environments: six generative scenes drawn on a plain 2D canvas. No libraries, no downloads, works offline.
   Each environment is { id, name, note, create(W, H) } and create() returns { resize(W, H), frame(ctx, t, dt) }.
   Everything draws in CSS pixels; the saver scales the context. t is seconds since the scene began, dt is seconds since the last frame. */

const svRng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const svCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const svClamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const svSmooth = (a, b, x) => { x = svClamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const svMix = (a, b, k) => a + (b - a) * k;
const svRgb = (hex, a = 1) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const svHex = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
function svLinear(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
function svGlow(ctx, x, y, r, color, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, svRgb(color, a)); g.addColorStop(1, svRgb(color, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
// A soft, cheap, smooth noise in 1D (sum of sines with fixed random phases). Good enough for ridgelines and drifting fields.
const svWave = (seed, n = 5) => { const r = svRng(seed), p = Array.from({ length: n }, (_, i) => [r() * 6.28, (0.6 + r() * 0.8) * (i + 1), 1 / (i + 1.4)]); const tot = p.reduce((s, q) => s + q[2], 0); return x => p.reduce((s, q) => s + Math.sin(x * q[1] + q[0]) * q[2], 0) / tot * .5 + .5; };

/* ---------- 1. Galaxy: a slow spiral galaxy turning in a deep field of drifting stars ---------- */
function envGalaxy(W, H) {
  let layers, bitmap, bw, shoot = null, nextShoot = 6;
  const build = () => {
    const R = svRng(11), S = Math.round(Math.min(Math.max(W, H) * 1.25, 1500)); bw = S;
    bitmap = svCanvas(S, S); const g = bitmap.getContext('2d'); g.globalCompositeOperation = 'lighter';
    const cx = S / 2, cy = S / 2, cols = ['#8F86FF', '#5B9BFF', '#B7A8FF', '#6FB6FF', '#E9DFFF'];
    svGlow(g, cx, cy, S * .5, '#4A3FA8', .20); svGlow(g, cx, cy, S * .22, '#8F86FF', .22); svGlow(g, cx, cy, S * .09, '#F4E9D4', .5);
    const N = Math.round(S * 34);
    for (let i = 0; i < N; i++) {
      const arm = i % 2, r = Math.pow(R(), .62) * S * .46, ang = arm * Math.PI + r / (S * .46) * 4.6 + (R() - .5) * (.35 + r / S * 1.5);
      const x = cx + Math.cos(ang) * r * (1 + (R() - .5) * .08), y = cy + Math.sin(ang) * r * (1 + (R() - .5) * .08);
      const a = (.03 + R() * .16) * (1 - r / (S * .5) * .45), s = .35 + R() * (r < S * .1 ? 1.0 : 1.35);
      g.fillStyle = svRgb(r < S * .08 ? '#F4E9D4' : cols[(R() * cols.length) | 0], a); g.beginPath(); g.arc(x, y, s, 0, 6.283); g.fill();
    }
    // dust lanes: darken lightly along the arms' inner edge
    g.globalCompositeOperation = 'source-over';
  };
  const mk = (n, speed, size, seed) => { const R = svRng(seed); return { speed, items: Array.from({ length: n }, () => ({ x: R(), y: R(), s: size * (.5 + R() * .9), a: .35 + R() * .65, p: R() * 6.28, f: .4 + R() * 1.3, warm: R() < .18 })) }; };
  const init = () => { layers = [mk(130, 2.5, 1, 3), mk(80, 5, 1.5, 4), mk(34, 10, 2.1, 5)]; build(); };
  init();
  return {
    resize(w, h) { W = w; H = h; init(); },
    frame(ctx, t, dt) {
      ctx.fillStyle = svLinear(ctx, 0, 0, 0, H, [[0, '#04050c'], [.55, '#060716'], [1, '#02030a']]); ctx.fillRect(0, 0, W, H);
      svGlow(ctx, W * .5, H * .5, Math.max(W, H) * .6, '#2B2A78', .22);
      ctx.save(); ctx.translate(W * .5, H * .5); ctx.rotate(-.42); ctx.scale(1, .56); ctx.rotate(t * .014);
      ctx.globalAlpha = .92; const k = Math.max(W, H) * 1.05 / bw; ctx.scale(k, k); ctx.drawImage(bitmap, -bw / 2, -bw / 2); ctx.restore(); ctx.globalAlpha = 1;
      layers.forEach(L => L.items.forEach(s => {
        const x = ((s.x * W - t * L.speed) % W + W) % W, y = s.y * H, tw = .62 + .38 * Math.sin(t * s.f + s.p);
        ctx.fillStyle = s.warm ? `rgba(255,236,205,${s.a * tw})` : `rgba(226,230,255,${s.a * tw})`; ctx.beginPath(); ctx.arc(x, y, s.s * .7, 0, 6.283); ctx.fill();
        if (s.s > 2 && tw > .85) { ctx.fillStyle = `rgba(226,230,255,${.18 * tw})`; ctx.fillRect(x - s.s * 3, y - .4, s.s * 6, .8); ctx.fillRect(x - .4, y - s.s * 3, .8, s.s * 6); }
      }));
      nextShoot -= dt;
      if (nextShoot <= 0 && !shoot) { shoot = { x: W * (.15 + Math.random() * .6), y: H * (.05 + Math.random() * .35), life: 0, len: Math.min(W, H) * (.16 + Math.random() * .1), ang: .45 + Math.random() * .25 }; nextShoot = 9 + Math.random() * 9; }
      if (shoot) {
        shoot.life += dt; const k2 = shoot.life / 1.1, hx = shoot.x + Math.cos(shoot.ang) * shoot.len * 2.4 * k2, hy = shoot.y + Math.sin(shoot.ang) * shoot.len * 2.4 * k2;
        const tx = hx - Math.cos(shoot.ang) * shoot.len, ty = hy - Math.sin(shoot.ang) * shoot.len, a = Math.sin(svClamp(k2) * Math.PI);
        ctx.strokeStyle = svLinear(ctx, tx, ty, hx, hy, [[0, 'rgba(200,210,255,0)'], [1, `rgba(245,247,255,${.85 * a})`]]); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
        if (k2 >= 1) shoot = null;
      }
    }
  };
}

/* ---------- 2. Aurora: slow curtains of green and violet light over a still black lake ---------- */
function envAurora(W, H) {
  let stars, strips, ridge, water, cur, cctx;
  const strip = (stops) => { const c = svCanvas(2, 256), g = c.getContext('2d'); g.fillStyle = svLinear(g, 0, 0, 0, 256, stops); g.fillRect(0, 0, 2, 256); return c; };
  const build = () => {
    const R = svRng(21); stars = Array.from({ length: 150 }, () => ({ x: R() * W, y: R() * H * .62, s: .4 + R() * 1.0, p: R() * 6.28, f: .3 + R() * 1.1, a: .25 + R() * .6 }));
    strips = [
      { img: strip([[0, 'rgba(120,90,255,0)'], [.35, 'rgba(120,100,255,.10)'], [.7, 'rgba(70,235,170,.5)'], [.93, 'rgba(120,255,200,.9)'], [1, 'rgba(120,255,200,0)']]), w1: svWave(31), w2: svWave(32), sp: .05, amp: .36, y: .62, ph: 0 },
      { img: strip([[0, 'rgba(90,120,255,0)'], [.45, 'rgba(100,130,255,.12)'], [.8, 'rgba(60,200,200,.42)'], [.93, 'rgba(110,235,220,.75)'], [1, 'rgba(110,235,220,0)']]), w1: svWave(41), w2: svWave(42), sp: .035, amp: .28, y: .66, ph: 2 },
      { img: strip([[0, 'rgba(160,110,255,0)'], [.5, 'rgba(150,110,255,.14)'], [.93, 'rgba(190,150,255,.48)'], [1, 'rgba(190,150,255,0)']]), w1: svWave(51), w2: svWave(52), sp: .027, amp: .22, y: .70, ph: 4 }];
    const hz = H * .76; ridge = svCanvas(W, H); const g = ridge.getContext('2d');
    const w = svWave(61, 6), w2 = svWave(62, 7);
    g.fillStyle = '#03090d'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 3) g.lineTo(x, hz - w(x / W * 5) * H * .07 - 4); g.lineTo(W, H); g.fill();
    g.fillStyle = '#010507'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 2) { const tr = Math.abs(Math.sin(x * .9)) * 4 + (w2(x / W * 9) > .55 ? 8 : 0); g.lineTo(x, hz + H * .02 - w2(x / W * 3) * H * .03 - tr); } g.lineTo(W, H); g.fill();
    water = hz + H * .045; cur = svCanvas(Math.ceil(W / 3), Math.ceil(H / 3)); cctx = cur.getContext('2d');
  };
  build();
  const curtains = t => {
    const g = cctx, w = cur.width, h = cur.height; g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    strips.forEach((L, li) => {
      const step = 2, base = h * L.y;
      for (let x = 0; x < w; x += step) {
        const u = x / w, n1 = L.w1(u * 3.2 + t * L.sp + L.ph), n2 = L.w2(u * 7 - t * L.sp * 1.6 + L.ph);
        const hgt = h * L.amp * (.25 + n1 * .95) * (.55 + n2 * .6), off = Math.sin(u * 5 + t * .18 + L.ph) * h * .03;
        g.globalAlpha = svSmooth(0, .15, u) * svSmooth(1, .85, u) * (.45 + .55 * n2) * (.8 - li * .12);
        g.drawImage(L.img, 0, 0, 2, 256, x, base + off - hgt, step, hgt);
      }
    });
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  };
  return {
    resize(w, h) { W = w; H = h; build(); },
    frame(ctx, t) {
      ctx.fillStyle = svLinear(ctx, 0, 0, 0, H, [[0, '#010309'], [.5, '#03101a'], [.76, '#06202a'], [1, '#02080d']]); ctx.fillRect(0, 0, W, H);
      stars.forEach(s => { const tw = .6 + .4 * Math.sin(t * s.f + s.p); ctx.fillStyle = `rgba(225,240,255,${s.a * tw * .8})`; ctx.fillRect(s.x, s.y, s.s, s.s); });
      curtains(t); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(cur, 0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(ridge, 0, 0, W, H);
      ctx.save(); ctx.beginPath(); ctx.rect(0, water, W, H - water); ctx.clip();
      ctx.fillStyle = svLinear(ctx, 0, water, 0, H, [[0, '#04141a'], [1, '#010507']]); ctx.fillRect(0, water, W, H - water);
      ctx.globalAlpha = .45; ctx.globalCompositeOperation = 'lighter'; ctx.translate(0, water * 2); ctx.scale(1, -1); ctx.drawImage(cur, 0, 0, W, H); ctx.restore();
      ctx.fillStyle = svLinear(ctx, 0, water, 0, H, [[0, 'rgba(1,5,7,.1)'], [.5, 'rgba(1,5,7,.6)'], [1, 'rgba(1,5,7,.92)']]); ctx.fillRect(0, water, W, H - water);
    }
  };
}

/* ---------- 3. Cyberpunk: a rain-soaked skyline at dusk, haze and a few quiet signs ---------- */
function envCyber(W, H) {
  let sky, layers, rain, cars, signs, flyT = 4;
  const build = () => {
    const R = svRng(71); sky = svCanvas(W, H); let g = sky.getContext('2d');
    g.fillStyle = svLinear(g, 0, 0, 0, H, [[0, '#07050f'], [.45, '#140b24'], [.74, '#3a1a3a'], [.86, '#6a2e3a'], [1, '#14080f']]); g.fillRect(0, 0, W, H); svGlow(g, W * .62, H * .78, W * .55, '#ff7a45', .22);
    const mkLayer = (n, minW, maxW, minH, maxH, col, lit, speed, haze) => {
      const LW = W * 2, c = svCanvas(LW, H), q = c.getContext('2d'); let x = -20; const wins = [];
      q.fillStyle = col;
      while (x < LW) {
        const bw = minW + R() * (maxW - minW), bh = H * (minH + R() * (maxH - minH)), by = H * .9 - bh;
        q.fillStyle = col; q.fillRect(x, by, bw, H - by);
        if (R() < .35) q.fillRect(x + bw * .3, by - H * .03 - R() * H * .04, bw * .08, H * .06);        // antenna
        if (R() < .3) { q.fillRect(x + bw * .12, by - 6, bw * .76, 6); }
        if (lit) for (let wy = by + 10; wy < H * .88; wy += 9) for (let wx = x + 6; wx < x + bw - 6; wx += 7) if (R() < lit) { const k = R(); q.fillStyle = k < .62 ? 'rgba(255,184,100,.55)' : k < .88 ? 'rgba(120,210,255,.42)' : 'rgba(255,110,170,.4)'; q.fillRect(wx, wy, 2.2, 3.2); wins.push(wx); }
        x += bw + R() * 4;
      }
      // haze: lighten the lower part of far layers into the glow
      if (haze) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = svLinear(q, 0, H * .3, 0, H * .9, [[0, 'rgba(60,30,70,0)'], [1, `rgba(120,50,70,${haze})`]]); q.fillRect(0, 0, LW, H); q.globalCompositeOperation = 'source-over'; }
      return { c, speed, LW };
    };
    layers = [mkLayer(0, 36, 80, .30, .70, '#2a1a46', .04, 5, .5), mkLayer(0, 34, 84, .22, .56, '#150c28', .12, 11, .28), mkLayer(0, 56, 130, .12, .42, '#06040d', .10, 22, 0)];
    signs = Array.from({ length: 4 }, (_, i) => ({ x: W * (.12 + i * .25 + R() * .1), y: H * (.38 + R() * .2), h: H * (.08 + R() * .08), col: ['#ff5fa8', '#5fd7ff', '#ffb35c', '#8f86ff'][i], p: R() * 6.28 }));
    rain = Array.from({ length: Math.round(W * H / 5200) }, () => ({ x: R() * W, y: R() * H, l: 10 + R() * 22, v: 700 + R() * 500, a: .1 + R() * .2 }));
    cars = [];
  };
  build();
  return {
    resize(w, h) { W = w; H = h; build(); },
    frame(ctx, t, dt) {
      ctx.drawImage(sky, 0, 0);
      layers.forEach((L, i) => {
        const x = -((t * L.speed) % (L.LW / 2)); ctx.drawImage(L.c, x, 0); ctx.drawImage(L.c, x + L.LW, 0);
        if (i === 1) {
          signs.forEach(s => { const a = .5 + .22 * Math.sin(t * .8 + s.p); ctx.save(); ctx.globalCompositeOperation = 'lighter'; svGlow(ctx, s.x, s.y + s.h / 2, s.h * 1.4, s.col, .16 * a); ctx.fillStyle = svRgb(s.col, .55 * a); ctx.fillRect(s.x - 1.5, s.y, 3, s.h); ctx.restore(); });
          ctx.fillStyle = 'rgba(70,30,60,.12)'; ctx.fillRect(0, H * .55, W, H * .35);
        }
      });
      // flying car: a slow pair of lights with a short smear
      flyT -= dt; if (flyT <= 0) { cars.push({ x: Math.random() < .5 ? -30 : W + 30, y: H * (.3 + Math.random() * .25), v: 0 }); cars[cars.length - 1].v = (cars[cars.length - 1].x < 0 ? 1 : -1) * (60 + Math.random() * 50); flyT = 12 + Math.random() * 12; }
      cars = cars.filter(c => c.x > -80 && c.x < W + 80);
      cars.forEach(c => { c.x += c.v * dt; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = svLinear(ctx, c.x, 0, c.x - Math.sign(c.v) * 50, 0, [[0, 'rgba(255,230,200,.9)'], [1, 'rgba(255,120,80,0)']]); ctx.fillRect(Math.min(c.x, c.x - Math.sign(c.v) * 50), c.y, 50, 1.6); svGlow(ctx, c.x, c.y, 14, '#ffd9b0', .35); ctx.restore(); });
      // wet street glow and fog
      ctx.fillStyle = svLinear(ctx, 0, H * .8, 0, H, [[0, 'rgba(255,120,90,0)'], [.35, 'rgba(255,120,90,.12)'], [1, 'rgba(8,4,14,.94)']]); ctx.fillRect(0, H * .8, W, H * .2);
      const fx = Math.sin(t * .03) * W * .2; ctx.fillStyle = svLinear(ctx, fx, 0, fx + W, 0, [[0, 'rgba(90,50,110,0)'], [.5, 'rgba(120,60,110,.10)'], [1, 'rgba(90,50,110,0)']]); ctx.fillRect(0, H * .5, W, H * .4);
      ctx.strokeStyle = 'rgba(190,205,235,1)'; ctx.lineWidth = 1; ctx.lineCap = 'round';
      rain.forEach(r => { r.y += r.v * dt; r.x -= r.v * dt * .12; if (r.y > H) { r.y = -r.l; r.x = Math.random() * (W + 60); } ctx.globalAlpha = r.a; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + r.l * .12, r.y - r.l); ctx.stroke(); });
      ctx.globalAlpha = 1;
    }
  };
}

/* ---------- 4. Liquid Chrome: a pool of mirrored metal, shaded per pixel at low resolution ---------- */
function envChrome(W, H) {
  let lw, lh, buf, bctx, img, field, hmap, ramp;
  const blobs = Array.from({ length: 6 }, (_, i) => { const R = svRng(90 + i); return { fx: .035 + R() * .05, fy: .03 + R() * .05, px: R() * 6.28, py: R() * 6.28, ax: .26 + R() * .2, ay: .2 + R() * .18, r: .16 + R() * .08 }; });
  const stops = [[0, '#05070e'], [.2, '#10162a'], [.34, '#7f8bab'], [.42, '#ffffff'], [.48, '#2a3350'], [.6, '#0b1022'], [.72, '#9aa6c4'], [.8, '#e9eefb'], [.9, '#1a2138'], [1, '#080b16']];
  const build = () => {
    const sc = Math.max(3, Math.round(Math.max(W, H) / 280)); lw = Math.ceil(W / sc) + 2; lh = Math.ceil(H / sc) + 2;
    buf = svCanvas(lw, lh); bctx = buf.getContext('2d'); img = bctx.createImageData(lw, lh); field = new Float32Array(lw * lh); hmap = new Float32Array(lw * lh);
    const rc = svCanvas(256, 1), rg = rc.getContext('2d'); rg.fillStyle = svLinear(rg, 0, 0, 256, 0, stops); rg.fillRect(0, 0, 256, 1); ramp = rg.getImageData(0, 0, 256, 1).data;
  };
  build();
  return {
    resize(w, h) { W = w; H = h; build(); },
    frame(ctx, t) {
      const S = Math.min(lw, lh), pos = blobs.map(b => ({ x: lw * .5 + Math.sin(t * b.fx * 6.28 + b.px) * lw * b.ax, y: lh * .5 + Math.cos(t * b.fy * 6.28 + b.py) * lh * b.ay, r: b.r * S }));
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { let f = 0; for (let i = 0; i < pos.length; i++) { const p = pos[i], dx = x - p.x, dy = y - p.y; f += p.r * p.r / (dx * dx + dy * dy + 1); } const i = y * lw + x; field[i] = f; hmap[i] = 1 - Math.exp(-f * 1.2); }
      const d = img.data, K = S * .34;
      for (let y = 2; y < lh - 2; y++) for (let x = 2; x < lw - 2; x++) {
        const i = y * lw + x, o = i * 4, f = field[i], a = svSmooth(.93, 1.03, f);
        const gx = (hmap[i + 2] - hmap[i - 2] + hmap[i + 1] - hmap[i - 1]) * K, gy = (hmap[i + 2 * lw] - hmap[i - 2 * lw] + hmap[i + lw] - hmap[i - lw]) * K;
        const m = Math.sqrt(gx * gx + gy * gy + 1), nx = -gx / m, ny = -gy / m, nz = 1 / m;
        const u = svClamp(.5 + ny * .5 + nx * .22 + Math.sin(t * .07) * .03), idx = ((u * 255) | 0) * 4, lift = 1 + (1 - nz) * .25;
        const vx = x / lw - .5, vy = y / lh - .5, bg = 9 * (1 - (vx * vx + vy * vy) * 1.2);
        d[o] = svMix(bg * .9, Math.min(255, ramp[idx] * lift), a); d[o + 1] = svMix(bg, Math.min(255, ramp[idx + 1] * lift), a); d[o + 2] = svMix(bg * 1.5 + 4, Math.min(255, ramp[idx + 2] * lift), a); d[o + 3] = 255;
      }
      bctx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(buf, 0, 0, lw, lh, -1, -1, W * lw / (lw - 2) + 2, H * lh / (lh - 2) + 2);
    }
  };
}

/* ---------- 5. Dreamscape: a Japanese night, a pale moon over misty mountains, a torii in still water ---------- */
function envDream(W, H) {
  let back, mist, petals, lanterns, hz;
  const build = () => {
    const R = svRng(131); hz = H * .74; back = svCanvas(W, H); const g = back.getContext('2d');
    g.fillStyle = svLinear(g, 0, 0, 0, hz, [[0, '#070b24'], [.5, '#1b1a46'], [.82, '#4c3868'], [1, '#a76f86']]); g.fillRect(0, 0, W, hz);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(235,235,255,${.15 + R() * .5})`; g.fillRect(R() * W, R() * hz * .6, .6 + R(), .6 + R()); }
    const mx = W * (W > H ? .72 : .66), my = hz * .34, mr = Math.min(W, H) * (W > H ? .095 : .12);
    svGlow(g, mx, my, mr * 6, '#d9c8ff', .22); svGlow(g, mx, my, mr * 2.6, '#f3ecff', .22);
    g.fillStyle = '#F6F0E2'; g.beginPath(); g.arc(mx, my, mr, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(190,175,160,.28)'; [[-.3, -.2, .26], [.25, .15, .2], [-.1, .35, .16], [.34, -.28, .12]].forEach(([a, b, c]) => { g.beginPath(); g.arc(mx + a * mr, my + b * mr, c * mr, 0, 6.283); g.fill(); });
    // mountains, back to front
    const cols = ['#4a3d72', '#352d5e', '#231f48', '#14122e'], hs = [.30, .24, .17, .10];
    cols.forEach((col, i) => { const w = svWave(140 + i, 6); g.fillStyle = col; g.beginPath(); g.moveTo(0, hz + 2); for (let x = 0; x <= W; x += 3) g.lineTo(x, hz - H * hs[i] * (.25 + .75 * Math.pow(w(x / W * (3 + i * 1.6)), 1.4))); g.lineTo(W, hz + 2); g.fill();
      g.fillStyle = svLinear(g, 0, hz - H * .3, 0, hz, [[0, 'rgba(160,120,160,0)'], [1, `rgba(160,120,170,${.2 - i * .04})`]]); g.fillRect(0, hz - H * .3, W, H * .3); });
    mist = svCanvas(W, H * .2); const m = mist.getContext('2d'); for (let i = 0; i < 9; i++) { const x = R() * W, y = H * .1 + R() * H * .08; const gr = m.createRadialGradient(x, y, 0, x, y, W * .22); gr.addColorStop(0, 'rgba(200,170,200,.20)'); gr.addColorStop(1, 'rgba(200,170,200,0)'); m.save(); m.translate(0, 0); m.scale(1, .22); m.fillStyle = gr; m.fillRect(x - W * .3, (y - W * .3) / .22, W * .6, W * .6 / .22); m.restore(); }
    // island with a torii gate, drawn as a silhouette
    const ix = W * (W > H ? .3 : .34), iy = hz, ts = Math.min(W, H) * (W > H ? .15 : .12); g.fillStyle = '#0a0818';
    g.beginPath(); g.ellipse(ix, iy + 2, ts * 1.15, ts * .17, 0, Math.PI, 0); g.fill();
    const post = ts * .075, gw = ts * .62, gh = ts; g.fillRect(ix - gw, iy - gh, post, gh); g.fillRect(ix + gw - post, iy - gh, post, gh);
    g.fillRect(ix - gw - post * .4, iy - gh * .78, (gw + post * .4) * 2, post * .75);                        // nuki
    g.beginPath(); g.moveTo(ix - gw * 1.5, iy - gh * 1.02); g.quadraticCurveTo(ix, iy - gh * 1.14, ix + gw * 1.5, iy - gh * 1.02); g.lineTo(ix + gw * 1.42, iy - gh * .93); g.quadraticCurveTo(ix, iy - gh * 1.05, ix - gw * 1.42, iy - gh * .93); g.fill();    // kasagi
    g.fillRect(ix - gw * 1.18, iy - gh * .93, gw * 2.36, post * .9);                                          // shimagi
    g.fillStyle = 'rgba(210,90,90,.22)'; g.fillRect(ix - gw, iy - gh, post * .3, gh); g.fillRect(ix + gw - post, iy - gh, post * .3, gh);                // faint lantern-light rim
    // pines on the island
    for (let i = 0; i < 4; i++) { const px = ix + (i - 1.5) * ts * .5, ph = ts * (.4 + R() * .3); g.beginPath(); g.moveTo(px, iy - ph); g.lineTo(px - ts * .14, iy); g.lineTo(px + ts * .14, iy); g.fill(); }
    // still water, with the world reflected, smeared and darkened
    g.save(); g.beginPath(); g.rect(0, hz, W, H - hz); g.clip(); g.translate(0, hz * 2); g.scale(1, -1); g.globalAlpha = .55; g.drawImage(back, 0, 0); g.restore();
    g.fillStyle = svLinear(g, 0, hz, 0, H, [[0, 'rgba(25,20,60,.35)'], [1, 'rgba(6,5,18,.9)']]); g.fillRect(0, hz, W, H - hz);
    petals = Array.from({ length: 36 }, () => ({ x: R() * W, y: R() * H, s: 2 + R() * 3, v: 10 + R() * 18, sw: 10 + R() * 30, p: R() * 6.28, r: R() * 6.28, rv: (R() - .5) * 1.4 }));
    lanterns = Array.from({ length: 9 }, () => ({ x: R() * W, y: H * (.2 + R() * .8), v: 5 + R() * 7, s: 5 + R() * 5, p: R() * 6.28 }));
  };
  build();
  return {
    resize(w, h) { W = w; H = h; build(); },
    frame(ctx, t, dt) {
      ctx.drawImage(back, 0, 0);
      ctx.globalAlpha = .9; const mx = Math.sin(t * .02) * W * .08; ctx.drawImage(mist, mx - W * .1, hz - H * .22, W * 1.2, H * .2); ctx.drawImage(mist, -mx - W * .2, hz - H * .12, W * 1.2, H * .16); ctx.globalAlpha = 1;
      // moon glints on the water
      ctx.fillStyle = 'rgba(246,240,226,.5)'; for (let i = 0; i < 14; i++) { const y = hz + 6 + i * (H - hz) / 15, w = (8 + i * 4) * (.6 + .4 * Math.sin(t * .8 + i * 1.7)); ctx.globalAlpha = .1 + .22 * Math.abs(Math.sin(t * .6 + i)); ctx.fillRect(W * (W > H ? .72 : .66) - w / 2 + Math.sin(t * .3 + i) * 6, y, w, 1); }
      ctx.globalAlpha = 1;
      lanterns.forEach(l => { l.y -= l.v * dt; l.x += Math.sin(t * .4 + l.p) * dt * 6; if (l.y < -20) { l.y = H * .85; l.x = Math.random() * W; } const f = svSmooth(-20, H * .2, l.y) * svSmooth(H * .9, H * .7, l.y) * (.8 + .2 * Math.sin(t * 3 + l.p));
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; svGlow(ctx, l.x, l.y, l.s * 5, '#ffb35c', .22 * f); ctx.fillStyle = `rgba(255,214,150,${.85 * f})`; ctx.fillRect(l.x - l.s * .35, l.y - l.s * .5, l.s * .7, l.s); ctx.restore(); });
      petals.forEach(p => { p.y += p.v * dt; p.x += Math.sin(t * .5 + p.p) * dt * p.sw * .5 + dt * 6; p.r += p.rv * dt; if (p.y > hz + 8) { p.y = -8; p.x = Math.random() * W; } if (p.x > W + 10) p.x = -10;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = 'rgba(248,200,214,.75)'; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * .55, 0, 0, 6.283); ctx.fill(); ctx.restore(); });
    }
  };
}

/* ---------- 6. Energy: filaments of light following a slow, invisible current ---------- */
function envEnergy(W, H) {
  let buf, bctx, parts, rings = [], nextRing = 0;
  const N = () => Math.round(Math.min(1400, Math.max(500, W * H / 1500)));
  const ang = (x, y, t) => (Math.sin(x * .0036 + t * .17) + Math.cos(y * .0042 - t * .13) + Math.sin((x + y) * .0024 + t * .09) * 1.2) * 1.6;
  const build = () => { buf = svCanvas(W, H); bctx = buf.getContext('2d'); parts = Array.from({ length: N() }, () => ({ x: Math.random() * W, y: Math.random() * H, a: Math.random(), life: Math.random() * 6 })); };
  build();
  const C1 = svHex('#8A55FC'), C2 = svHex('#4DA8FE');
  return {
    resize(w, h) { W = w; H = h; build(); },
    frame(ctx, t, dt) {
      const g = bctx; g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter'; g.lineWidth = 1.25; g.lineCap = 'round';
      parts.forEach(p => {
        const a = ang(p.x, p.y, t), sp = 46 + 30 * Math.sin(a * 1.7 + t * .3) , nx = p.x + Math.cos(a) * sp * dt, ny = p.y + Math.sin(a) * sp * dt;
        const k = .5 + .5 * Math.sin(a * .9 + p.a * 6.28), r = svMix(C1[0], C2[0], k) | 0, gg = svMix(C1[1], C2[1], k) | 0, b = svMix(C1[2], C2[2], k) | 0, al = .6 * Math.sin(svClamp(p.life / 6) * Math.PI);
        g.strokeStyle = p.a > .965 ? `rgba(255,255,255,${al * 1.7})` : `rgba(${r},${gg},${b},${al})`; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(nx, ny); g.stroke();
        p.x = nx; p.y = ny; p.life += dt; if (p.life > 6 || nx < -10 || nx > W + 10 || ny < -10 || ny > H + 10) { p.x = Math.random() * W; p.y = Math.random() * H; p.life = 0; }
      });
      g.globalCompositeOperation = 'source-over';
      nextRing -= dt; if (nextRing <= 0) { rings.push({ t0: t }); nextRing = 5.5; }
      ctx.fillStyle = '#050611'; ctx.fillRect(0, 0, W, H); ctx.drawImage(buf, 0, 0);
      const cx = W * .5, cy = H * .5, R0 = Math.min(W, H);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; svGlow(ctx, cx, cy, R0 * .5, '#6A55F0', .11 + .03 * Math.sin(t * .8));
      rings = rings.filter(r => t - r.t0 < 9); rings.forEach(r => { const k = (t - r.t0) / 9, a = Math.sin(k * Math.PI) * .22; ctx.strokeStyle = `rgba(150,170,255,${a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R0 * (.05 + k * .62), 0, 6.283); ctx.stroke(); });
      ctx.restore();
    }
  };
}


/* ---------- basic colours (free): a calm field of colour with a slow drift of light ---------- */
function envColor(base, a, b) {
  const B = svHex(base), A = svHex(a), C = svHex(b); const rgb = (c, al) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${al})`;
  return function (W, H) {
    return {
      resize(w, h) { W = w; H = h; },
      frame(ctx, t) {
        const R = Math.max(W, H);
        ctx.fillStyle = rgb(B, 1); ctx.fillRect(0, 0, W, H);
        const blob = (x, y, r, c, al) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(c, al)); g.addColorStop(1, rgb(c, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
        blob(W * (.28 + .12 * Math.sin(t * .11)), H * (.3 + .1 * Math.cos(t * .09)), R * .62, A, .75);
        blob(W * (.74 + .1 * Math.cos(t * .08)), H * (.72 + .1 * Math.sin(t * .1)), R * .6, C, .7);
        blob(W * (.5 + .2 * Math.sin(t * .06 + 2)), H * (.5 + .15 * Math.cos(t * .07)), R * .4, A, .22);
        const v = ctx.createRadialGradient(W / 2, H / 2, R * .3, W / 2, H / 2, R * .85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      }
    };
  };
}

const SV_ENVS = [
  { id: 'c-ink', name: 'Graphite', note: 'Calm charcoal', tier: 'free', create: envColor('#101114', '#3A3D4A', '#23252E') },
  { id: 'c-violet', name: 'Violet', note: 'Owestar violet', tier: 'free', create: envColor('#150F2E', '#6A45F0', '#3D2A9C') },
  { id: 'c-ocean', name: 'Ocean', note: 'Deep calm blue', tier: 'free', create: envColor('#071A33', '#2A7FE0', '#1B4FA0') },
  { id: 'c-forest', name: 'Forest', note: 'Quiet green', tier: 'free', create: envColor('#08170F', '#2E9A62', '#1B6B45') },
  { id: 'c-ember', name: 'Ember', note: 'Warm amber glow', tier: 'free', create: envColor('#1C0E08', '#E0702A', '#A8431D') },
  { id: 'galaxy', tier: 'max', name: 'Galaxy', note: 'A slow spiral turning in deep space', create: envGalaxy },
  { id: 'aurora', tier: 'max', name: 'Aurora', note: 'Curtains of green and violet over a still lake', create: envAurora },
  { id: 'cyber', tier: 'max', name: 'Modern', note: 'A rain-soaked skyline at dusk', create: envCyber },
  { id: 'chrome', tier: 'max', name: 'Liquid Chrome', note: 'A pool of mirrored metal', create: envChrome },
  { id: 'dream', tier: 'pro', name: 'Dreamscape', note: 'A Japanese night, moon and mist', create: envDream },
  { id: 'energy', tier: 'max', name: 'Energy', note: 'Light following a slow current', create: envEnergy }
];
