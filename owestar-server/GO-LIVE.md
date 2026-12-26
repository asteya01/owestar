# Putting Owestar's server online (messaging, sync, sign-in and payments)

You run one command, once. It deploys the server and switches on payments for Pro ($15 a year) and Max ($24.99 a year).

## Before you start (5 minutes, all in the browser)
1. **Node.js**: install the LTS version from https://nodejs.org if `node -v` doesn't print v20 or newer.
2. **Cloudflare account**: you already have one (owestar.asteya.workers.dev).
3. **Stripe account**: sign up at https://dashboard.stripe.com/register. You don't need to finish business verification
   to test. Then open Developers > API keys and keep the **Secret key** (`sk_test_…`) ready to paste.

## The one command
Unzip `owestar-server.zip`, open a terminal in that folder, and run:

    bash deploy.sh

It will:
1. install what it needs,
2. open your browser once so you can sign in to Cloudflare,
3. deploy the server and print its address (something like `https://owestar-chat.asteya.workers.dev`),
4. ask for your Stripe secret key, then create the Pro and Max prices, the payment webhook and the
   "Manage or cancel" page in your Stripe account, and store everything on Cloudflare as encrypted secrets.

**Send the server address back to Claude**, so every app, the website and the status page start using it.

## Testing payments
While you use the `sk_test_…` key, nothing is really charged. In the app, choose Pro or Max and pay with card
`4242 4242 4242 4242`, any future expiry date and any CVC. Pro or Max switches on in the app within a few seconds.

## Going live with real money
When Stripe has verified your business, copy your **live** secret key (`sk_live_…`) and run `bash deploy.sh` again.
Answer **y** when it asks to set up payments again, and paste the live key. Your test buyers don't carry over.

## Good to know
- No secret is ever written to a file. To see what's stored: `npx wrangler secret list`.
- `TRIAL_DAYS` in `wrangler.toml` is the free trial length (`0` turns it off). `SITE_URL` is where Stripe sends people
  back after paying.
- Pro members who upgrade to Max are moved to the Max price on the same subscription and only pay the difference.
- To announce an outage in every app, set `STATUS = "outage"` in `wrangler.toml` and run `npx wrangler deploy`.

## Email reminders (optional)
1. Make a free Brevo account, verify a sender address, create an API key.
2. In `wrangler.toml` set `MAIL_FROM`, `MAIL_FROM_NAME`, `SUPABASE_URL`, `SUPABASE_ANON` (public key only).
3. Run `npm run server:mail` (stores the Brevo key as an encrypted Cloudflare secret), then `bash deploy.sh`.

## Extras that help the app earn (optional)
Voice entry, the sharper receipt reader, store purchases (RevenueCat) and anonymous usage numbers. One command, `npm run server:growth`, then follow `docs/GROWTH-SETUP.md`.
