# CLAUDE.md: Owestar, everything you need to know

Read this whole file before doing anything. Then read `docs/design.md` before touching any screen.

**Owestar** ("Everyone square, every time.") is a bill-splitting app the owner is publishing to make money:
trips, rent, dinners and subscriptions, settled in the fewest payments. One plain HTML/CSS/JS app runs as the
web app, the desktop app (Electron) and the iPhone/Android previews. A Cloudflare Worker runs chat, sync,
sign-in and payments. The owner works on **Asahi Linux (ARM64)**.

Earlier names (history only, do not use): EvenUp, then Splitbird. Everything is Owestar now.

---

## The owner's standing rules (always follow)

1. **Never lose features.** Every change keeps everything that already works. Redesigns restyle; they don't remove.
2. **Original designs only.** Don't copy competitors' designs (Splitwise, Venmo, Wise, Tab and so on). References
   are for principles, rendered in Owestar's own ink and violet.
3. **No ®** anywhere.
4. **Polished, no bugs.** Test what you change: run the tests, take screenshots, check phone and desktop sizes,
   and light and dark mode.
5. **Stripe secrets never go in files.** They are stored as encrypted Cloudflare secrets by `owestar-server/deploy.sh`.
6. **Deliver finished files**: the single-file HTML builds in `out/`, the website zip and the installers.
7. The owner doesn't want to keep running terminal commands. Prefer things that work by drag and drop or a
   single command, and explain any command in plain words.
8. Keep everything original: no real brand logos drawn by hand (the Apple/Google sign-in buttons use generic icons;
   official button assets can be dropped in later).

## Folder map

```
desk/                     Electron desktop app + THE APP SOURCE
  app/                    the app: index.html + one script per feature (see "App architecture")
  main.js, preload.js     Electron main process (window, menus, tray, quick-add key, PDF saving, notifications)
  web/build_web.py        copies desk/app -> cf/owestar-site/app (the web app at /app) + service worker
  web/build_single.py     -> out/owestar-app.html (whole app in one file)
  web/build_mobile.py     -> out/owestar-ios.html, out/owestar-android.html and desk/pub/{ios,android}/ (artifact files)
  web/build_premium.py    -> out/owestar-premium.html and desk/pub/premium/ (opens on the Premium plans)
  web/phone_notes.js      phone-preview extras: simulated notifications, downloads in the Claude viewer
  tools/set_server.py     points every app at the deployed server: python3 desk/tools/set_server.py https://…
  test/                   Playwright tests + mocks + dev-servers.sh (see "Testing")
  build/                  icons for the installers
cf/build/                 the marketing website source
  template.html           the whole landing page (sections, CSS layers, scripts)
  content.json            FAQ, comparison rows, tour captions (filled into %FAQ% %ROWS% %CAPS% …)
  build.py                -> cf/owestar-site/index.html
  build_single.py         -> out/owestar-website.html (one file)
  pages.py, pages_extra.py   privacy, terms, changelog, download, status, pro, 404, DEPLOY.md …
cf/owestar-site/          the BUILT website, ready for Cloudflare Pages (drag and drop the folder or its zip)
supabase/                 OPTIONAL cloud database: Auth, encrypted vaults, user secrets, logs, suggestions (see supabase/README.md; `bash supabase/setup.sh`)
owestar-server/           Cloudflare Worker (wrangler.toml, src/index.js, src/pro.js, src/auth.js …)
  deploy.sh               one command: install, Cloudflare sign-in, deploy, then payments + Google/Apple setup
  payments-setup.mjs      creates Stripe prices (Pro $15/yr, Max $24.99/yr), webhook, customer portal; stores secrets
  auth-setup.mjs          stores Google / Apple sign-in IDs as secrets
  GO-LIVE.md              plain-English go-live guide
brand/                     THE LOGO: logo.svg, mark.svg, mark-live.svg, word.svg, icon SVGs and PNGs, plus trace.py/gen.py that made them from the official screenshot (brand/src.png)
artifacts/                every deliverable made so far (HTML builds, prompts, logos, icons)
docs/                     design language, launch checklist, history, artifact links
out/                      build output (created by the builders)
```

All builders find the project from their own location, so they work from any folder. Override with
`OWESTAR_ROOT=/path/to/owestar` and `OWESTAR_OUT=/path/to/out` if needed.

## Build everything (after any app change)

```bash
python3 desk/web/build_web.py      # web app into the site (bumps the service-worker cache)
python3 desk/web/build_single.py   # out/owestar-app.html
python3 desk/web/build_mobile.py   # iPhone + Android previews
python3 desk/web/build_premium.py  # Premium preview
python3 cf/build/pages.py          # only if pages/legal/changelog changed
python3 cf/build/build.py          # website index.html (always after template.html/content.json changes)
python3 cf/build/build_single.py   # out/owestar-website.html
(cd cf/owestar-site && zip -rq -X ../../out/owestar-site-cloudflare.zip . -x '*.DS_Store')
cd desk && npm install && npx electron-builder --linux AppImage deb tar.gz --arm64   # desktop installers -> desk/dist
```
Windows: `npx electron-builder --win zip --x64`. macOS builds need a Mac.

## App architecture (desk/app)

