# Putting Owestar in the App Store and Google Play

Everything the apps need is already here: one app (`desk/app`), the icons (`desk/store` and `desk/build/icons`) and the server.
Store publishing itself needs **your accounts** and a **Mac for the iPhone build**, so these steps are for you to run once.

## Accounts you need
| Store | Cost | You also need |
|---|---|---|
| Apple App Store | $99 / year (Apple Developer Program) | A Mac with Xcode (iPhone apps can only be built there) |
| Google Play | $25 once | Any computer with Android Studio |

## Build the two apps (about 15 minutes each, after the accounts exist)
```bash
cd owestar/desk/store
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android @capacitor/splash-screen
cp -r ../app ./app                       # the web app, offline and self contained
npx cap init Owestar com.owestar.app --web-dir app   # skip if capacitor.config.json is already here
npx cap add ios && npx cap add android
npx cap sync
npx cap open ios        # Xcode: set your Team, then Product > Archive > Distribute to App Store Connect
npx cap open android    # Android Studio: Build > Generate Signed Bundle (.aab) > upload to Play Console
```
App icons: use `desk/store/icon-1024.png` (square, no rounded corners) for both stores. Splash colour: `#050611`.

## The one rule that changes how Pro and Max work
Apple and Google require that digital upgrades bought **inside** an app use their own payment (StoreKit / Play Billing, 15 to 30% fee).
The Stripe checkout we built is correct for the website, the desktop apps and the web app. For the store builds either:
1. Add in-app purchases (the simplest route is RevenueCat, which handles both stores and can unlock Pro/Max on the server we already run), or
2. Ship the store apps **without** the upgrade button (people who bought on the website still unlock Pro/Max by signing in), and add purchases later.
Option 2 is the fastest way to a first release. Tell Claude Code "hide the upgrade buttons when running inside Capacitor" and it will do it.

