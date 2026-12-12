# How Owestar got here (history and decisions)

Read this to understand why things are the way they are. Newest first.

## Dec 5, 2026
- **Watch the demo** made impossible to miss: a large purple banner at the top of Home and Premium, plus a "Demo"
  pill in the desktop top bar, until the demo has been watched once (`S.settings.demoSeen`).
- **Welcome screen per platform:** iOS large title, 50pt buttons, Apple sign-in first. Android Material pills,
  Google first. The Google button is readable in dark mode. A **light/dark switch** sits top right on the welcome
  screen only (Settings has it afterwards).
- **Phone previews:** a "Start over" button (tap twice). It clears the main save *and the 3 automatic backups*,
  because the app restores from backups when the main key is missing; that was why the first version "didn't work".
- **Messages:**
  - **Emoji reactions** (❤️ 😂 👍 😮 😢 🙏). Long-press on phones or the smiley on computers. One per person; tap
    yours again to remove it. They travel end-to-end encrypted as a `react` meta message, and the sender gets a
    notification.
  - **Swipe left to reply.**
  - **Swipe right to reveal every message's time.**
- **Website:** "React. Reply. Check the time." playground in the Messages section, styled in the site's theme.
- **Max made bigger:** Max Family (5 people), monthly budgets, subscription check-up, pay in parts, yearly statement.
  The website and changelog were updated.
- **Demo:** new installs start empty. The made-up friends (Sam, Alex, Priya, Jordan, the Lake trip, Flat 4B) exist
  only inside a one-minute guided demo that never saves, syncs or notifies. After it comes a real setup checklist:
  name, first group, people, rent/bills/subscriptions, reminders, sync, Premium.
  - Old installs holding only the untouched sample data are reset to the welcome screen.
  - Installs where people added their own things get a "Remove sample data" card, with undo.
- **Continue with Apple / Google** on every platform, through a browser plus polling, so it needs no deep links.
  Disclosed trade-off: the server keeps a sealed copy of the account key.

## Dec 4, 2026
- **Pricing:** Pro $15/year ($1.25/mo), plus the new **Max** at $24.99/year ($2.08/mo), always shown both ways.
  Pro → Max upgrades the same Stripe subscription. Max launched with Year in review, Max themes and a year of
  Recently deleted.
- **One-command go-live:** `deploy.sh` → `payments-setup.mjs` creates the Stripe prices, webhook and portal and
  stores the secrets, so the owner only pastes the Stripe key.
- **Website:**
  - **Hosting:** the site is a Worker at owestar.asteya.workers.dev; the plan is to move it to Cloudflare Pages
    for drag-and-drop updates.
  - **Waitlist removed:** the app already works in the browser.
  - **Animations and sections:** the chaos-bubbles animation was redone as dark glass "money cards" with depth,
    a TAXES shockwave, an IOU web, a spiral collapse and a tidy two-payment reveal. A "Made for" section separates
    two animations. The liquid-glass tip slider was fixed for lag, keeping its liquid stretch.

## Dec 3–4, 2026 (earlier in the same long session)
- Quiet redesign (from the owner's Premium App Playbook PDF and a Splitwise/Venmo analysis), with
  Duolingo-style notifications.
- Haptics and motion; Spotify-style undo with redo, Ctrl/⌘+Z, Recently deleted, swipe and long-press rows,
  pull to refresh and a keyboard-shortcuts sheet.
- Following the "premium" article: haptics only on state changes, 150–300 ms animations, skeletons and shimmer.
- Quick-add no longer blinks while typing (`.steady` modals), and fades on Enter.
- Pro payments: server ledger, signed Stripe webhooks, license keys and the portal. Artifacts unlock Premium
  for testing.
- Landing page rebuilt from the Wise style reference (principles only, original look), with animations spread
  out, a live splitter, tour call-outs and more.
- Desktop app 1.3.0:
  - time savers, the remainder split, payer colours, coverage bar;
  - 150+ currencies, 26 languages, light/dark;
  - copy summary, app lock;
  - the night screen / screen saver with Owie (time zones, liquid bar).
- iPhone and Android preview artifacts, with notification simulation and landscape.

## Nov 28–30, 2026
- Started as **EvenUp** (renamed: EvenUp is a big legal-AI company), then **Splitbird**, then **Owestar**.
- Bet: Splitwise now limits free users (~4 expenses a day, ads, timers), so Owestar has a generous free plan,
  modern design and apps everywhere, including desktop.
- An early Flutter version was explored, then replaced by the HTML/JS app that runs everywhere (Flutter couldn't
  run in Claude's workspace).

## Decisions worth knowing
- **One codebase:** `desk/app` is the web app, the desktop app and the phone previews.
- **No accounts or passwords by default.** Sync uses a random account key shown as a code. Apple/Google sign-in
  is optional.
- **End-to-end encrypted** chat and sync.
- **Splitting stays free forever.** Premium is extras only.
- **Store builds later:** App Store and Play require their own in-app purchase for digital subscriptions bought in
  the app, so plan StoreKit/Play Billing (for example via RevenueCat) alongside Stripe on the web and desktop.

## Dec 8 · New logo, new screen saver, profile photos
- The logo is now the star + orbit + wordmark from the user's screenshot, traced to vectors (brand/). It replaces the ✳ everywhere: app, website, favicons (animated SVG), icons, installers, og image, print reports.
- `saver.js` rewritten with `saverenv.js` (six environments), see CLAUDE.md. Tested portrait, landscape, tablet, desktop.
- Profile photos: `S.me.photo` (192px jpeg), sent to each chat as a silent `profile` message, stored by name in `S.pics`; `av()` shows them.
- `OWESTAR_SERVER` set to https://owestar-chat.asteya.workers.dev. Tests use `desk/test/serve_app.py`, which blanks it.
- `desk/store/` holds the Capacitor config and STORES.md for App Store / Google Play.

## Dec 8 (evening) · Launch polish
- Activity feed (`activity.js`): searchable, filter by group and by expenses/payments, reachable from the Activity tab and Home > See all.
- Settle screen: "Mark all as paid" with Undo.
- `desk/test/logic_fuzz.js`: 30,000 random cases proving splits sum to the cent and settle-up zeroes every balance. `desk/test/activity_test.py`: 15 checks.
- Website: "Everything you'd expect. Done properly." feature grid (#basics) in the brand theme.

## Dec 9, 2026: minimal pass (from the "7 Claude skills that fix AI slop" video)
One anchor (Quiet/minimalist), one signature (the balance line: owed vs owe drawn to scale on Home), flat tiled quick actions, a calmer sample-data card, a skip-to-content link. Nothing removed. Backup: tag `backup-before-video-redesign` (see BACKUP.md).

## Dec 11, 2026: Owestar Island and safe areas
island.js (Dynamic Island pill, notch tab on Mac), safe-area insets for notch, home indicator and landscape, black-translucent status bar for the installed iPhone app, old asterisk logo removed from the phone-preview side panel. Backup tag: backup-before-island.

## Dec 11, 2026: launch list
Shared groups (invite link + QR, join with no account, live encrypted sync), delete account and data (server DELETE + auth forget), pay-handle cleanup and tests, trip exchange rates, repeating expenses on existing items and without cross-device duplicates, Splitwise import on the welcome screen, Island on/off only on supported devices. Server needs a redeploy. Backup tag: backup-before-launch-list.
