/* Runs FIRST inside the phone shell (React Native WebView), before the app. Gives the web app what a browser
   normally gives it, wired to the real phone: saved data, notifications, downloads, links. */
(function () {
  var RN = window.ReactNativeWebView;
  // Inside the browser phone window (npm run phone): no native bridge, but the pretend phone still gives us its screen insets
  // and wants to know the page colour, so its status bar can turn light or dark like the real one.
  if (!RN) {
    if (window.__PLAT) {
      var fp = window.__PLAT, fi = window.__INSETS || { top: 0, bottom: 0, left: 0, right: 0 };
      document.documentElement.classList.add('plat-' + fp, 'framed');
      var fs = document.createElement('style');
      fs.textContent = 'html .screen{--sat:' + fi.top + 'px;--sab:' + fi.bottom + 'px;--sal:' + fi.left + 'px;--sar:' + fi.right + 'px}html,body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent}';
      (document.head || document.documentElement).appendChild(fs);
      var fl = '';
      setInterval(function () {
        try { var a = document.getElementById('app') || document.body, c = getComputedStyle(a).backgroundColor; if (c && c !== fl && !/, 0\)$/.test(c)) { fl = c; window.top.postMessage({ owestar: 'bg', color: c }, '*'); } } catch (e) {}
      }, 350);
    }
    return;
  }
  var post = function (o) { try { RN.postMessage(JSON.stringify(o)); } catch (e) {} };
  window.__NATIVE = true;
  // Which phone this is, and how much room the notch / home bar / status bar take (the phone tells us exactly).
  var plat = window.__PLAT || 'ios', ins = window.__INSETS || { top: 0, bottom: 0, left: 0, right: 0 };
  document.documentElement.classList.add('plat-' + plat);
  var st = document.createElement('style');
  st.textContent = 'html .screen{--sat:' + ins.top + 'px;--sab:' + ins.bottom + 'px;--sal:' + ins.left + 'px;--sar:' + ins.right + 'px}html,body{overscroll-behavior:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}';
  document.head ? document.head.appendChild(st) : document.documentElement.appendChild(st);
  // 1. Saved data: restore what the phone kept, and mirror every change back so nothing is ever lost.
  var saved = window.__NATIVE_LS || {};
  try { Object.keys(saved).forEach(function (k) { if (localStorage.getItem(k) == null) localStorage.setItem(k, saved[k]); }); } catch (e) {}
  var dirty = {}, timer = 0;
  function flush() { timer = 0; var d = dirty; dirty = {}; if (Object.keys(d).length) post({ t: 'ls', d: d }); }
  var mine = function (k) { return /^(owestar|splitbird)/.test(k); };
  var _set = Storage.prototype.setItem, _rem = Storage.prototype.removeItem, _clr = Storage.prototype.clear;
  Storage.prototype.setItem = function (k, v) { _set.apply(this, arguments); if (this === localStorage && mine(k)) { dirty[k] = String(v); if (!timer) timer = setTimeout(flush, 400); } };
  Storage.prototype.removeItem = function (k) { _rem.apply(this, arguments); if (this === localStorage && mine(k)) { dirty[k] = null; if (!timer) timer = setTimeout(flush, 400); } };
  Storage.prototype.clear = function () { var ks = []; for (var i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i)); _clr.apply(this, arguments); ks.forEach(function (k) { if (mine(k)) dirty[k] = null; }); flush(); };
  window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });

  // 2. Ask the phone for something and wait for the answer.
  var pending = {}, n = 0;
  window.__rpc = function (t, p) { return new Promise(function (res) { var id = ++n; pending[id] = res; post(Object.assign({ t: t, id: id }, p || {})); setTimeout(function () { if (pending[id]) { delete pending[id]; res(null); } }, 60000); }); };
  window.__rpcReply = function (id, v) { var r = pending[id]; if (r) { delete pending[id]; r(v); } };

  // 3. Notifications: the app's normal Notification code now shows real phone notifications.
  var shown = {};
  function Note(title, o) { o = o || {}; this.title = title; this.tag = o.tag; this.onclick = null; shown[o.tag || title] = this; post({ t: 'notify', title: String(title), body: String(o.body || ''), id: o.tag || String(Date.now()) }); }
  Note.prototype.close = function () {};
  Note.permission = (window.__NATIVE_PERMS && window.__NATIVE_PERMS.notifications) || 'default';
  Note.requestPermission = function () { return window.__rpc('perm', { k: 'notifications' }).then(function (v) { Note.permission = v === 'granted' ? 'granted' : v === 'denied' ? 'denied' : 'default'; return Note.permission; }); };
  window.Notification = Note;
  window.__nativeNoteTap = function (id) { var x = shown[id]; if (x && x.onclick) { try { x.onclick(); } catch (e) {} } };

  // 4. Links open in the phone's browser; downloads go to the share sheet (Save to Files, AirDrop, Mail).
  var _open = window.open;
  window.open = function (u) { if (u) post({ t: 'open', url: String(u) }); return null; };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (a.hasAttribute('download') && /^(blob:|data:)/.test(a.href)) { e.preventDefault(); sendFile(a.href, a.getAttribute('download')); return; }
    if (/^(https?:|mailto:|tel:)/.test(h) && (a.target === '_blank' || h.indexOf(location.origin) !== 0)) { e.preventDefault(); post({ t: 'open', url: a.href }); }
  }, true);
  var _aclick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.download && /^(blob:|data:)/.test(this.href)) { sendFile(this.href, this.download); return; } return _aclick.apply(this, arguments); };
  function sendFile(url, name) {
    fetch(url).then(function (r) { return r.blob(); }).then(function (b) {
      var fr = new FileReader(); fr.onload = function () { post({ t: 'save', name: name || 'owestar-file', mime: b.type, b64: String(fr.result).split(',')[1] || '' }); }; fr.readAsDataURL(b);
    }).catch(function () {});
  }
  navigator.share = function (d) { post({ t: 'share', title: (d && d.title) || '', message: [(d && d.text) || '', (d && d.url) || ''].filter(Boolean).join(' ') }); return Promise.resolve(); };
  navigator.canShare = function () { return true; };
  // 5. Tell the phone the page colour (status bar), and let the Android back button step back inside the app.
  var lastBg = '';
  setInterval(function () {
    try { var a = document.getElementById('app'), bg = getComputedStyle(a || document.body).backgroundColor; if (bg && bg !== lastBg && !/, 0\)$/.test(bg)) { lastBg = bg; var n = bg.match(/[0-9.]+/g).map(Number); post({ t: 'bg', color: bg, dark: (n[0] * .3 + n[1] * .59 + n[2] * .11) < 128 }); } } catch (e) {}
  }, 700);
})();