## What the store pages ask for (copy you can paste)
- **Name:** Owestar
- **Subtitle (iOS, 30 chars):** Everyone square, every time
- **Short description (Play, 80 chars):** Split trips, rent and dinners with friends. See who owes what.
- **Keywords (iOS, 100 chars):** see docs/APP-STORE-LISTING.md (no brand names: Apple rejects other companies' trademarks)
- **Category:** Finance (iOS) / Finance (Play)
- **Privacy policy URL:** https://owestar.asteya.workers.dev/privacy.html
- **Support URL:** https://owestar.asteya.workers.dev/
- **Age rating:** 4+ / Everyone
- **Data you collect:** none linked to identity by default. If people sign in with Apple/Google or sync, the account email is stored. Messages are end-to-end encrypted.
- **Sign in with Apple:** already included, which Apple requires because Google sign-in is offered.
- **Screenshots:** iPhone 6.7" (1290x2796), iPhone 6.5", iPad 12.9" if you tick iPad; Android phone 1080x1920 or taller. Take them from the phone artifacts or the simulator.
- **Review notes for Apple:** "No account is needed. Tap Get started, then Skip, to use the app. Sample data can be reset in Settings."

## Before you submit
- Replace `hello@owestar.app` with an email you read (search for it in `cf/build/pages.py`).
- Run the app on a real phone once (TestFlight on iPhone, an internal test track on Android).

## Things that need the native store apps (the web app can't do these)
- **Push when the app is closed** ("Sam added Dinner"). The web app already tells you the moment you open it, and shows a notification while it's running in the background. For true push, add Capacitor's Push Notifications plugin (Apple APNs key + Firebase for Android). The server then needs one small job: when a shared-group vault changes (`PUT /v/<id>`), send a silent "something changed" ping to the group's registered devices. Nothing readable needs to be in the ping, so end-to-end encryption stays intact.
- **Home-screen widget with your balance** (WidgetKit on iPhone, Glance on Android). It reads a small number the app writes to shared storage each time it syncs.
- **Real Dynamic Island Live Activity** (a settle-up in progress that stays after you leave the app). Needs ActivityKit in the iPhone app. The in-app Owestar Island pill is the web version of this.
- **Account deletion** (required by both stores) is in Settings → Delete my account and data. The server must be redeployed (`bash deploy.sh`) so it can erase the synced vault and the Apple/Google link.

---

## Added in v1.5.0: store-ready extras

**Store-build mode (already in the app).** `desk/app/qol.js` notices when the app runs inside Capacitor (the App Store and Play builds) and hides every
upgrade, price and checkout button, which is the "ship without the upgrade button" route above. Nothing else changes. People who already have Pro or Max
unlock it with **Settings > Restore purchases** or a license key. You do not need to ask anyone to edit code for this.
To preview it in a browser, open the app and run `window.__STORE_BUILD = true` before it loads.

**Screenshots, made for you.** Run `python3 desk/tools/store_shots.py` (start `sh desk/test/dev-servers.sh` first). It saves six screens at every size the stores ask for into
`out/store-screenshots/`: `iphone-6.7` (1290x2796), `iphone-6.5` (1242x2688), `ipad-12.9` (2048x2732) and `android` (1080x2400). Upload them as they are.

**Apple privacy manifest.** Copy `desk/store/PrivacyInfo.xcprivacy` into the Xcode project (`ios/App/App/`) and tick it for the App target. It says: no tracking, and the only data kept is the
account email for people who sign in.

**Permission texts (Xcode > App > Info).** Add these three, Apple rejects the build without them:
- `NSCameraUsageDescription`: "Owestar uses the camera to scan receipts. Photos are read on your device and never uploaded."
- `NSPhotoLibraryUsageDescription`: "Pick a receipt photo or a profile picture. Nothing leaves your device."
- `NSFaceIDUsageDescription`: "Unlock Owestar with Face ID."

**Android (`android/app/src/main/AndroidManifest.xml`).** Needs `CAMERA` and `POST_NOTIFICATIONS`. In Play Console fill Data safety with: no data sold, no data shared, data encrypted in transit,
users can request deletion (Settings > Delete my account and data), and the privacy policy URL above.

**Already in the app and required by the stores:** delete my account and data, Sign in with Apple next to Google, restore purchases, privacy cover, Pin/Face ID app lock, offline use, and
share/help links.


## App Store search (ASO) — the keyword-first method
From the "build and ship fast" interviews: people search for the *problem*, so start from keywords, not the name. 75% of downloads begin with a search.
Re-check these with an ASO tool (Astro, AppFigures, Apple Search Ads) before every release: you want keywords with real popularity and low difficulty,
where the top apps have few ratings or an old release date. Never put another company's trademark in your keywords (Apple rejects it).

| Field | Limit | Text | Length |
|---|---|---|---|
| Name | 30 | Owestar: Split Bills & Trips | 28 |
| Subtitle | 30 | Group expenses, settle up fast | 30 |
| Keywords | 100 | roommates,rent,iou,shared,receipt,scanner,splitter,calculator,vacation,debt,tracker,dinner,owe,money | 100 |

Rules: don't repeat a word that is already in the name or subtitle; commas only, no spaces; singular words cover plurals.
Description: write it naturally and readable, with the keywords in it (Apple weighs it lightly; people read it).
Screenshots: first three carry the whole pitch. Show (1) one tap settle-up, (2) the Leaderboard and Pip, (3) scan a bill. Look at the top three competitors' screenshots only to see which *values* they lead with, then use Owestar's own look.
Review prompt: only after a success (the "Tell a friend" card appears after a group lands on square, at most every 45 days). Never when something just failed.
Update often: a listing whose last update was 30 days ago looks dead. Ship small updates and keep "What's new" honest.

## Privacy answers added in 1.9.0
- **Audio data**: collected only when the person taps the microphone in Say it; sent to a speech-to-text service to transcribe; not stored; not linked to identity; not used for tracking.
- **Usage data / analytics**: only if the person says yes; anonymous (no name, no amounts, no text); not linked to identity; not used for tracking.
- **Purchases**: tracked by RevenueCat with a random plan ID, not a name.
- Microphone usage text is `permissions.microphone` in `config/permissions.config.json`.
