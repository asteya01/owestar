# Download and changelog pages. Run by pages.py (shares its page() helper).
# Where the installers live: a GitHub release. The "Release installers" workflow (.github/workflows/release.yml) builds and uploads
# them when a version tag is pushed. File names never include the version, so these links always point at the newest build.
REPO = 'asteya01/owestar'
DL = f'https://github.com/{REPO}/releases/latest/download'
files = [
    ('windows', 'Windows', 'Windows 10 and 11', [('Owestar-win-x64.exe', 'Installer · adds Owestar to the Start menu and desktop, ready to pin to the taskbar'), ('Owestar-win-x64.zip', 'Zip · unzip and run Owestar.exe')]),
    ('mac', 'Mac', 'macOS 11 and newer, Apple silicon and Intel', [('Owestar-mac.dmg', 'Disk image · drag Owestar to Applications, then keep it in the Dock'), ('Owestar-mac.zip', 'Zip · the same app, zipped')]),
    ('linux', 'Linux', 'Ubuntu, Debian, Fedora, Arch, Asahi and more', [
        ('Owestar-linux-x64.AppImage', 'AppImage · Intel and AMD, any distro'),
        ('Owestar-linux-arm64.AppImage', 'AppImage · ARM64, any distro (Asahi)'),
        ('Owestar-linux-x64.deb', 'Debian / Ubuntu · Intel and AMD'),
        ('Owestar-linux-arm64.deb', 'Debian / Ubuntu · ARM64')]),
]
dl = ("<h1>Download Owestar</h1><p class=\"up\">Version 1.4.1 · <a href=\"changelog.html\">What's new</a></p>"
      "<div class=\"sum inst\"><h2 style=\"margin:0 0 6px\">Install in one tap</h2>"
      "<p style=\"margin:0 0 16px\">Works on Windows, Mac, Linux, iPhone and Android. Owestar opens in its own window with its own icon, so you can pin it to your dock, taskbar or home screen. It works offline too.</p>"
      "<a class=\"bigbtn\" id=\"installBtn\" href=\"app/#install\">Install Owestar</a>"
      "<p class=\"muted\" id=\"autoMsg\" style=\"font-size:14px;margin:12px 0 0\" hidden></p></div>"
      "<h2 style=\"margin-top:8px\">Or get the desktop app</h2><p class=\"muted\" style=\"margin-top:0\">A regular installer, if you'd rather have a file.</p>")
for k, n, d, fs in files:
    dl += f'<h3 id="{k}" class="plat">{n}</h3><p class="muted" style="margin-top:0">{d}</p><table>'
    dl += ''.join(f'<tr><td><a class="dlf" data-f="{f}" href="app/#install"><b>{f}</b></a><br><span class="muted" style="font-size:14px">{w}</span></td>'
                  f'<td style="text-align:right;white-space:nowrap" class="muted size" data-s="{f}"></td></tr>' for f, w in fs) + '</table>'
