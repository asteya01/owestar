/* Max preview: everything in Max is unlocked from the first second (themes, all six screen savers, budgets, Family, check-up,
   pay in parts, statement, Year in review, a year of Recently deleted). The Premium artifact is the one that opens locked. */
addEventListener('load', () => setTimeout(() => {
  try {
    if (localStorage.getItem('owestar.max.preview') !== '1') {
      if (typeof route !== 'undefined' && route.v === 'welcome') { const b = document.querySelector('[data-a=startempty]'); if (b) b.click(); }
      if (S.settings.notify) S.settings.notify.asked = true;
      localStorage.setItem('owestar.max.preview', '1');
    }
    S.settings.proPreview = true; S.settings.previewTier = 'max'; save();
    modal = null; if (typeof route !== 'undefined' && route.v === 'welcome') go({ v: 'home' }); else render();
  } catch (e) { console.warn(e); }
}, 300));
