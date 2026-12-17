// Permissions section (Settings > Permissions). The wording comes from config/permissions.config.json via perms.data.js,
// so it can be edited without touching code: edit the JSON, run `python3 desk/tools/sync_permissions.py`, rebuild.
const PERM_STATE = {};
async function permProbe() {
  try { PERM_STATE.notifications = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission; } catch (e) { PERM_STATE.notifications = 'unsupported'; }
  try { const q = await navigator.permissions.query({ name: 'camera' }); PERM_STATE.camera = q.state; } catch (e) { PERM_STATE.camera = 'ask'; }
}
function permBadge(k) {
  const s = PERM_STATE[k];
  if (k === 'internet') return '<span class="pbadge on">Always on</span>';
  if (s === 'granted') return '<span class="pbadge on">Allowed</span>';
  if (s === 'denied') return '<span class="pbadge off">Blocked</span>';
  if (s === 'unsupported') return '<span class="pbadge">Not on this device</span>';
  return '<span class="pbadge">Asks when needed</span>';
}
function permsSettings() {
  if (typeof PERMS === 'undefined') return '';
  const rows = Object.entries(PERMS.permissions).filter(([k]) => ['camera', 'notifications', 'internet'].includes(k) || (typeof Capacitor !== 'undefined' && window.Capacitor)).map(([k, p]) => {
    const s = PERM_STATE[k], can = (k === 'notifications' || k === 'camera') && s !== 'granted' && s !== 'unsupported' && s !== 'denied';
    return `<div class="setrow permrow"><div class="si" style="--c:#5E43C8">${ms(ICONS[p.icon] ? p.icon : 'info')}</div><div class="grow"><div class="st">${esc(p.title)} ${permBadge(k)}</div><div class="sd">${esc(p.why)}</div>${s === 'denied' && p.ifDenied ? `<div class="sd permdeny">${esc(p.ifDenied)}</div>` : ''}</div>${can ? `<button class="gbtn sm" data-a="permask" data-k="${k}">Allow</button>` : ''}</div>`;
  }).join('');
  return `<div class="sec">Permissions</div><div class="card setgroup">${rows}<div class="setrow"><div class="si" style="--c:#16794A">${ms('shield')}</div><div class="grow"><div class="st">Your data stays yours</div><div class="sd">Owestar never sells or shares your data. Delete everything any time from Settings, Delete my account and data.</div></div></div></div>`;
}
{ const _is = installSettings; installSettings = function () { permProbe().then(() => { if (route.v === 'settings' && !PERM_STATE.__drawn) { PERM_STATE.__drawn = 1; render(); } }); return _is.apply(this, arguments) + permsSettings(); }; }
{ const _hc = healthClick; healthClick = function (a, t) {
  if (a === 'permask') {
    const k = t.dataset.k;
    (async () => {
      try {
        if (k === 'notifications' && typeof Notification !== 'undefined') await Notification.requestPermission();
        else if (k === 'camera') { const st = await navigator.mediaDevices.getUserMedia({ video: true }); st.getTracks().forEach(x => x.stop()); }
      } catch (e) { /* the browser shows the reason */ }
      PERM_STATE.__drawn = 0; await permProbe(); render();
    })();
    return true;
  }
  return _hc.apply(this, arguments);
}; }