dl += '<p class="muted" style="font-size:14px;text-align:center">On Linux and want Owestar in Show Apps with its own icon and a right-click menu? <a href="install-linux.sh" download>Download the launcher</a>, then run <code>bash install-linux.sh</code> once.</p>'
dl += ('<p class="muted" id="relMsg" style="font-size:14px" hidden>The desktop installer for your computer is not published yet, so the links below cannot download a file. Install Owestar from your browser in the meantime with the button above.</p>'
       "<h2>Linux tips</h2><ul>"
       "<li><b>.deb:</b> <code>sudo apt install ./Owestar-linux-x64.deb</code> (or the <code>arm64</code> one).</li>"
       "<li><b>AppImage:</b> make it executable with <code>chmod +x</code>, then run it. If it says <i>libfuse.so.2</i> is missing, "
       "install FUSE 2 (<code>sudo pacman -S fuse2</code> on Arch and Asahi, <code>sudo apt install libfuse2</code> on Ubuntu) "
       "or run it with <code>--appimage-extract-and-run</code>.</li>"
       "<li>On first run, Owestar adds itself to your app menu.</li></ul>"
       "<h2>iPhone and Android</h2><p>Open <a href=\"app/#install\">the app</a> and tap Install. On iPhone, Safari asks you to tap Share, then Add to Home Screen. "
       "On Android, Chrome adds Owestar to your home screen and app drawer. Store versions are on the way.</p>"
       "<p class=\"muted\" style=\"font-size:14px\">The desktop installers aren't code-signed yet. Windows may show SmartScreen (choose <i>More info</i>, then <i>Run anyway</i>) "
       "and macOS may ask you to right-click the app and choose <i>Open</i> the first time.</p>"
       f"<style>.bigbtn{{display:inline-block;background:#5E43C8;color:#fff!important;text-decoration:none;font-weight:700;font-size:18px;padding:15px 30px;border-radius:999px;box-shadow:0 14px 30px -14px #5E43C8}}.bigbtn:hover{{background:#4B33AE}}.inst{{text-align:center}}h3.plat{{font-family:Fraunces,Georgia,serif;font-size:21px;margin:26px 0 2px;text-align:center}}</style>"
       "<script>(function(){var REPO='" + REPO + "',ua=navigator.userAgent,P=/Android/i.test(ua)?'android':/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'ios':/Windows/i.test(ua)?'win':/Mac/i.test(ua)?'mac':'linux';"
       "var arm=/arm|aarch64/i.test(ua)||(navigator.userAgentData&&/arm/i.test(navigator.userAgentData.platform||''));"
       "var pick={win:'Owestar-win-x64.exe',mac:'Owestar-mac.dmg',linux:arm?'Owestar-linux-arm64.AppImage':'Owestar-linux-x64.AppImage'}[P];"
       "var btn=document.getElementById('installBtn'),msg=document.getElementById('autoMsg'),auto=/auto=1/.test(location.search);"
       "if(P==='win'||P==='mac'||P==='linux'){btn.textContent='Install Owestar in your browser'}"
       "fetch('https://api.github.com/repos/'+REPO+'/releases/latest').then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(rel){var have={};(rel.assets||[]).forEach(function(a){have[a.name]=a});"
       "document.querySelectorAll('a.dlf').forEach(function(a){var f=a.getAttribute('data-f');if(have[f]){a.href=have[f].browser_download_url;var s=document.querySelector('[data-s=\"'+f+'\"]');if(s)s.textContent=Math.round(have[f].size/1048576)+' MB'}});"
       "if(pick&&have[pick]){btn.href=have[pick].browser_download_url;btn.textContent='Download Owestar for '+({win:'Windows',mac:'Mac',linux:'Linux'}[P]);"
       "if(auto){msg.hidden=false;msg.textContent='Your download is starting. If it doesn\\'t, tap the button.';setTimeout(function(){location.href=have[pick].browser_download_url},600)}}"
       "else if(P==='win'||P==='mac'||P==='linux'){document.getElementById('relMsg').hidden=false}"
       "}).catch(function(){document.getElementById('relMsg').hidden=false});"
       "if(P==='android'||P==='ios'){document.querySelectorAll('h3.plat,h3.plat+p+table').forEach(function(e){e.style.opacity='.55'})}"
       "})();</script><script src=\"install.js\" defer></script>")
page('download.html', 'Download · Owestar', 'Get Owestar for Windows and Linux, or use the web app on any phone or computer.', dl, 'ctr')

