# Owestar launch checklist (Dec 5, 2026 · app 1.3.0)

## Ready and tested
- **Apps**
  - Desktop app: Linux ARM64 AppImage / .deb / tar.gz, and a Windows zip.
  - Web app at /app.
  - iPhone, Android and Premium previews as Claude artifacts.
- **Website:** ready as a Cloudflare zip (cf/owestar-site).
- **Server:**
  - chat, sync, code sign-in, Continue with Apple/Google;
  - Pro/Max Stripe payments with webhooks, license keys, portal and Max Family;
  - a status endpoint.
- **Tests:** all passing (see CLAUDE.md → Testing).

## Must do before going public
1. **Deploy the server:** `cd owestar-server && bash deploy.sh`. Paste the Stripe test key when asked.
   Then run `python3 desk/tools/set_server.py <printed https://… address>` and rebuild everything.
2. **Test payments:** use card 4242 4242 4242 4242 in the app (Pro and Max, an upgrade, cancelling).
3. **Website on Cloudflare Pages:** Workers & Pages → Create → Pages → drag and drop the site zip. Then put the
   pages.dev (or own-domain) address into the apps and the site, and rebuild.
4. **GitHub:** push everything to the public repo `asteya01/owestar`.
5. **Contact email:** `python3 desk/tools/set_email.py you@yourdomain.com` then `bash desk/tools/rebuild_all.sh`. Full ordered plan: `docs/APP-STORE-STEPS.md`.
6. **Sign-in providers (optional):** a Google OAuth client (free); Apple needs a paid Apple Developer account.
   Use the official button art.
7. **Go live with real money:** once Stripe verifies the business, run deploy.sh again with `sk_live_…`.
8. **Legal:** have a lawyer review privacy.html and terms.html (subscriptions, auto-renewal, Max Family,
   Apple/Google sign-in disclosure).

## Recommended
- Code-sign the Windows build. Notarize a macOS build (needs a Mac).
- **Store apps:** wrap the app with Capacitor, and plan StoreKit / Play Billing for in-app subscriptions.
- Run a beta with real friend groups.
