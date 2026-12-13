/* Premium preview: open straight on the plans, with Premium locked so the paywall and both plans can be tried. */
addEventListener('load', () => setTimeout(() => {
  try {
    if (localStorage.getItem('owestar.premium.preview') !== '1') {
      if (typeof route !== 'undefined' && route.v === 'welcome') { const b = document.querySelector('[data-a=startempty]'); if (b) b.click(); }
      S.settings.proPreview = false; S.settings.style = 'glass'; S.settings.mode = 'light'; if (S.settings.notify) S.settings.notify.asked = true; save();
      localStorage.setItem('owestar.premium.preview', '1');
    }
    modal = null; go({ v: 'pro', from: 'home' });
  } catch (e) { console.warn(e); }
}, 300));
