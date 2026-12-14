/* Owestar website: "Open Owestar" and "Install" install the real app (its own window, its own icon) instead of opening a browser tab.
   - Browser can install it: the button asks right here, no new tab. Chrome opens the app window when it's done.
   - Already installed: the button launches the installed app through the web+owestar link.
   - Anything else (Safari, Firefox, iPhone): falls back to the normal link, which shows the install steps. */
(function () {
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var deferred = null, installed = false;
  try { if (!document.querySelector('link[rel=manifest]')) { var l = document.createElement('link'); l.rel = 'manifest'; l.href = '/site.webmanifest'; document.head.appendChild(l); } } catch (e) {}
  try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(function () {}); } catch (e) {}
  var isApp = function (a) { return /^(\.\/|\/)?app\/?(#install)?$/.test(a.getAttribute('href') || ''); };
  function label() {
    document.querySelectorAll('a').forEach(function (a) {
      if (!isApp(a)) return;
      a.dataset.installed = installed ? '1' : '';
      var t = a.textContent.trim();
      if (installed && /^Open Owestar$|^Open the web app$/.test(t)) a.textContent = 'Open the Owestar app';
      else if (!installed && deferred && /^Open Owestar$|^Open the web app$/.test(t)) a.textContent = 'Install the Owestar app';
    });
  }
  function note(msg, href) {
    var n = document.getElementById('owinst'); if (n) n.remove();
    n = document.createElement('div'); n.id = 'owinst'; n.setAttribute('role', 'status');
    n.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99999;background:#0E0E10;color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:12px 16px;font:500 14px/1.4 "DM Sans",system-ui,sans-serif;box-shadow:0 18px 40px -16px #000;max-width:min(92vw,420px);text-align:center';
    n.innerHTML = msg + (href ? ' <a href="' + href + '" style="color:#B7A6FF;font-weight:700;margin-left:6px">Open in this tab</a>' : '');
    document.body.appendChild(n); setTimeout(function () { if (n.parentNode) n.remove(); }, href ? 9000 : 5000);
  }
  function launch(href) {
    var gone = false, onHide = function () { gone = true; };
    addEventListener('blur', onHide); document.addEventListener('visibilitychange', onHide);
    location.href = 'web+owestar:open';
    setTimeout(function () { removeEventListener('blur', onHide); document.removeEventListener('visibilitychange', onHide); if (!gone) note('Opening the Owestar app… If nothing happened, your browser may be asking to allow it.', href); }, 2200);
  }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; label(); });
  addEventListener('appinstalled', function () { deferred = null; installed = true; try { localStorage.setItem('owestar.installed', '1'); } catch (e) {} label(); note('Owestar is installed. Look for it with your other apps.'); });
  try { if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(function (r) { if (r && r.length) { installed = true; label(); } }).catch(function () {}); } catch (e) {}
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a'); if (!a || !isApp(a) || standalone) return;
    var href = a.getAttribute('href').replace(/#install$/, '');
    if (installed) { e.preventDefault(); launch(href); return; }
    if (deferred) {
      e.preventDefault(); var d = deferred; deferred = null; label();
      d.prompt(); d.userChoice.then(function (c) { if (!c || c.outcome !== 'accepted') location.href = href; }).catch(function () { location.href = href; });
    }
  }, true);
  label();
})();