- **Vanilla JS single-page app.** `render()` rebuilds `#app` innerHTML. Clicks are delegated by `data-a="action"`
  (plus `data-*`). State lives in global `S`, saved to localStorage key `owestar.app.v1` by `save()`.
  **Up to 3 automatic backups** (`owestar.app.v1.bak*`) restore data if the main key is missing or damaged, so
  to truly reset you must remove every `owestar*` key (the phone previews' "Start over" button does this).
- Globals used everywhere: `go(route)`, `route` (`route.v` = screen: home, group, owe, rent (bills and
  subscriptions), total (Insights), chat, chats, settings, pro, welcome …), `say(msg, undo, opts)` toasts with
  Undo, `modal`, `sheet` (`{title, head, opts}`), `form`, `toast`, `ms(icon, size)` icons (Material Symbols
  in icons.js: add missing icons with `Object.assign(ICONS, {...})`), `esc()`, `formatMoney(cents, cur)`,
  `LOGO(size)`, `wordmark(size)`, `owMark(h, live)` (the star + orbit mark), `owWord(h)`, `haptic(kind)`, `uid()`.
- **Script order matters** (see app/index.html). Later scripts extend earlier ones by **wrapping globals**,
  e.g. `{ const _r = render; render = function () { … } }`. Same for go, say, save, proScreen, totalScreen,
  rentScreen, chatClick, applyMeta, maybeAskNotifications. Function names must stay unique across files
  (a clash with `setupCard` in chat.js once broke chat setup; the demo's is `ownSetupCard`).
- Money is integer **cents**. `calcCents()` (logic.js) is a safe calculator parser; `form.amountRaw` keeps
  what was typed.
- Files, by feature:
  - **app.js**: core screens.
  - **logic.js**: splitting maths.
  - **cats.js**: categories.
  - **scanner.js**: receipt OCR (tesseract).
  - **chat.js**: end-to-end encrypted group chat.
  - **chatx.js**: emoji reactions, swipe left to reply, swipe right for times.
  - **sync.js**: code sign-in and encrypted sync, plus Continue with Apple/Google.
  - **health.js**, **report.js** (trip report PDF/CSV, Pro), **claim.js** (share links: friends tap their items).
  - **savers.js**, **extras.js**: time savers and extras.
  - **lang.js**: automatic language as you type. Detects the language of what is typed (script detection plus Latin stopword scoring, fully on-device), switches `S.settings.lang` with an Undo toast, rate-limited to one switch per 8 s. Adds a nine-language UI table (es fr de pt it ja zh ko ru, `LX_ROWS`, with `{x}` name patterns) on top of the base keys in extras.js. Setting `S.settings.langAuto` (Settings > Switch language as I type). Test: `desk/test/lang_test.py` (27 checks).
  - Quick-add bar class is `.iqbar` (the old `.qbar` clashed with the progress bar). Owe rows use `.orow` with labelled Pay / Request / Mark paid / In parts buttons.
  - **Match device** (style `auto`): macOS → Liquid Glass; Linux → `.material.gnome` (Adwaita colours, system font via `--devfont`, accent from GNOME). Desktop app asks `main.js deviceLook()` (gsettings accent-color and font-name) through `DESK.deviceLook()`; the browser uses CSS `AccentColor`. `DEV` and `deviceSync()` live in app.js; the default accent (Lilac) means "use the device accent", any other swatch overrides it.
  - **qol.js**: quality of life and store readiness. Settings "More" (privacy cover in the app switcher `S.settings.cover`, Restore purchases, Share Owestar, Help, About). `STORE_BUILD` (inside Capacitor, or `window.__STORE_BUILD`) adds `html.store`, hides upgrade/checkout buttons and replaces `startCheckout`/`openPortal` with a message (Apple/Google require their own payment). Test: `desk/test/qol_test.py` (11 checks).
  - **Pin to dock** (desktop app on Linux): `main.js pinDock()` makes sure the launcher entry exists, then adds `owestar.desktop` to GNOME `favorite-apps` through `DESK.pinDock()`; Settings > Dock > Pin to dock (health.js `hpin`).
  - **Store screenshots**: `python3 desk/tools/store_shots.py` writes `out/store-screenshots/` at iPhone 6.7/6.5, iPad 12.9 and Android sizes. Privacy manifest and permission texts are in `desk/store/` (STORES.md).
  - **saver.js** + **saverenv.js**: the screen saver. saverenv.js holds six canvas environments (Galaxy, Aurora, Modern, Liquid Chrome,
    Dreamscape, Energy), each `{id,name,create(W,H)}` returning `{resize,frame(ctx,t,dt)}`. saver.js is the UI: random-not-repeat entry, Prev/Next/Shuffle,
    auto-rotate, cross-fade, clock via Intl (real local zone, 12/24h), NY/London/Tokyo clocks, editable bill progress line, settings panel, adaptive quality.
    Settings live in `S.settings.sv`. Entry points are unchanged: `startSaver()`, `stopSaver()`, `data-a="saverstart"`.
  - **island.js**: Owestar Island. A black pill that grows out of the iPhone Dynamic Island (overlays it), hangs under the notch on older iPhones, and is a notch tab at the top of the Mac window. Shows the balance, flashes toasts, expands to Add expense / Settle up / Scan. Setting `S.settings.island` auto|on|off. In the phone previews it draws on the shell's simulated island. Safe areas (`--sat/--sab/--sal/--sar`) live at the end of quiet.css.
  - **join.js**: shared groups. Invite by link or QR (`gsStart`, `gsLink`), join with no account (`joinInvite` for `t:'gshare'` links, `gsJoinNow`), per-group encrypted vault sync with item-by-item merge (`gsPull`/`gsPush`/`gsPollAll`, every 20 s, on focus and when back online), "Sam added Dinner" heads-ups (`gsActivity`), deletions travel (`S.tombG`). `S.mine[groupId]` says which member is you, and `me(g)` reads it. The web app opens invites from `/app/#join=<blob>`.
  - **quickadd.js**: Add expense with no group. `qxOpen(preset)` opens a sheet (amount that accepts sums, what it was, who with: friend chips, "Someone new", or a group; who paid; split equally or "I covered them"; recents; repeat last). "What happened?" gives four plain choices for one person (I paid / they paid, split equally, or one side covered it all), so "I owe" is one tap; payer is stored as `'me'` or the person's lowercase name so it survives the group being made lazily. Also tip chips, category, date, "Repeats every month" (makes a bill), "Add another after". `qxGroupFor(names)` finds the smallest group holding those people or quietly makes "You & Mark". Every `data-a="quickadd"` button opens it; "More options" hands off to the full form (`openAdd`); the bolt button is the old type-it-like-a-text modal.
  - **supabase.js**: `SB` client (plain fetch, no SDK, dormant until `OWESTAR_SUPABASE` in config.js is filled by `desk/tools/set_supabase.py`): email-code / Google / Apple sign-in, encrypted backup (`backupPush/Pull`, same key as sync), ideas + votes, opt-in error reports (`SB.log`). Session lives in its own localStorage key, never in `S`. Settings card "Cloud and feedback" appears only when configured. Only the public anon key may be in the app.
  - **chatpreview.js**: previews only (`PRO_PREVIEW`): the preview can't reach the chat server, so messages are marked delivered and the people in the chat reply with canned lines. Does nothing on the website, desktop or installed apps. Chat start-up asks for your name inline (`chatNameModal`) instead of a dead-end toast.
  - **account.js**: Delete my account and data (erases the vault via `DELETE /v/<id>`, `POST /auth/forget`, then wipes the device), plus the one-time "save your account key" reminder.
  - **home.js**: Home engagement: "Next up" nudge, month strip, tip of the day, Pip hello card when there are no groups.
  - **calendar.js**: Calendar screen (`route.v==='cal'`): month grid + agenda, collects bills, expenses, payments, trips, repeats and `S.events` (events and deadlines, synced, tombstones `v:<id>`). `meterHTML()` draws the progress meter (bar = progress, black tick = where today falls, caption "Now: day 4 of 7"); used for deadlines, trips and monthly budgets.
  - **pip.js**: Pip the mascot, a great horned owl in a violet scarf (SVG, eyes follow the pointer, blinks, cheers). `pip(size, mood)`, `pipSay(text)`, `pipFor(icon)` for empty states. Setting `S.settings.pip` (false = off). Mascot is NOT the logo; the logo stays fixed.
  - **pipchat.js**: Talk to Pip. On-device helper (no server, no limits): reads balances/bills/deadlines, explains features, turns a sentence into an expense card. `pipBrain(q)` rules, `PC_NO` pool of varied "can't do that" replies, floating `#pipfab` button, overlay `#pipchat`, and Pip pinned first in Messages (embedded on wide screens). History in `S.pipChat` (local only). `pipBrain` is a conversation layer over `pcBrain0`: it remembers the last reply (`ask`/`next`/`sug` fields), understands yes/no (adds or cancels a pending card, or shows what Pip can do), guesses "did you mean" from keywords, adds inline quick replies (`.pcsug`) and time dividers. Test: `desk/test/pip_chat2_test.py` (16 checks). Website has help.html and a Help, privacy and terms section.
  - **flow.js**: the smoothness layer after motion.js: screen cascade (cards and rows rise in turn), money count-up on `.bigm`/`[data-count]`, springy press release, new rows settle in, toast icon bounce. Setting `S.settings.calm` (Settings > Smooth motion) turns the extras off; system reduce-motion always wins. Test: `desk/test/flow_test.py` (10 checks).
  - **juice.js**: the "alive" layer after flow.js, compositor-only (transform/opacity, so it keeps pace with 60 to 360 Hz): lists glide to new places (FLIP), tap ripples and pointer glow drawn on fixed overlays (`.fxrip`, `.fxglow`; never inject children into buttons or rows), confetti on settle/square and sparks on add/save (`burst()`), tab icon pop, header lift on scroll, below-the-fold cards reveal on scroll (failsafe: nothing stays hidden). Sheets and modals spring in via CSS (`qsheet`, `qpop`). Don't put `touch-action:manipulation` on swipeable rows: it breaks swipe-to-remove. Honours Smooth motion off and reduce-motion. Test: `desk/test/juice_test.py` (14 checks).
  - **quiet.js**: the Quiet design home.
  - **motion.js**: transitions, haptics, FLIP sliders, sheets.
  - **notify.js**: notifications and reminders. `checkReminders` skips the demo.
  - **pro.js**: Pro and Max, paywalls, Premium screen, Year in review, Max themes.
  - **undo.js**: Spotify-style undo/redo, Recently deleted (30 days; a year with Max), swipe and long-press
    rows, pull to refresh, keyboard shortcuts.
  - **max.js**: Max Family, monthly budgets, subscription check-up, pay in parts, yearly statement.
  - **demo.js**: the one-minute demo, setup checklist, sample-data cleanup.
  - **desktop.js**, **mini.html**: desktop extras.
  - **voice.js**: copy bank.
  - **config.js**: `OWESTAR_SERVER` (set to https://owestar-chat.asteya.workers.dev; tests blank it via desk/test/serve_app.py), `OWESTAR_HOME` = website address.
- **One typeface in every theme: DM Sans** (Quiet, Soft, Match device, Liquid Glass, Material all use it; no SF/Inter switching). Never write `font: 600 13px/1 inherit`: `inherit` is not a valid family inside the shorthand and the browser drops the whole line (that is what made controls look cramped). Use font-weight/size/line-height plus `font-family:inherit`.
- **Styles:** `styles.css` = base + the **Quiet layer**. The Quiet layer is GENERATED: edit `quiet.css`, then
  regenerate:
  ```python
  t=open('desk/app/styles.css').read(); m='/* ===== QUIET LAYER (generated from quiet.css) ===== */'
  i=t.index(m); open('desk/app/styles.css','w').write(t[:i+len(m)]+'\n'+open('desk/app/quiet.css').read())
  ```
  Use `light-dark()` tokens so things work in both modes. Platform classes `plat-ios` / `plat-android` exist.
- **Design language:** `docs/design.md` (Quiet).
  - Colours: background #FAFAF8 / #0E0E10, one accent violet #5E43C8, green #16794A for money coming to
    you, rust #B4471B for money you owe.
  - DM Sans, one radius (12), spring motion `cubic-bezier(.22,1.28,.36,1)`, 150–300 ms animations.
  - Haptics only on real state changes.
  - The signature moment is "the square" (the star mark draws itself when a balance hits zero).
  - THE LOGO IS FIXED: the gradient star + orbit ring and white lowercase "owestar" from `brand/src.png`. Colours: navy #050611, purple #8A55FC to blue #4DA8FE, white. Never redraw it; use `owMark()`/`wordmark()`/brand files. The old ✳ and Owie are retired.

## Plans and prices (current)

- **Free forever:** splitting, scanning, chat, sync, exports, and five basic colour screen savers (Graphite, Violet, Ocean, Forest, Ember).
- **Pro:** $15/year, shown as $1.25/month. Trip reports, automatic reminders, every theme, the Dreamscape screen saver. 7-day trial.
- **Max:** $24.99/year, shown as $2.08/month.
  - Everything in Pro.
  - **Max Family** (share with up to 5 people, one-time `FAM-` codes).
  - **Monthly budgets** (warning at 80%).
  - **Subscription check-up.**
  - **Pay in parts** (reminder schedule).
  - **Yearly statement** (PDF + CSV).
  - **Year in review.**
  - **Max-only themes:** Gold, Aurora, Midnight (accent indexes 7–9).
  - **A year of Recently deleted.**
  - **Every screen saver** (all six live scenes). Tiers live in `saverenv.js` (`tier: 'free'|'pro'|'max'`), gated by `allowed()` in saver.js.
- Prices always show both ways (per month / per year toggle). Pro → Max upgrades the same Stripe subscription
  (prorated). `isPro()` / `isMax()` / `needPro(feature)` / `needMax(feature)` in pro.js.
- **Previews unlock Premium:** in the Claude artifact viewer (`PRO_PREVIEW`), Premium is unlocked for testing
  and "buying" just unlocks (`S.settings.previewTier`).

## Server (owestar-server)

- `/pro/status|checkout|upgrade|portal|redeem|webhook|family/*`: the Stripe flows.
  - Webhooks are signature-checked, applied once each, with a 7-day grace period when a payment fails.
  - Entitlements live in the `Ledger` Durable Object; Max Family is in its `fam` table.
- `/auth/google|apple/start|callback`, `/auth/result`, `/auth/claim`, `/auth/providers`: Continue with Google/Apple.
  - The browser signs in and the app polls `/auth/result?state=`.
  - The account key is sealed with `AUTH_SECRET` and filed under a hash of the provider ID, in the `Ids` Durable Object.
  - Trade-off, disclosed in privacy §3a: the server could unlock data for people who choose Apple/Google sign-in.
- Chat, sync, status and `/meta` are in `src/index.js`.
- Secrets, all set by deploy.sh:
  - `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_MAX`, `STRIPE_PORTAL_CONFIG`
  - `AUTH_SECRET` (never change it, or every linked sign-in breaks)
  - `GOOGLE_CLIENT_ID/SECRET`, `APPLE_CLIENT_ID/TEAM_ID/KEY_ID/PRIVATE_KEY`
- **Deploy:** `cd owestar-server && bash deploy.sh` (asks for the Stripe test key `sk_test_…`; test card
  4242 4242 4242 4242). Then `python3 desk/tools/set_server.py <server-url>` and rebuild everything.

## Website (cf/build/template.html)

- **Sections, in order:** scene (scroll hero), facts, uses ("Made for"), how (the chaos-cards animation:
  TAXES shake, IOU web, spiral, reveal), steps, try (live splitter with the liquid-glass tip slider), tour,
  fixed, pot, privacy, talk (Messages + the "React. Reply. Check the time." playground), compare, platforms,
  pricing (Free / Pro / Max with the per month/per year toggle), faq, get (Open the web app / desktop app).
  There is no waitlist anymore.
- CSS is layered in `<style id="owestar-layer">`, `owestar-detail`, `owestar-how`, `owestar-uses`,
  `owestar-get`, `owestar-tiers`, `owestar-chatplay`. Scroll animations are forward-only (`fwd()`).
  Honour reduced motion. Animations are spread across sections, never three in a row.
- **Hosting:** Cloudflare. Currently a Worker at **https://owestar.asteya.workers.dev** (older version).
  The plan is a Cloudflare **Pages** project so updates are drag-and-drop ("Create deployment" → drop the zip).
  When the Pages address exists, replace `https://owestar.asteya.workers.dev` across desk/app, cf/build,
  owestar-server and desk/main.js, then rebuild.
- `hello@owestar.app` is a placeholder email. Ask the owner for a real address.

## Testing

```bash
desk/test/dev-servers.sh      # starts app :8765, site :8790, Stripe mock :8811, OAuth mock :8813, wrangler dev :8787
cd desk/test && python3 demo_test.py   # etc.
```
Needs `pip install playwright && playwright install chromium`. Tests use Google Chrome if it's at
/usr/bin/google-chrome, otherwise Playwright's Chromium (set `CHROME=/path` to override). Screenshots go to
/tmp/t/.

| Test | Covers | Last result |
|---|---|---|
| `demo_test.py` | demo, setup checklist, sample data | 28/28 |
| `max_test.py` | Max Family, budgets, check-up, pay in parts, statement | 17/17 |
| `pay_app.py` | Pro and Max in the app | 25/25 |
| `pay_server.py` | Stripe server flows | 26/26 |
| `social_test.py` | Continue with Google and Apple | 16/16 |
| `chatx_test.py` | reactions and swipes | 12/12 |
| `chat_extras.py` | chat extras | 13/13 |
| `claim_test.py` | claim links | 7/7 |
| `e2e_live.py` | two devices: sign-in, sync, chat | 11/11 |
| `undo_test.py` | undo, redo, Recently deleted | 23/23 |
| `features13.py` | features | 29/29 |
| `resilience.py`, `offline_chat.py`, `sweep.py` | resilience, offline chat, styles × screens sweep | passing |
| `landing_test.py` | the website | 16/16 |
| `launch_test.py` | lost-phone restore with the account key, shared groups by link, two people editing, offline add and sync, account deletion | 16/16 |
| `pay_links_test.py`, `paylinks_test.js` | Venmo/PayPal/Cash App links and one-tap record | 8/8 |
| `post_launch_test.py` | trip exchange rates, repeats without duplicates, Splitwise import on welcome | 8/8 |
| `install_test.py`, `swipe_test.py` | install and update flow, download page; swipe-to-remove (phones) and Remove button (PC) | 16/16, 20/20 |
| `supabase_test.py` | Supabase client against a pretend Supabase (sign-in, ideas, votes, logs, encrypted backup) | 15/15 |
| `supabase/tests/rls.sql` | database safety rules on a real Postgres (see supabase/README.md) | passing |
| `quickadd_test.py` | no-group Add expense on phone and desktop | passing |
| `smoke2.js` | Electron smoke test: `xvfb-run -a npx electron --no-sandbox test/smoke2.js` | passing |

Test hooks:
- Under WebDriver the app still starts with the sample data, unless `window.__REAL_START = true`.
- Tests click `[data-a=startempty]` to skip the demo.
- `window.__PRO_PREVIEW = true` simulates the artifact preview.

## Claude artifacts (live previews, owner's claude.ai account)

| What | URL |
|---|---|
| Website | https://claude.ai/artifact/GMuAiSZfVymqauFcRgURHW |
| iPhone preview | https://claude.ai/artifact/8NKEgZVMhhXqum8QMC9TES |
| Android preview (public) | https://claude.ai/artifact/MraG4TXWfc7LJ1P5Eqxqoz |
| Premium preview | https://claude.ai/artifact/Hi4553VH7SDUAxCD6iNPY2 |
| Old app preview (Nov 30) | https://claude.ai/artifact/14qYXJLU3GP5MpH7s86y63 |
| Launch and money plan (EvenUp era, prices outdated) | https://claude.ai/artifact/UaHkRDBoYyfY9hXJX7wnuc |

Their current HTML is in `artifacts/` (owestar-website.html, owestar-ios.html, owestar-android.html,
owestar-premium.html, owestar-app.html), and `desk/pub/` holds the artifact form (index.html + app.html).

## Installing and updating (how people get the app)

- **Everyone can install from the web app**: `health.js` has `installApp()` (uses the browser's install prompt where it exists,
  otherwise shows the steps for iPhone Safari, Mac Safari, Android, Firefox) and `updateApp()` (desktop app: opens the download page,
  installed web app: reloads to the newest version, browser tab: installs). `/app/#install` opens the install step directly.
  `WEB_VERSION` in health.js must match `desk/package.json` or the web app shows a false "update available".
- **Website stays a normal tab; only /app/ is the app** (v1.6.8): both manifests have scope `/app/`, so the site is never captured into the app window. The "Open Owestar" button launches an installed app via `web+owestar:` and otherwise opens `/app/` (which offers install). Pin to dock on Linux: Settings > Pin to dock downloads `owestar-pin.sh` (writes `owestar-web.desktop` with `--class=owestar-web` + matching StartupWMClass, then adds it to GNOME favorite-apps). Old note: (`cf/owestar-site/install.js`, `sw.js`, `site.webmanifest`) test `install_site_test.py`.
- **Download page** (`cf/build/pages_extra.py`): big Install button, then desktop installers. It asks the GitHub API which files exist on
  the latest release and only links those; anything missing falls back to `app/#install`, so no link ever 404s. `?auto=1` starts the
  download for the visitor's platform (the desktop app's Update button opens this).
- **Installers** are built by `.github/workflows/release.yml` when a tag is pushed (`git tag v1.3.0 && git push origin v1.3.0`), on
  Linux x64, Linux ARM64, Windows and macOS runners. `desk/tools/name_release.py` gives them steady names
  (`Owestar-win-x64.exe`, `Owestar-mac.dmg`, `Owestar-linux-arm64.AppImage` …) so `/releases/latest/download/<name>` always works.
- **Website Pip** (`#wpip` in template.html): answers the FAQ (kept as + rows) and pricing, privacy, downloads and small talk. The FAQ
  comes from `content.json`, so editing it updates both.

## Open items (what's left before launch)

1. **Redeploy the server** (`bash deploy.sh`) so the sign-in result page uses the new logo; confirm `/auth/providers` answers.
2. **Website on Cloudflare Pages** (drag-and-drop updates) → replace the site address everywhere → rebuild.
3. **GitHub:** the owner wants everything pushed to a **public** repo `asteya01/owestar`.
   ```bash
   gh repo create asteya01/owestar --public --source . --push
   ```
   or create the repo at github.com/new, then `git remote add origin … && git push -u origin main`.
   Never commit .dev.vars, .p8 or keys.
4. **Real contact email** instead of hello@owestar.app.
5. **Google sign-in:** Google Cloud OAuth client. **Apple sign-in:** paid Apple Developer account. Both are set up
   through deploy.sh. Swap in the official sign-in button art.
6. **Stripe live mode** once the business is verified (run deploy.sh again with `sk_live_…`).
7. **Store apps:** see `desk/store/STORES.md` (Capacitor config, listing copy, accounts; App Store / Play need their own in-app purchase for Pro/Max).
   Code-sign Windows, notarize macOS. Have a lawyer read privacy.html and terms.html.

## How to work on this project

- Before editing, read the files you'll touch. Keep changes in the right feature file, extend via wrappers.
- After any app change: build everything (above) → run the related tests → screenshot desktop (1280×860) and
  phone (390×844), light and dark → check the website if touched (`landing_test.py`).
- Write user-facing copy in Owestar's voice: short, warm, specific. Sentence case, no jargon.
- Tell the owner plainly what changed and what (if anything) they need to do.

## Monorepo, phone apps and editing (v1.6.0)

Open `Owestar.code-workspace` in VS Code. Guides: `README-VSCODE.md`, `docs/EDIT-GUIDE.md` (how the owner changes things), `docs/STORE-LAUNCH.md`.

- `packages/core` (`@owestar/core`, TypeScript, vitest `npm test`, 17 checks): money (`parseAmount`, `divide`), `shares`, `balances`/`settleUp`, insights/CSV, `config.ts` (**brand, plans, prices, Pip wording, onboarding: the owner's edit-me file**), `pip.ts` (Pip brain port), `permissions.ts` (reads `config/permissions.config.json`), `billing.ts` (BillingProvider), `theme.ts`.
- `packages/mobile` (`@owestar/mobile`, React Native screens shared by both phones): zustand store persisted in AsyncStorage, Reanimated press/rise/count-up, haptics only on real changes, Face ID/fingerprint lock, privacy cover, permission center, Pip chat, Owe & pay with Venmo/PayPal/Cash App links, Insights (svg bars), paywall using `billing/revenuecat.ts`.
- `apps/ios`, `apps/android` (Expo): `app.config.js` calls `scripts/appconfig.js`, which injects iOS usage strings and Android permissions from `config/permissions.config.json`. Check: `cd apps/ios && npx expo export --platform ios` (also android). `npm run doctor`, `npm run permissions:apply`.
- **Payments:** laptop/web = in-app Stripe card form (`desk/app/checkout.js`, server `GET /pro/config`, `POST /pro/intent`, secret `STRIPE_PUBLISHABLE` set by `payments-setup.mjs`; `S.settings.hostedCheckout` forces the old hosted page; fallback automatically when config missing, in previews and store builds). Phones = App Store / Google Play billing through RevenueCat (store rules forbid cards for in-app subscriptions). Tests: `checkout_test.py` (13), `pay_server.py` (32), `pay_app.py` (25).
- **Permissions text:** single source `config/permissions.config.json`; `desk/tools/sync_permissions.py` validates it and writes `desk/app/perms.data.js` (run by every web builder); `desk/app/perms.js` is Settings > Permissions.
- Not verified on real hardware: phone apps were only bundled (expo export) and type-checked; no simulator here.
- **Owner notifications:** `owestar-server/src/notify.js` sends ntfy pushes (secret `NOTIFY_TOPIC`, set by `notify-setup.mjs`, optional `NOTIFY_SERVER`) from the Stripe webhook for new subscribers, payments, failures, cancels, refunds, disputes. No topic = silent. Never throws.
- **Running the phone apps:** `npm run web` (browser, react-native-web, verified with Playwright: onboarding, group, add expense, Owe, Insights, Pip, Settings, paywall, dark mode) and `npm run phone` (Expo Go via tunnel). Guide: `docs/RUN-PHONE-APPS.md`. React Navigation v7 rule: to reach a tab from a stack screen use `navigate('Tabs', {screen, params})`. The Add tab stays mounted, so its state is derived from current groups. `__DEV__` paywall unlocks when no RevenueCat key.
- **Phone apps are the REAL app in a native shell (v1.6.1).** `desk/web/build_native.py` packs `desk/app` into `packages/mobile/src/web/appHtml.ts` (generated, do not edit) plus `out/owestar-native-app.html`. `packages/mobile/src/Shell.tsx` loads it in a react-native-webview (`Shell.web.tsx` = iframe for `npm run web`); the bridge is `desk/web/native_pre.js` (saved data mirror, Notification shim, links, downloads, share, status-bar colour, safe-area insets) and `native_post.js` (haptics, App Store/Play purchases via `__rpc('buy')` + `__nativeTier`, Face ID lock toggle in Settings, Android back). Re-run `python3 desk/web/build_native.py` (or `npm run native:build`) after ANY change in desk/app. The old all-native RN screens still exist (`EXPO_PUBLIC_NATIVE_SCREENS=1`). Receipt-scanner engine files load from the website's /app/vendor on first use. The WebView bridge was verified in a browser with a fake `ReactNativeWebView`; real iPhone/Android untested.

## v1.6.2: phone window, Pip makes things, steadier motion
- `npm run phone` = `scripts/phone.mjs`: starts Expo web, waits, then opens a Chrome app window (own profile) showing `scripts/phone/frame.html`, an iPhone 15 Pro / iPhone SE / Pixel 8 frame around the app at `localhost:8081/?frame=ios&top=54&bottom=34`. `Shell.web.tsx` reads those query values and injects `__PLAT` and `__INSETS` so the app leaves room for the pretend status bar. No Expo login. `phone:device` = LAN QR for Expo Go, `phone:tunnel` needs `npx expo login`.
- Stripe: if the server has no `STRIPE_PUBLISHABLE`, checkout falls back to Stripe's hosted page. Fix with one command: `npm run server:stripe` (`owestar-server/stripe-key.mjs`: stores the public key as a Cloudflare secret and deploys the newest server). On localhost the app shows that command in a toast instead of redirecting.
- Demo: `demoSpot` now tracks its target every frame (it used to measure while the screen was still sliding in, so the highlight sat off-centre). Test: `desk/test/demo_center_test.py`.
- Pip: `pcMake` in pipchat.js turns "make a group with a new friend named Jimmy", "add friend Mark", "add Dana to Ski trip" into real changes with an Undo toast. Test: `desk/test/pip_make_test.py`.
- Motion: real spring easing (`SPRING`, `SPRING_SOFT` in motion.js, `--spring` in quiet.css as CSS `linear()`, bezier fallback). `render()` restores scroll with `behavior:'instant'` (a smooth restore made every redraw flash to the top). Long lists use `content-visibility:auto`. `sdate` uses one cached `Intl.DateTimeFormat`.

## v1.6.3: premium phone window
- `scripts/phone/frame.html`: iPhone 15 Pro (titanium rail, Dynamic Island, side buttons), iPhone SE (home button) and Pixel 8 (punch-hole). Toolbar: device, colour swatch, Auto/Light/Dark app theme, Reload, Browser. Power button (or key P) sleeps/wakes. Status bar and home indicator follow the app colour.
- **Owestar Island hover is iPhone 15 Pro only** (`?island=1` → `window.__FRAME`): island.js `frameHover()`. Rest on the island: peek, then open; leave: closes; click pins it. Class is `owf` (NOT `frame`: styles.css already has a scanner `.frame` with a 999px dim shadow that once greyed the whole app).
- `native_pre.js` applies safe-area insets in the browser phone window too (header no longer sits under the status bar).
- Test: `desk/test/phone_frame_test.py` (9 checks; needs Expo web on :8081).

## v1.6.4: the "switch from Splitwise" release (wow.js)
- `desk/app/wow.js` (after juice.js) holds the headline features; its buttons use `data-w="…"` (handled by one capture-phase click handler). Home has three new tiles (Import Splitwise, See the magic, Badges); the quick-action grid is 3 columns.
- **Splitwise importer** (`wowImportOpen`, multi-file drop zone, "Try it with a sample trip"), also the last button of the demo finale (`data-d="import"`). **See the magic** (before/after payment graph), **Badges** (12, streak, toast waits until no other toast is showing), **Who carries the group** (Insights card), **Recap picture** (1080×1350 canvas, Save/Share).
- **Vibes** (`VIBES`, class `vibe-<id>` on `#app`, picker at the top of Appearance) and **Liquid glass** (`lg` class on quiet screens, `S.settings.liquid`; styles in the LIQUID GLASS block of quiet.css; floating capsule tab bar; scroll gradient fade via `--ft/--fb` mask on `.body`).
- **In-app dropdowns**: native `<select>` popups are replaced by a themed `.wsel` list inside `#app`/`#saver`, so they stay inside the phone.
- Cancel/Continue rows (`.mft`) are full width on phones. Website: the "Everyone's square." overlay now uses the real mark (`#ow-mark`), not the old asterisk.
- Test: `desk/test/wow_test.py` (20 checks).

## v1.6.5: leaderboard, cloud chat, heavy authentication (wow2.js, sbchat.js)
- `desk/app/wow2.js` (after wow.js): **Leaderboard** (home tile `data-w="board"`, animated podium with `pipFeel(size, 'joy'|'glee'|'proud')`, three happy Pips; User1/2/3 are PLACEHOLDER preview rows in `LB`, not real users, swap for real data when the server has a board). **App lock hardening**: passkey (WebAuthn ES256, verified locally; `S.settings.lock.pk`), lockout after 5 wrong PINs (30 s, 1 m, 5 m, 15 m, 1 h, saved in localStorage `owestar.lockfail`), optional erase after 10 wrong PINs (`L.wipe`). Lock screen now has its own opaque tokens (it used to be see-through). **Email a reminder** in the request modal (only when signed in to Supabase; posts to the server `/mail/remind`). **What's new** after an update (`S.seenVer`, `WOW_VER` must match the app version) and **Tell a friend** card after a group lands on square (≥3 expenses, 45-day gap).
- `desk/app/sbchat.js`: `sbchat://cloud` transport. `SBSocket` mimics the WebSocket chat.js expects, using Supabase Realtime (postgres_changes, broadcast typing/read, presence) with REST fallback and 3 s polling. Messages stay AES-GCM ciphertext (`iv`, `c`); the database never sees text. New chats default to it when signed in (`S.settings.chatBackend==='classic'` keeps the Worker chat). Database: `supabase/migrations/0002_chat.sql` (rooms, members, messages, RLS, slow mode, `join_room` RPC). Realtime must be enabled for `chat_messages`.
- `desk/app/supabase.js`: two-step sign-in (TOTP MFA: enrol with QR, verify, remove), sign out everywhere, client throttles on codes.
- `owestar-server/src/mail.js`: `/mail/remind` and `/mail/cancel` through Brevo. Needs a valid Supabase session, 20/day per user, 3/day per recipient. Secret via `npm run server:mail`; fill `MAIL_FROM`, `MAIL_FROM_NAME`, `SUPABASE_URL`, `SUPABASE_ANON` (public anon key only) in `wrangler.toml`, then redeploy.
- Store: `desk/store/STORES.md` now has the keyword-first App Store search plan.
- Tests: `wow2_test.py` (20), `sbchat_test.py` (17, fake Realtime + mocked REST), `auth_test.py` (22). In settings tests read `document.body.textContent` (content-visibility hides offscreen text from `inner_text`).
- Honest status: chat, MFA and mail are tested against mocks only. Not yet run against a real Supabase project or real Brevo.

## v1.6.6: store preparation, Vibes fix, dock pin
- **Vibes** only dress the Quiet look. Picking one now switches Look to Quiet (with Undo) so it never silently does nothing (it did for "Match device", the default on Linux).
- **Pin to dock for the web app** (`wow2.js` `wowDockOpen`): steps per OS plus a downloadable `owestar.desktop` launcher (opens `--app=<site>/app/` in Chrome/Edge). The desktop app keeps its own one-click pin.
- `desk/app/storeprep.js` (after sbchat.js): paywall footer (renewal terms, Terms, Privacy, Restore), Settings rows (Report a problem with version info, Privacy policy and terms, Rate Owestar only in store builds with `OWESTAR_STORE_URL`). Stripe wording is hidden in store builds (`pro.js`).
- **Chat moderation** (Apple guideline 1.2): message menu has Report this message (mailto with the text the person chooses to send) and Hide <name> on this device (`S.blocked[devId]`, filtered in `chatScreen`; chat menu "People you hid" restores them).
- `config.js` has `OWESTAR_EMAIL` and `OWESTAR_STORE_URL`. One-command helpers: `desk/tools/set_email.py you@x.com` (replaces the placeholder everywhere), `desk/tools/rebuild_all.sh` (every build + the site zip), `desk/tools/store_check.py` (fails if a store build shows Stripe/checkout wording, shows buy buttons, or lacks paywall terms/privacy/support), `desk/tools/store_shots.py` (captioned screenshots at store sizes, plain ones in `plain/`), `desk/tools/store_video.py` (`out/store-preview.mp4`, 886x1920).
- Docs: `docs/APP-STORE-LISTING.md` (every field, privacy answers, review notes) and `docs/APP-STORE-STEPS.md` (the owner's ordered steps). Privacy policy gained 3c (optional cloud account, email reminders), 3d (reporting and hiding) and a `#delete` anchor; have a lawyer read it.
- Tests: `store_prep_test.py` (9), `wow2_test.py` (22).
- **Max artifact** is its own build: `desk/web/build_max.py` + `max_boot.js` -> `desk/pub/max/index.html` (opens with `__PRO_PREVIEW` set in `<head>` and `previewTier='max'`, so every Max feature, theme and all six screen savers are unlocked). The Premium artifact (`build_premium.py`) is the one that opens locked on the plans. Publish Max from `desk/pub/max/`, not `desk/pub/premium/`. `rebuild_all.sh` builds it.

## v1.6.7: accent paints the app, neutral Liquid Glass, Pro/Max perks
- `desk/app/glass.js` (after storeprep.js): its `#glass-css` loads after quiet.css and wins by selector weight. (1) **Accent paints the whole app**: `--bg/--side/--s1..3/--line/--p-soft` are mixed from `--p`, plus an accent wash (not applied when a Vibe class is on). (2) **Liquid Glass is neutral** (no blue): glass only on controls (tab bar capsule, toast, chips, dropdowns, sheets), content cards stay solid; specular rim, pointer-following light on the tab bar (`--lx/--ly/--lo`), press swell, materialize animation, reduced-transparency fallback, Android flat bar kept. (3) **Lensing** (Chromium only): canvas displacement map + SVG `feDisplacementMap` per element size, applied to `.tabs,.toast`; Safari/Firefox get plain blur. An approximation, not tested on real devices.
- `desk/app/perks.js` (after glass.js): **Pro**: Any colour (`S.settings.customHex`, applied in an `applyTheme` wrapper), Spending forecast (top of Insights, blurred with an Unlock button on Free). **Max**: Private mode (`S.settings.hideAmt`, class `hideamt` blurs amounts until press/hover), Pip's wardrobe (`S.settings.pipScarf`, regex swaps the scarf gradient in `pip()`), Smart rules (`S.rules` keyword → category, consulted first by `guessCategory`). Entry points: Home tile `data-w="perks"`, Settings rows, the Perks sheet. `FEATS` and `PRO_WHY` gained the new entries. Test: `desk/test/perks_test.py` (18 checks).

## v1.6.9: Leaderboard section, quests, Who pays?, Nudge writer (board.js)
- `desk/app/board.js` (after perks.js): a real **Leaderboard screen** (`route.v==='board'`, `boardScreen`; NAV and the wide topbar got a Leaderboard tab, phones reach it from the Home tile `data-w="board"`, which now goes to the screen instead of the old modal; `wow2.js` `wowBoard` still exists). Points are worked out on-device from group expenses: 10 per expense logged, 30 per payment, 100 when a group is fully square (this calendar month). Podium reuses the `lb-*` classes with `pipFeel`; with fewer than two people it shows the User1/2/3 SAMPLE board with a note.
- **Levels** (`BD_LEVELS`, XP = all-time points + `S.xpBonus`), **streak** (weeks in a row with something logged or settled), **weekly quests** (`S.quests = {wk, done}`, Claim adds XP), **Who pays?** roulette (weighted by who has paid least vs their share), **Nudge writer** (five tones; Gentle/Funny free, Pirate/Formal/Dad joke Pro), **Group league** tab (Pro), **Trophy shelf** (last 3 months' champions, Max). Handlers use `data-b` on a window capture click listener.
- Test: `desk/test/board_test.py` (24 checks).

## v1.7.0: Add friends and Locks (locks.js)
- `desk/app/locks.js` (after board.js). **Add friends sheet** (`afOpen`, every Add friend button on the Friends screen opens it; "Add one with email and payment details" still reaches the old form): type or paste several names, optional "Add from contacts" (`navigator.contacts.select`, Chromium on Android only; other browsers show a hint), duplicate/known friends flagged, optional "also make a group" with a suggested name. The demo has a last step about it and its end card has an **Add friends** button (`data-d="friends"`) that lands on Friends with the sheet open.
- **Locks** live on the group as `g.locks` and sync with shared groups (`gsMerge` is wrapped: locks are unioned by id, votes unioned). A lock's state is NEVER stored: `lkState(l)` works it out from `approvals`, `declined`, `unlock`, `ended`, `cancelled`, `ends`. Two kinds: **shared** (everyone in `parties` must approve; everyone must vote to unlock) and **keeper** ("Keep me honest": `keeper` holds the key to `target`'s features; the keeper alone can unlock; the target can only ask). What can be locked: add, edit, delete expenses, record payments. Many locks per group are fine.
- Consent: pending until every party has said yes. Answer on the other person's own device (shared group, notification + request card), or **hand the phone over** (`via:'phone'`), or in previews (`PRO_PREVIEW`, local groups) the others answer by themselves after ~2.6 s.
- Enforcement wraps `openAdd`, `saveExpense`, `recordPayment`, `qxSave` and a capture click guard for delete; it only applies on the device of the locked person (`me(g)`). Locks work inside Owestar only and cannot control other apps on a phone (that would need Apple Screen Time / Android Digital Wellbeing in a native build).
- UI: Friends screen = original on the left, **Locks card** in the right column (`.dash > .col.aside`, stacks under the list on phones with a Locks jump button), group screen shows a strip when a lock is on, buttons use `data-l` with one capture click listener.
- Tests: `desk/test/locks_test.py` (67 checks, phone and desktop, merge, preview, demo button).

## v1.8.0: Crystal materials (crystal.js)
- `desk/app/crystal.js` (after locks.js) is ONE material engine for everything that is glass: the Quiet look with Liquid glass on, and the Liquid Glass look (`#app.screen:is(.quiet.lg,.glass)`, written as `CG` inside the file). It sits on top of glass.js and wins by selector weight. Design notes in VoltAgent/awesome-design-md were used as PRINCIPLES only (frosted bars, hairline ladders, tinted layered shadows, mesh as depth, tabular money, pill controls, accent only for focus), rendered in Owestar's ink and violet. Never copy a brand's look.
- **Tokens, not styles**: every material is a block of `--cg-*` variables (`--cg-card`, `--cg-ctl`, `--cg-hair`, `--cg-rim`, `--cg-lift`, `--cg-float`, `--cg-blur`, `--cg-wall-a..d`, `--cg-r`). Materials: Crystal (free, default), Parchment (free, forced light), Aurora (Pro), Obsidian (Pro, forced dark), Pulse (Max, forced dark). Setting `S.settings.material`; class `mat-<id>` on `#app` (applyTheme wrapper); Pro/Max materials fall back to Crystal when the plan is missing. Forced schemes are set as `app.style.colorScheme` because render() writes an inline style.
- **light-dark() only takes colours** (not percentages): write `light-dark(color-mix(... 30% ...),color-mix(... 40% ...))`. A percentage inside it silently drops the whole declaration (that is why the mesh once vanished).
- **Performance rules**: real backdrop blur only on the tab bar, the header once scrolled, toasts and sheets. Cards are faux glass (translucent gradient + inset rim, no blur). The wallpaper mesh is a fixed `::before` that moves with transform only. A frame governor (4.5 s after start, or first scroll) switches `html.cg-lite` on and remembers it in localStorage `owestar.cg.lite` when over 40% of frames take longer than 26 ms. Settings > Appearance > Material has "Lighter glass" (`S.settings.cgLite` null = automatic). Reduced transparency and reduced motion are honoured. Android keeps its flat tab bar.
- Pointer/finger spotlight on cards (`--mx`, `--my`, registered `@property --cgl`), tabular figures everywhere, tight tracking on big numbers, pills for controls.
- Test: `desk/test/crystal_test.py` (60 checks: every material, tiers, forced schemes, contrast, lite mode, picker, light and dark, phone and desktop).

## v1.9.0: growth services (growth.js, speak.js, gpuscan.js, server rc/stt/ai)
Guide for the owner: `docs/GROWTH-SETUP.md`. One command stores the keys: `npm run server:growth` (`owestar-server/growth-setup.mjs`, secrets only, nothing in files).
- **RevenueCat**: `owestar-server/src/rc.js` (`POST /pro/rc/webhook`, auth secret `RC_WEBHOOK_AUTH`; `POST /pro/rc/sync` pulls with `RC_SECRET`). Ledger entitlements gain `src` (`stripe|rc`) and `rc_ts`; stale events ignored, a running store subscription is not cancelled by old Stripe events. **Every customer is RevenueCat user = their own Pro ID** (the shell once used one shared id for everybody: fixed). `desk/web/native_post.js` does store-first sync; it never downgrades unless the server says `configured`.
- **Say it (Deepgram)**: `owestar-server/src/stt.js` (`POST /stt`, secret `DEEPGRAM_API_KEY`), `desk/app/speak.js`. Quotas via `src/limits.js` (`takeQuota`, Ledger table `uses`): Free 8 / Pro 200 / Max 1000 a month, plus daily caps (env `STT_*`).
- **Read it sharper (Modal)**: `owestar-server/src/ai.js` (`POST /ai/receipt`, secrets `MODAL_RECEIPT_URL`, `MODAL_KEY`, `MODAL_SECRET`), GPU code `owestar-server/modal/receipts.py` (Qwen2.5-VL-7B Apache-2.0; never the 3B, non-commercial), `desk/app/gpuscan.js`. Free 2 / Pro 15 / Max 60 (env `AI_*`). Needs a one-time consent (`S.settings.gpuOk`).
- **PostHog**: `desk/app/growth.js`, opt-in, anonymous, whitelist of events and fields; dormant until `OWESTAR_POSTHOG.key` (set with `desk/tools/set_posthog.py`, only `phc_` keys). Never add names, amounts or text to events.
- **Fly.io / Vercel** are optional configs only (`owestar-server/fly/`, `deploy/vercel/`); Cloudflare stays the host. Untested on those services.
- Microphone permission added to `config/permissions.config.json` (iOS usage text, Android RECORD_AUDIO); the site header allows the mic only under `/app/`.
- Tests: `growth_server.py` (57), `growth_app.py` (78), `native_bridge_test.py` (8). dev-servers.sh starts `mock_growth.py` (:8815) and passes the fake keys.
- Honest status: all vendors tested against fakes only; Modal file not run on real Modal; nothing run on real iPhone/Android. Phone WebViews also need the OS to grant the mic to the WebView (check on a real device).
