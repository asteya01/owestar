# Download and changelog pages. Run by pages.py (shares its page() helper).
# Where the installers live. Upload them to a GitHub release (or any file host) and put its address here.
DL = 'https://github.com/YOUR-NAME/owestar/releases/latest/download'
files = [
    ('windows', 'Windows', 'Windows 10 and 11, 64-bit', [('Owestar-1.3.0-win.zip', 'Zip · unzip and run Owestar.exe', '155 MB')]),
    ('linux', 'Linux', 'Ubuntu, Debian, Fedora, Arch, Asahi and more', [
        ('owestar_1.3.0_amd64.deb', 'Debian / Ubuntu · Intel and AMD', '103 MB'),
        ('owestar_1.3.0_arm64.deb', 'Debian / Ubuntu · ARM64', '98 MB'),
        ('Owestar-1.3.0.AppImage', 'AppImage · Intel and AMD, any distro', '129 MB'),
        ('Owestar-1.3.0-arm64.AppImage', 'AppImage · ARM64, any distro (Asahi)', '130 MB'),
        ('owestar-1.3.0-arm64.tar.gz', 'Tarball · ARM64', '124 MB')]),
]
dl = ("<h1>Download Owestar</h1><p class=\"up\">Version 1.3.0 · <a href=\"changelog.html\">What's new</a></p>"
      "<div class=\"sum\"><b>No download needed:</b> <a href=\"app/\">open the web app</a> on any phone or computer. "
      "On a phone, add it to your home screen and it works like an app, offline too.</div>")
for k, n, d, fs in files:
    dl += f'<h2 id="{k}">{n}</h2><p class="muted" style="margin-top:0">{d}</p><table>'
    dl += ''.join(f'<tr><td><a href="{DL}/{f}"><b>{f}</b></a><br><span class="muted" style="font-size:14px">{w}</span></td>'
                  f'<td style="text-align:right;white-space:nowrap" class="muted">{s}</td></tr>' for f, w, s in fs) + '</table>'
dl += ("<h2>Linux tips</h2><ul>"
       "<li><b>.deb:</b> <code>sudo apt install ./owestar_1.3.0_amd64.deb</code> (or the <code>_arm64</code> one).</li>"
       "<li><b>AppImage:</b> make it executable with <code>chmod +x</code>, then run it. If it says <i>libfuse.so.2</i> is missing, "
       "install FUSE 2 (<code>sudo pacman -S fuse2</code> on Arch and Asahi, <code>sudo apt install libfuse2</code> on Ubuntu) "
       "or run it with <code>--appimage-extract-and-run</code>.</li>"
       "<li>On first run, Owestar adds itself to your app menu.</li></ul>"
       "<h2>macOS, iPhone and Android</h2><p>Store versions are on the way. Until then, the <a href=\"app/\">web app</a> does everything "
       "the desktop app does, apart from saving PDFs directly (your browser's Print to PDF does the same job).</p>"
       "<p class=\"muted\" style=\"font-size:14px\">Windows may show a SmartScreen warning because the beta isn't code-signed yet. "
       "Choose <i>More info</i>, then <i>Run anyway</i>.</p>")
page('download.html', 'Download · Owestar', 'Get Owestar for Windows and Linux, or use the web app on any phone or computer.', dl)

cl = """<h1>What's new</h1><p class="up">Everything that changed in Owestar</p>
<h2>1.3 · December 2026</h2><ul>
<li><b>A new logo</b> everywhere: a star with its orbit, on the website, the app and every icon.</li><li><b>A far better screen saver</b> with six live environments (Galaxy, Aurora, Cyberpunk, Liquid Chrome, Dreamscape, Energy), a watch-face clock, New York, London and Tokyo times and a bill progress line. Works in landscape too.</li><li><b>Profile photos</b> in messages.</li><li><b>Activity</b>: one searchable feed of every expense and payment across all groups, and <b>Mark all as paid</b> with Undo.</li>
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
<li><b>The square.</b> When a payment brings you and a friend to zero, the star draws itself. Owie may make an appearance.</li>
<li><b>Notifications with personality.</b> Specific, warm and rare, and they stop nudging when a nudge isn't landing.</li>
<li><b>Night screen.</b> A big clock, your other time zones and a liquid bar of how much is settled, with Owie floating by.</li>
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
