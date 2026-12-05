/* Phone builds only: notifications appear as real-looking banners on the phone (iOS Liquid Glass or Android
   heads-up), and a Simulate button plays a realistic run of them. Tap a banner to open what it's about. */
(function () {
  var IOS = window.__PLAT === 'ios';
  function host() { return document.body; }
  function stack() { var h = host(), s = h.querySelector('.pn-stack'); if (!s) { s = document.createElement('div'); s.className = 'pn-stack full' + (IOS ? ' ios' : ' and'); h.appendChild(s); } return s; }
  var ICON = '<span class="pn-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5v15M5.5 8.25l13 7.5M5.5 15.75l13-7.5" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/></svg></span>';
  window.phoneBanner = function (title, body, routeTo) {
    var s = stack(), el = document.createElement('div');
    el.className = 'pn'; el.setAttribute('role', 'alert');
    el.innerHTML = IOS
      ? ICON + '<div class="pn-t"><div class="pn-h"><b>' + esc(title) + '</b><span>now</span></div><div class="pn-b">' + esc(body) + '</div></div>'
      : '<div class="pn-hd">' + ICON + '<span>owestar</span><span>• now</span><span class="pn-x">⌄</span></div><div class="pn-t"><b>' + esc(title) + '</b><div class="pn-b">' + esc(body) + '</div></div>';
    s.prepend(el);
    while (s.children.length > 3) s.lastChild.remove();
    if (typeof haptic === 'function') haptic('soft');
    var y0 = null, gone = false;
    function dismiss() { if (gone) return; gone = true; el.classList.add('out'); setTimeout(function () { el.remove(); }, 380); }
    el.addEventListener('pointerdown', function (e) { y0 = e.clientY; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', function (e) { if (y0 == null) return; var d = Math.min(0, e.clientY - y0); el.style.transform = 'translateY(' + d + 'px)'; el.style.opacity = 1 + d / 120; });
    el.addEventListener('pointerup', function (e) {
      var d = y0 == null ? 0 : e.clientY - y0; y0 = null;
      if (d < -30) return dismiss();
      el.style.transform = ''; el.style.opacity = '';
      if (Math.abs(d) < 6) { if (typeof SAVER !== 'undefined' && SAVER) stopSaver(); if (routeTo) { modal = null; sheet = null; go(routeTo); } dismiss(); }
    });
    setTimeout(dismiss, 6500);
  };
  // Everything the app would notify about goes to the banner.
  notify = function (title, body, routeTo, tag, force) {
    var n = S.settings.notify; if (!n.on && !force) return;
    if (typeof quietNow === 'function' && quietNow() && !force) return;
    phoneBanner(title, body, routeTo);
  };
  enableNotifications = function () { var n = S.settings.notify; n.on = true; n.asked = true; save(); modal = null; render(); setTimeout(function () { phoneBanner('Notifications are on', 'We’ll tell you about bills, payments and messages. Quiet hours are in Settings.', { v: 'settings' }); }, 400); };

  // A realistic run of notifications built from the data in the app.
  var simUntil = 0;
  window.simulateNotes = function () {
    if (Date.now() < simUntil) return; simUntil = Date.now() + 14500;
    var g = S.groups[0], g2 = S.groups[1] || g, mem = g ? g.members.filter(function (m) { return m.id !== me(g); }) : [], a = (mem[0] || { name: 'Sam' }).name, b = (mem[1] || mem[0] || { name: 'Alex' }).name;
    var cur = g ? g.cur : '$', M = function (c) { return formatMoney(c, cur); };
    var owed = S.friends.map(function (f) { return [f, friendBal(f)]; }).filter(function (x) { return x[1].net > 0; })[0];
    var chat = (S.chats || []).find(function (c) { return c.gid === (g && g.id); }) || (S.chats || [])[0];
    var nudge = owed ? [VOICE.owedTitle(owed[0].name, M(owed[1].net)), VOICE.owedBody(owed[0].name, M(owed[1].net), 0), { v: 'friend', f: owed[0].id }] : [VOICE.owedTitle(a, M(3810)), VOICE.owedBody(a, M(3810), 0), { v: 'owe' }];
    var bill = [VOICE.billTitle('Rent', 1), VOICE.billBody(M(80000), g2.name, 1, true), { v: 'rent' }];
    var bud = VOICE.budget80(g ? g.name : 'Lake trip', M(8400), 4);
    var seq = [
      [g ? g.name : 'Lake trip', a + ' added “Tacos at La Brisa”. Your share is ' + M(1450) + '. Delicious, and already split.', g ? { v: 'group', g: g.id } : { v: 'home' }],
      nudge,
      [chat ? chat.name : (g ? g.name : 'Group chat'), b + ': are we still on for Friday? 🍕', chat ? { v: 'chat', c: chat.id } : { v: 'chat' }],
      bill,
      [bud[0], bud[1], g ? { v: 'group', g: g.id } : { v: 'home' }],
      VOICE.confirmed(b, M(4000)).concat([{ v: 'owe' }]),
    ];
    seq.forEach(function (x, i) { setTimeout(function () { phoneBanner(x[0], x[1], x[2]); }, 400 + i * 2300); });
  };
  var css = document.createElement('style');
  css.textContent = [
    '.pn-stack{position:absolute;left:10px;right:10px;top:10px;z-index:10001;display:flex;flex-direction:column;gap:8px;pointer-events:none}',
    '.pn-stack.full{position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:8px;right:8px}',
    '.pn{pointer-events:auto;touch-action:none;cursor:pointer;user-select:none;animation:pnin .55s cubic-bezier(.2,1.3,.4,1) both;transition:transform .3s,opacity .3s}',
    '.pn.out{transform:translateY(-130%)!important;opacity:0!important}',
    '@keyframes pnin{from{transform:translateY(-130%) scale(.96);opacity:0}}',
    '.pn-ic{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:10px;background:linear-gradient(145deg,#7B61D9,#5E43C8);box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}.pn-ic svg{width:62%;height:62%;display:block}',
    '.ios .pn{display:flex;gap:10px;align-items:center;padding:11px 14px 12px 11px;border-radius:22px;background:rgba(246,244,250,.72);backdrop-filter:blur(28px) saturate(190%);-webkit-backdrop-filter:blur(28px) saturate(190%);border:1px solid rgba(255,255,255,.65);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 10px 30px rgba(30,20,50,.18);color:#1d1b22;font:14px/1.3 "DM Sans",system-ui}',
    '.ios .pn-t{flex:1;min-width:0}.ios .pn-h{display:flex;gap:8px;align-items:baseline}.ios .pn-h b{flex:1;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ios .pn-h span{font-size:12.5px;color:rgba(29,27,34,.5)}',
    '.ios .pn-b{color:rgba(29,27,34,.86);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '@media (prefers-color-scheme:dark){.ios .pn{background:rgba(40,36,48,.72);border-color:rgba(255,255,255,.12);color:#f3f0f8;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 10px 30px rgba(0,0,0,.4)}.ios .pn-h span,.ios .pn-b{color:rgba(243,240,248,.7)}}',
    '.and .pn{padding:12px 16px 14px;border-radius:24px;background:#F4EFF8;color:#1d1b20;box-shadow:0 6px 20px rgba(0,0,0,.18),0 1px 3px rgba(0,0,0,.12);font:14px/1.35 "DM Sans",Roboto,system-ui}',
    '.and .pn-hd{display:flex;gap:6px;align-items:center;font-size:12px;line-height:20px;color:#6a5f74;margin-bottom:6px}.and .pn-hd .pn-ic{width:20px;height:20px;border-radius:50%}.and .pn-hd span:first-of-type{color:#7A5EAB;font-weight:600}.and .pn-x{margin-left:auto;font-size:15px}',
    '.and .pn-t b{display:block;font-weight:650;margin-bottom:2px}.and .pn-b{color:#49454f}',
    '@media (prefers-color-scheme:dark){.and .pn{background:#2B2632;color:#ece6f0}.and .pn-b{color:#cac4d0}}',
    '.simbtn{margin-left:8px}'
  ].join('\n');
  document.head.appendChild(css);
  // Show off once, a few seconds after the app opens (in the frame preview only).
  // The made-up notifications now play only inside the demo (demo.js), never on their own.
})();
/* In the Claude artifact viewer, saving a file (backup, CSV, report, photo) goes through the viewer's downloads. */
(function () {
  var C = null; try { C = window.claude || (window.parent !== window && window.parent.claude) || null; } catch (e) { C = null; }
  if (!C || !C.use) return;
  var orig = HTMLAnchorElement.prototype.click, dl = C.use('downloads');
  HTMLAnchorElement.prototype.click = function () {
    var a = this; if (!a.download) return orig.call(a);
    var href = a.href, name = a.download;
    Promise.resolve(dl).then(function (d) {
      if (!d) return orig.call(a);
      return fetch(href).then(function (r) { return r.blob(); }).then(function (blob) {
        return d.save({ filename: name, data: blob }).catch(function (e) {
          if (e && /type|data/i.test(String(e.message || e))) return blob.text().then(function (t) { return d.save({ filename: name, data: t }); });
          throw e;
        });
      }).then(function () { say('Saved ' + name); }, function () { say('Download cancelled'); });
    });
  };
})();
