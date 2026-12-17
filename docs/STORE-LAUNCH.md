# Putting Owestar on the App Store and Google Play

## What you need once
| Thing | Cost | Why |
|---|---|---|
| Apple Developer account | $99 / year | App Store |
| Google Play Console account | $25 once | Google Play |
| Expo account (expo.dev) | free | builds the phone apps in the cloud, so no Mac is needed |
| RevenueCat account (revenuecat.com) | free to start | handles Apple/Google subscriptions |
| A real support email | | replace `hello@owestar.app` in `config/permissions.config.json` |

## How the in-app checkout works (important)
- **Laptop and web:** a card form appears inside the app (Stripe).
- **iPhone and Android:** Apple and Google **require** their own payment sheet for subscriptions sold inside their apps, and they reject apps that take cards directly for this. So the phone apps show the App Store / Google Play sheet inside the app. The person never leaves the app, and you never see their card. Apple and Google keep 15% (small business program) of the $15 / $24.99.

## Steps
1. `npm install`, then `npm run doctor`.
2. In App Store Connect and Play Console create two yearly subscriptions: `owestar_pro_yearly` ($14.99 or $15) and `owestar_max_yearly` ($24.99), each with a 7-day free trial. (Names are `PRODUCT_IDS` in `packages/core/src/config.ts`.)
3. In RevenueCat: add both apps, connect the products, create entitlements `pro` and `max`, an offering with packages `pro` and `max`. Copy the **public** SDK key for each platform into `apps/ios/.env` and `apps/android/.env` as `EXPO_PUBLIC_RC_KEY=...` (public, but still don't commit it).
4. `npm run permissions:apply` and read the permission wording one more time.
5. `cd apps/ios && npx eas build --platform ios --profile production`, then `npx eas submit --platform ios`. Same for `apps/android`.
6. Fill in store listings from `desk/store/STORES.md`, upload screenshots from `python3 desk/tools/store_shots.py`, and set the privacy answers from the `dataSafety` block in `config/permissions.config.json`.
7. Have a lawyer read `privacy.html` and `terms.html`.

## Before you hit submit
- Test a purchase with a sandbox tester (Apple) and a licence tester (Google).
- "Restore purchases" must work (it's in Settings and on the paywall; reviewers check).
- The privacy policy link must open.