cl = """<h1>What's new</h1><p class="up">Everything that changed in Owestar</p>
<h2>1.3 · December 2026</h2><ul>
<li><b>A new logo</b> everywhere: a star with its orbit, on the website, the app and every icon.</li><li><b>A far better screen saver</b> with six live environments (Galaxy, Aurora, Modern, Liquid Chrome, Dreamscape, Energy), a watch-face clock, New York, London and Tokyo times and a bill progress line. Works in landscape too.</li><li><b>Profile photos</b> in messages.</li><li><b>Activity</b>: one searchable feed of every expense and payment across all groups, and <b>Mark all as paid</b> with Undo.</li>
<li><b>Undo anything.</b> Add, edit, delete or settle and a small bar says what happened, with Undo (and Edit). Ctrl/⌘+Z and Ctrl/⌘+Shift+Z work too.</li>
<li><b>Recently deleted.</b> Deleted expenses wait 30 days in Settings, one tap from coming back.</li>
<li><b>Sums in the amount box.</b> Type 84/3 or 24+18.50 and Owestar works it out.</li>
<li><b>Swipe and hold.</b> On phones, swipe an expense left to delete or right to edit, hold for more, and pull down to refresh. Right-click on the laptop.</li>
<li><b>Calmer, quicker motion and a keyboard that stays out of the way.</b> Press ? on the laptop for every shortcut.</li>
<li><b>Max gets bigger.</b> Max Family shares Max with up to 5 people. Monthly budgets warn you at 80%. The subscription check-up shows what every subscription really costs you a year. Pay in parts turns a big debt into weekly or monthly payments with reminders. And a yearly statement exports every expense as a PDF and spreadsheet.</li>
<li><b>Pro and Max.</b> Pro is $15 a year ($1.25 a month): trip reports, automatic reminders and every theme. Max is $24.99 a year ($2.08 a month) and adds Year in review, three Max-only themes and a year of Recently deleted. Pro members upgrade in one tap and pay only the difference.</li>
<li><b>Owestar Pro is here.</b> Trip reports, automatic reminders and every theme, with a 7-day free trial. Splitting, scanning, chat and sync stay free. Payments by Stripe; cancel any time.</li>
<li><b>Pro follows you.</b> Buy once and every device signed in to your account is Pro, or type your license key on any device.</li>
<li><b>Haptics and motion.</b> Taps you can feel on phones, screens that slide like the platform you're on, and selections that glide.</li>
<li><b>A new look: Quiet.</b> One calm background, one accent, one big number. Green always means money coming to you, rust always means money you owe.</li>
<li><b>The square.</b> When a payment brings you and a friend to zero, the star draws itself. Pip may make an appearance.</li>
<li><b>Notifications with personality.</b> Specific, warm and rare, and they stop nudging when a nudge isn't landing.</li>
<li><b>Night screen.</b> A big clock, your other time zones and a liquid bar of how much is settled, with stars drifting by.</li>
<li><b>Fixed amounts or percentages of what's left.</b> Type an amount for anyone and everyone you leave blank shares the rest.</li>
<li><b>A colour for everyone</b>, with their live amount and a bar showing how much of the bill is covered.</li>
<li><b>157 currencies</b>, searchable by name, code or symbol, at that day's rate.</li>
<li><b>26 languages</b>, including Arabic, Urdu and Persian right-to-left.</li>
<li><b>Let everyone pick their own items</b> from a scanned bill, from a link, on their own phone.</li>
<li><b>Payments get confirmed</b> by the person who was paid. Every expense has comments and an edit history.</li>
<li><b>Budgets</b> with a daily pace for trips, and a heads-up at 80% and 100%.</li>
<li><b>Duplicate check</b> before the same dinner is added twice.</li>
<li><b>Default split per group, repeating expenses</b> and <b>adding costs straight from a bank statement (CSV)</b>.</li>
<li><b>Simplify debts</b> can be turned off per group, so people settle directly.</li>
<li><b>App lock</b> with a PIN and auto-lock. <b>Copy a summary</b> for the group chat.</li></ul>
<h2>1.2 · December 2026</h2>
<h3>A softer new look</h3><ul><li>A calm lilac, sage and peach design, with a new owestar logo.</li><li>A top bar with search and tabs on bigger screens, a friendlier home with your balance at a glance, and group cards.</li><li>Light and dark, on desktop, web and phones. Prefer the old style? Settings → Style.</li></ul>
<h3>More in Messages</h3><ul><li>@mentions that reach people even in muted chats, pinned messages and voice notes.</li></ul>
<h3>Trip reports</h3><ul><li>A one-page PDF of any group: totals, who owes whom, where the money went and every expense.</li></ul>
<h2>1.1 · December 2026</h2>
<h3>Sign in everywhere, no password</h3><ul><li>Use Owestar on all your devices with a one-time code. Changes sync end-to-end encrypted, and edits made offline on two devices both survive.</li><li>An account key gets you back in if you ever lose every device.</li></ul>
<h3>Messages</h3><ul><li>Replies, edits and delete for everyone.</li><li>Polls, voice notes, photos, pinned messages and @mentions.</li><li>Search inside a chat, a "New messages" divider, and a jump-to-latest button.</li><li>Payment requests show "Paid" once someone pays.</li><li>Rock-solid delivery: nothing lost on bad connections, nothing duplicated, the same order on every device.</li></ul>
<h3>Splitting</h3><ul><li>A clearer split screen: pick who's in, then how to split, with a plain-English summary.</li><li>"Split what's left evenly" for exact amounts and percentages.</li><li>Add a week of expenses at once, with dates like "yesterday" or "on Tue".</li><li>Trip reports as a PDF, and a spreadsheet of every expense.</li></ul>
<h3>Reliability</h3><ul><li>Works offline, with a clear banner when you're disconnected or the service has a problem.</li><li>Hourly automatic backups, self-repairing data, and one-tap cache clearing.</li><li>Update notices when a new version is out.</li><li>The web app installs on phones and works offline.</li></ul>
<h2>1.0 · November 2026</h2><ul><li>Groups, friends, every split type, and settling in the fewest payments.</li><li>Receipt scanning that splits item by item, and quick add by typing a sentence.</li><li>"Why this number?" for every balance, any currency, rent and subscriptions.</li><li>Share links for friends without the app, Splitwise import, and encrypted group chats.</li></ul>"""
page('changelog.html', "What's new · Owestar", 'Release notes for Owestar.', cl)

