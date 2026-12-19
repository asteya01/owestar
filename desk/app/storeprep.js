// Store preparation: the things Apple and Google look for, written once.
//  - Paywall footer: renewal terms, Terms, Privacy, Restore purchases (App Store rule 3.1.2).
//  - Settings: Report a problem (mailto with version and device, no personal data), Privacy policy, Terms, Rate Owestar.
Object.assign(ICONS, { block: ICONS.block || ['0 -960 960 960', '<path d="M480-80q-83 0-156-31.500T197-197q-54-54-85.500-127T80-480q0-83 31.500-156T197-763q54-54 127-85.500T480-880q83 0 156 31.500T763-763q54 54 85.500 127T880-480q0 83-31.500 156T763-197q-54 54-127 85.500T480-80Zm0-80q54 0 104-17.500t92-50.500L228-676q-33 42-50.500 92T160-480q0 134 93 227t227 93Zm252-124q33-42 50.500-92T800-480q0-134-93-227t-227-93q-54 0-104 17.500T284-732l448 448Z"/>'], visibility: ICONS.visibility || ['0 -960 960 960', '<path d="M480-320q75 0 127.500-52.500T660-500q0-75-52.500-127.500T480-680q-75 0-127.500 52.500T300-500q0 75 52.500 127.500T480-320Zm0-72q-45 0-76.500-31.500T372-500q0-45 31.500-76.500T480-608q45 0 76.500 31.500T588-500q0 45-31.500 76.500T480-392Zm0 192q-146 0-266-81.500T40-500q54-137 174-218.500T480-800q146 0 266 81.500T920-500q-54 137-174 218.500T480-200Z"/>'], bug_report: ['0 -960 960 960', '<path d="M480-120q-65 0-120.5-32T272-240h-92v-80h60q-3-20-3.500-40T236-400h-56v-80h60q2-20 5-40t8-40h-73v-80h108q14-24 32-44t40-36l-60-60 56-56 80 80q15-5 31-7.500t32-2.500q16 0 32 2.500t31 7.500l80-80 56 56-60 60q22 16 40 36t32 44h108v80h-73q5 20 8 40t5 40h60v80h-56q0 20-.5 40t-3.500 40h60v80h-92q-36 56-91.500 88T480-120Zm-80-240h160v-80H400v80Zm0-160h160v-80H400v80Z"/>'], policy: ['0 -960 960 960', '<path d="M480-80q-139-35-229.500-159.500T160-516v-244l320-120 320 120v244q0 152-90.500 276.500T480-80Zm0-84q104-33 172-132t68-220v-189l-240-90-240 90v189q0 121 68 220t172 132Zm0-316Z"/>'], star: ICONS.star || ['0 -960 960 960', '<path d="m354-287 126-76 126 77-33-144 111-96-146-13-58-136-58 135-146 13 111 97-33 143ZM233-120l65-281L80-590l288-25 112-265 112 265 288 25-218 189 65 281-247-149-247 149Z"/>'] });
const spMail = () => (typeof OWESTAR_EMAIL !== 'undefined' ? OWESTAR_EMAIL : 'hello@owestar.app');
const spSite = () => (typeof OWESTAR_SITE !== 'undefined' ? OWESTAR_SITE : OWESTAR_HOME);
function spReportLink() {
  const body = `\n\n\n---\nPlease leave this part so we can find the problem.\nOwestar ${typeof APP_VERSION !== 'undefined' ? APP_VERSION : ''}\n${navigator.userAgent}\nScreen: ${route && route.v}`;
  return 'mailto:' + spMail() + '?subject=' + encodeURIComponent('Owestar: a problem') + '&body=' + encodeURIComponent(body);
}
{ const _i = installSettings; installSettings = function () {
  const h = _i.apply(this, arguments) || '';
  const store = (typeof STORE_BUILD !== 'undefined' && STORE_BUILD) && typeof OWESTAR_STORE_URL !== 'undefined' && OWESTAR_STORE_URL;
  const rows = qolRow('bug_report', '#B4471B', 'Report a problem', 'Opens an email with your app version filled in. No personal data is added.', '<button class="gbtn sm" data-a="spreport">Report</button>')
    + qolRow('policy', '#6B6A74', 'Privacy policy and terms', 'Plain-English versions of what we keep and how the service works.', '<button class="gbtn sm" data-a="spprivacy">Privacy</button><button class="gbtn sm" data-a="spterms">Terms</button>')
    + (store ? qolRow('star', '#C08A00', 'Rate Owestar', 'Two taps in the store helps other people find it.', '<button class="gbtn sm" data-a="sprate">Rate</button>') : '');
  const mark = '<div class="setrow"><div class="si" style="--c:#6B6A74">';
  const at = h.lastIndexOf(mark);
  return at > -1 ? h.slice(0, at) + rows + h.slice(at) : h;
}; }
{ const _hc = healthClick; healthClick = function (a, t) {
  if (a === 'spreport') { location.href = spReportLink(); return true; }
  if (a === 'spprivacy') { window.open(spSite() + '/privacy.html', '_blank', 'noopener'); return true; }
  if (a === 'spterms') { window.open(spSite() + '/terms.html', '_blank', 'noopener'); return true; }
  if (a === 'sprate') { S.settings.rated = true; save(); window.open(OWESTAR_STORE_URL, '_blank', 'noopener'); return true; }
  return _hc.apply(this, arguments);
}; }
// Paywall footer (shown in every build; the store text is the one Apple asks for)
{ const _p = proScreen; proScreen = function () {
  const h = _p.apply(this, arguments); if (typeof h !== 'string') return h;
  const store = typeof STORE_BUILD !== 'undefined' && STORE_BUILD;
  const foot = `<div class="spfoot faint" style="font-size:12px;line-height:1.5;text-align:center;margin:18px 4px 6px">${store ? 'Pro and Max are yearly subscriptions. Payment is charged to your Apple ID or Google Play account at confirmation, and renews each year unless you cancel at least 24 hours before the period ends. Manage or cancel in your store account settings.' : 'Pro and Max are yearly subscriptions that renew each year until you cancel. Cancel anytime from Premium, then Manage plan.'}<br><button class="lnk" data-a="spterms">Terms</button> · <button class="lnk" data-a="spprivacy">Privacy</button> · <button class="lnk" data-a="qolrestore">Restore purchases</button></div>`;
  const i = h.lastIndexOf('</div>'); return i > -1 && /<\/div>\s*$/.test(h) ? h.slice(0, i) + foot + h.slice(i) : h + foot;
}; }
