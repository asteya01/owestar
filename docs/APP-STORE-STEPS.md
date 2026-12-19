# What you do, in order

Each step is something only you can do (accounts, money, legal, your own phone). I have done all of the rest.
Estimated time: about 3 to 4 hours of work spread over 1 to 2 weeks, mostly waiting for approvals.

## Day 1: open the accounts (they take days to approve, so start them first)
1. **Apple Developer Program** ($99 a year): https://developer.apple.com/programs/enroll . Sign in with the Apple ID you want to own the app. Choose "Individual" unless you have a company. If a company, you first need a free D-U-N-S number (apply at https://developer.apple.com/enroll/duns-lookup/ , takes about a week).
2. **Google Play Console** ($25 once): https://play.google.com/console/signup . Choose Personal. New personal accounts must run a closed test with 12 people for 14 days before they can publish, so invite 12 friends early (any email with a Google account).
3. **RevenueCat** (free until you earn money): https://www.revenuecat.com . Make a project called Owestar. Later you copy two "public SDK keys" (one Apple, one Google): put the Apple one in `apps/ios/.env` and the Google one in `apps/android/.env`, each as the line `EXPO_PUBLIC_RC_KEY=your_key`.
4. **Brevo** (free tier, for email reminders): https://www.brevo.com , verify the sender address.
5. **Supabase** (free tier, for cloud chat and sign-in): https://supabase.com , New project.

## Day 1: set your email and website
6. Pick a support email you read. In a terminal in the project folder run:
   `python3 desk/tools/set_email.py you@yourdomain.com` then `bash desk/tools/rebuild_all.sh`
   (the first swaps the placeholder everywhere; the second rebuilds every version).
7. **Website on Cloudflare Pages:** Cloudflare dashboard > Workers & Pages > Create > Pages > Upload assets > drop `out/owestar-site-cloudflare.zip`. You get a `https://something.pages.dev` address; tell me and I will put it everywhere. Without this, the stores have no privacy policy page to point at.

## Day 2: turn on the backend features (optional but they are what make chat and sign-in work)
8. **Supabase:** in the project, SQL editor, paste `supabase/migrations/0001_*.sql` then `0002_chat.sql` and press Run (or run `bash supabase/setup.sh`).
   Authentication > Sign In / Providers > turn on Email, and Multi-factor > TOTP.
   Settings > API: copy the Project URL and the **anon public** key (never the service_role key), then run:
   `python3 desk/tools/set_supabase.py https://YOURID.supabase.co ANON_KEY`
9. **Email reminders:** in `owestar-server/wrangler.toml` fill `MAIL_FROM`, `MAIL_FROM_NAME`, `SUPABASE_URL`, `SUPABASE_ANON`, then `npm run server:mail` (paste the Brevo API key when asked) and `cd owestar-server && bash deploy.sh`.
10. **Stripe key for the web version:** `npm run server:stripe`.
11. Run `bash desk/tools/rebuild_all.sh` again, then re-upload the zip to Cloudflare Pages.

## Day 3: store accounts and products
12. **App Store Connect** (https://appstoreconnect.apple.com): Agreements, Tax, and Banking > accept the Paid Apps agreement and add your bank and tax forms. Without it subscriptions cannot go live.
13. App Store Connect > Apps > + New App. Name and subtitle from `docs/APP-STORE-LISTING.md`. Bundle ID `app.owestar.ios` (see `apps/ios/app.json`).
14. App Store Connect > your app > Subscriptions: create the group and two products from the table in the listing kit. Add a short display name and description for each, plus a review screenshot (use the Premium screen from `out/store-screenshots`).
15. **Google Play Console:** Create app, then Monetize > Subscriptions: create `owestar_pro_yearly` and `owestar_max_yearly`.
16. In RevenueCat: add the two apps (Apple, Google), import the products, make one Entitlement called `pro` and one called `max`, make one Offering. Copy the two public SDK keys.

## Day 4: build and test on real phones
17. On a Mac with Xcode (or use Expo's cloud builds from any computer):
    `cd apps/ios && npm run build` and `cd apps/android && npm run build` (both run Expo's EAS cloud build) (you sign in to Expo for free the first time; EAS sets up the signing certificates for you).
18. Install the build on your own phone: iPhone through TestFlight, Android through the Play internal test link. Test: add an expense, scan a receipt, chat with a second phone, buy Pro with the sandbox account, restore purchases, delete the account.
19. Run `python3 desk/tools/store_check.py` (after `sh desk/test/dev-servers.sh &`). It must print "All good for the stores".

## Day 5: fill in the store pages and submit
20. Paste text from `docs/APP-STORE-LISTING.md`. Upload the screenshots from `out/store-screenshots/` and the video `out/store-preview.mp4`.
21. Answer App Privacy and Data safety with the table in the listing kit. Answer export compliance carefully (see the note there).
22. Paste the "Notes for the App Review team" and fill in the demo account. Make the demo account first.
23. Submit for review. Apple takes 1 to 3 days; Google 1 to 7. If rejected, the message says exactly why; paste it to me.

## Do before you submit, in your head
- Have a lawyer or a trusted adult read `privacy.html` and `terms.html` once.
- Read the "Honest status" line in `CLAUDE.md`: chat over Supabase, two-step sign-in and email were tested with pretend servers only. Test them with two real phones before launch.
- The leaderboard is a preview with placeholder users. Don't claim it ranks real people yet.