# ---- Help center ----
_q=[("How do I start?","Open the web app or the desktop app and tap <b>Get started</b>. There is no account to make. Make a group, add the people you split with, then add an expense by typing it like a text, scanning a receipt or filling in the form."),
("How do I add a friend who doesn't have the app?","Add them by name in any group. They never need the app. If you want them to see live balances, open the group and tap <b>Invite</b> to share a link or QR code. They join in their browser with no account."),
("How do I pay someone back?","Open <b>Owe &amp; pay</b>, choose the person and tap <b>Pay</b>. Venmo, PayPal or Cash App opens with the amount filled in. When you come back, tap <b>Yes, record it</b> and the balance squares up. Owestar tracks payments, it never moves money."),
("What is the calendar and how do deadlines work?","The Calendar shows bills, expenses, payments and trips, plus your own events and deadlines. A deadline has a meter: the bar is how far along you are and the black tick shows where today falls between the start and the due date."),
("I got a new phone. How do I get my data back?","If you turned on sync, open Owestar on the new phone and sign in with your account key (Settings, Your account key on the old phone). Everything comes back. The key is the only way to restore, so keep it somewhere safe."),
("How do I delete my account and data?","In the app, go to <b>Settings, Delete my account and data</b>. It erases your synced copy and everything stored on the device. A paid plan is cancelled separately under <b>Manage plan</b>."),
("What does it cost?","Splitting, scanning, chat, sync and exports are free forever. <b>Pro</b> is $15 a year and <b>Max</b> is $24.99 a year. Prices are always shown per month and per year."),
("Is my data private?","Your groups stay on your device. Synced data and chat are end-to-end encrypted. There are no ads or trackers and we never sell data. Read the <a href=\"privacy.html\">privacy policy</a>.")]
_h=''.join(f'<details><summary>{a}</summary><p>{b}</p></details>' for a,b in _q)
help_=('<h1>Help</h1><p class="up">Answers, guides and a way to reach a person.</p>'
 '<div class="sum"><div style="display:flex;gap:18px;align-items:center"><img src="img/pip.svg" alt="Pip the owl" width="96" height="100" style="flex:none"><div><b>Ask Pip, right in the app</b><br>Pip knows your balances, bills and every feature, and answers instantly with no limits. Tap the owl in the corner of any screen, or open <i>Messages</i>.</div></div></div>'
 '<h2>Common questions</h2>'+_h+
 '<h2>Policies</h2><ul><li><a href="privacy.html">Privacy policy</a></li><li><a href="terms.html">Terms of use</a></li><li><a href="privacy.html#security">Security</a></li><li><a href="status.html">System status</a></li></ul>'
 f'<h2>Still stuck?</h2><p>Email <a href="mailto:{MAIL}">{MAIL}</a> and tell us what you were trying to do. Add <i>Bug report</i> to the subject if something is broken.</p>'
 '<style>details{background:var(--card);border-radius:14px;padding:4px 18px;margin:10px 0;box-shadow:0 12px 28px -24px #0b2a1f88}summary{cursor:pointer;font-weight:650;padding:12px 0;list-style:none}summary::-webkit-details-marker{display:none}summary:after{content:"+";float:right;color:var(--ink3);font-weight:400}details[open] summary:after{content:"–"}details p{margin:0 0 14px}</style>')
page('help.html','Help · Owestar','Guides, answers and how to reach us. Or ask Pip in the app.',help_)
