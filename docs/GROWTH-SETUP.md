# Growth setup: turning on the money-making extras (v1.9.0)

Everything below is optional and the app works without it. Each piece has its own free tier, and every one is protected by limits so a surprise bill is not possible.

## What each service is for
| Service | What it does for you | Cost |
|---|---|---|
| **RevenueCat** | Makes iPhone and Android purchases work, and tells your server who paid so Pro/Max follows the person everywhere. Required to sell Pro/Max in the App Store and Google Play. | Free until $2.5k a month of revenue, then 1% |
| **PostHog** | Shows where people drop off (which screens, where they hit the paywall). Opt-in and anonymous. | Free up to 1M events a month |
| **Deepgram** | "Say it": speak an expense. Free users get 8 a month, which is a taste that sells Pro. | About $0.0008 per 10 second clip |
| **Modal** | "Read it sharper" receipt reader on a GPU. Free users get 2 a month. | $0.74 an hour only while working, shuts itself off after 60 s |
| **Fly.io, Vercel** | Not needed. Cloudflare already hosts the server and site for free. Configs are in `owestar-server/fly/` and `deploy/vercel/` if you ever want them. | $8.78 / $20 a month |

Monthly limits (change with Cloudflare variables): voice Free 8, Pro 200, Max 1000. Sharper receipts Free 2, Pro 15, Max 60. There are also daily caps for the whole app and for each network, so a bot cannot run up the bill.

## 1. RevenueCat (do this before the App Store)
1. Make a free account at revenuecat.com and create a project.
2. Add the App Store app and the Play Store app.
3. Products: `owestar_pro_yearly` ($15) and `owestar_max_yearly` ($24.99). Create the same ids in App Store Connect and Google Play.
4. Entitlements: `pro` (attach the pro product) and `max` (attach the max product, and the pro one too). Put both products in the default Offering as packages.
5. Project settings > Restore behavior: **Transfer to new App User ID**.
6. Copy the **public** SDK keys (start with `appl_` and `goog_`) into `EXPO_PUBLIC_RC_IOS` and `EXPO_PUBLIC_RC_ANDROID` (see `docs/STORE-LAUNCH.md`). Public keys are safe to put in the app.
7. Run `npm run server:growth`, paste the **secret** key (starts `sk_`). It prints a webhook header value.
8. In RevenueCat > Integrations > Webhooks, add `https://<your server>/pro/rc/webhook` with that header value as Authorization.

## 2. Deepgram (voice)
Make an account at console.deepgram.com (it includes free credit), create an API key, and paste it when `npm run server:growth` asks.

## 3. Modal (sharper receipts)
1. `pip install modal`, then `modal setup`.
2. `modal deploy owestar-server/modal/receipts.py`. It prints an address ending in `.modal.run`.
3. In Modal > Settings > Proxy Auth Tokens, create a token (a `wk-` id and a `ws-` secret).
4. Run `npm run server:growth` and paste the address, id and secret.
The first receipt after a quiet spell takes up to a minute while the GPU wakes. This file has not been run on a real Modal account yet, so try one receipt yourself first.

## 4. PostHog (anonymous usage)
Make a free project at posthog.com, copy the **Project API key** (starts `phc_`, never a personal key), then:

    python3 desk/tools/set_posthog.py phc_yourkey

Rebuild with `bash desk/tools/rebuild_all.sh`. Nothing is sent unless the person says yes in the app.

## 5. Put it live
`npm run server:growth` already redeploys the server. Upload the new site zip to Cloudflare Pages (Create deployment, drop the zip).
