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
- **Keywords (iOS, 100 chars):** split bills,expenses,roommates,trip,group,venmo,paypal,settle up,receipt scanner,tally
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
