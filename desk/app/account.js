/* Delete my account and data (required by the App Store and Google Play, and expected by privacy law).
   What it does, in order: erases the synced vault on the server, removes the Apple/Google sign-in link, leaves shared
   groups (other people keep their copy), then erases everything stored on this device and restarts.
   It does not cancel a paid plan: the plan lives with Stripe, so the screen sends you to "Manage plan" first. */

const ACC = { open: false, busy: false, err: '', typed: '' };

function accRow() {
  return `<div class="setrow"><div class="si" style="--c:#D92D20">${ms('delete')}</div><div class="grow"><div class="st">Delete my account and data</div><div class="sd">Erases your synced data from our server and everything on this device. This can’t be undone.</div></div><button class="gbtn sm danger" data-a="accdelete">Delete</button></div>`;
}
function accModal() {
  const paid = typeof isPro === 'function' && isPro(), synced = !!(S.sync && S.sync.key), shared = S.groups.filter(g => g.share).length;
  const ok = ACC.typed.trim().toUpperCase() === 'DELETE' && !ACC.busy;
  return `<div class="modal"><div class="mpanel" style="max-width:460px" role="dialog" aria-label="Delete my account and data"><div class="mhd"><b class="grow">Delete my account and data</b>${ACC.busy ? '' : `<button class="icon" data-a="accclose" aria-label="Close">${ms('close')}</button>`}</div><div class="mbd">
    <div class="muted" style="margin-bottom:10px">This permanently erases:</div>
    <ul class="perks" style="margin:0 0 12px;padding-left:18px"><li>every group, expense, friend and setting on this device</li>${synced ? '<li>your synced copy on the Owestar server, and your Apple or Google sign-in link</li>' : ''}${shared ? `<li>your place in ${shared} shared group${shared === 1 ? '' : 's'}. Other people keep their copy.</li>` : ''}</ul>
    ${paid ? `<div class="warnbox" style="margin:0 0 12px">${ms('info', 18)}<span>Your paid plan isn’t cancelled automatically. <button class="lnk" data-a="proportal" style="padding:0">Manage or cancel it first</button>, or you’ll keep being billed.</span></div>` : ''}
    <div class="faint" style="margin-bottom:12px">Want a copy first? <button class="lnk" data-a="backup" style="padding:0">Download a backup</button>.</div>
    <label class="flabel" for="acc-t">Type DELETE to confirm</label>
    <input class="field" id="acc-t" value="${esc(ACC.typed)}" autocomplete="off" autocapitalize="characters" spellcheck="false" style="margin:0 0 10px" ${ACC.busy ? 'disabled' : ''}>
    ${ACC.err ? `<div class="ferr" role="alert">${esc(ACC.err)}</div>` : ''}
    <div class="actions" style="justify-content:flex-end"><button class="gbtn" data-a="accclose" ${ACC.busy ? 'disabled' : ''}>Cancel</button><button class="gbtn pro danger" data-a="accgo" ${ok ? '' : 'disabled'}>${ACC.busy ? '<span class="spin"></span> Deleting…' : ms('delete') + ' Delete everything'}</button></div></div></div></div>`;
}
async function accDelete() {
  ACC.busy = true; ACC.err = ''; render();
  try {
    if (S.sync && S.sync.key) {
      if (!NET.online) throw new Error('You’re offline. Connect to the internet so your synced data is erased too.');
      const v = await vault();
      const r = await api(`/v/${v.id}`, 'DELETE');
      if (r.status !== 200) throw new Error('The server couldn’t erase your data. Please try again.');
      if ((S.sync.linked || []).length) { try { await fetchT(syncServer() + '/auth/forget', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vid: v.id }) }, 12000); } catch (e) { /* the link holds only a locked key for a vault that no longer exists */ } }
    }
    for (const c of (S.chats || [])) { const cur = typeof CONN !== 'undefined' && CONN[c.id]; if (cur && cur.ws) { cur.ws.onclose = null; try { cur.ws.close(); } catch (e) { /* closed */ } } }
    try { if (typeof SB !== 'undefined' && SB.user()) await SB.deleteAccount(); } catch (e) { throw new Error('The cloud account couldn’t be erased. Please try again.'); }
    await accWipeLocal();
    location.reload();
  } catch (e) { ACC.busy = false; ACC.err = e && e.message && !/^(Failed|Network|Load)/.test(e.message) ? e.message : 'Couldn’t reach the server. Check your connection and try again.'; render(); }
}
async function accWipeLocal() {
  try { Object.keys(localStorage).filter(k => k.startsWith('owestar')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
  try { sessionStorage.clear(); } catch (e) { /* ignore */ }
  try { if (indexedDB.databases) for (const d of await indexedDB.databases()) indexedDB.deleteDatabase(d.name); } catch (e) { /* ignore */ }
  try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) { /* ignore */ }
  try { if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) { /* ignore */ }
  window.onSaved = null; window.beforeSave = null; window.save = () => {};   // nothing may write the data back before the restart
}
{ const _st = settingsScreen; settingsScreen = function () { const h = _st.apply(this, arguments); if (typeof h !== 'string' || h.includes('Delete my account and data')) return h; return h.replace('data-a="wipe">Erase</button></div>', 'data-a="wipe">Erase</button></div>' + accRow()); }; }
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'accdelete') { e.stopPropagation(); ACC.typed = ''; ACC.err = ''; ACC.busy = false; modal = { kind: 'html', html: accModal }; render(); setTimeout(() => document.getElementById('acc-t')?.focus(), 40); }
  else if (a === 'accclose') { e.stopPropagation(); if (!ACC.busy) { modal = null; render(); } }
  else if (a === 'accgo') { e.stopPropagation(); if (ACC.typed.trim().toUpperCase() === 'DELETE') accDelete(); }
}, true);
document.addEventListener('input', e => { if (e.target && e.target.id === 'acc-t') { ACC.typed = e.target.value; const b = document.querySelector('[data-a=accgo]'); if (b) b.disabled = ACC.typed.trim().toUpperCase() !== 'DELETE' || ACC.busy; } }, true);

// One gentle reminder to save the account key, the only way back in after losing every device.
setInterval(() => { try { if (S.sync && S.sync.key && !S.settings.keyNudged && !document.hidden && S.sync.last) { S.settings.keyNudged = true; save(); say('Sync is on. Save your account key (Settings → Your account). It’s the only way back in if you lose your phone.', null, { icon: 'key' }); } } catch (e) { /* ignore */ } }, 20000);
