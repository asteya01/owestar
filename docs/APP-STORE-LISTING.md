# Owestar store listing kit (copy, paste, done)

Everything the App Store Connect and Google Play Console forms ask for. Fields have character limits, counted here.
Support email: use the one you set with `python3 desk/tools/set_email.py you@yourdomain.com`.

## App Store (iPhone and iPad)

| Field | Limit | Text |
|---|---|---|
| Name | 30 | `Owestar: Split Bills & Trips` (28) |
| Subtitle | 30 | `Everyone square, every time` (27) |
| Keywords | 100 | `roommates,rent,iou,shared,receipt,scanner,splitter,calculator,vacation,debt,tracker,dinner,owe,money` (100) |
| Promotional text | 170 | `Split trips, rent and dinners, then settle up in the fewest payments. Scan receipts, chat with your group, and watch the balance hit zero.` (139) |
| Category | | Primary: Finance. Secondary: Lifestyle |
| Age rating | | 4+ (answer "None" to everything except: "User-generated content / messaging" = Yes, which makes it 12+ on some questionnaires. Answer honestly, 12+ is fine) |
| Copyright | | `2026 <your name or company>` |
| Support URL | | `https://<your site>/help.html` |
| Marketing URL | | `https://<your site>/` |
| Privacy policy URL | | `https://<your site>/privacy.html` |

**Description** (up to 4000, paste as is):

> Owestar makes sure everyone ends up square.
>
> Trips, rent, dinners, subscriptions: add an expense in a few taps, split it any way you like, and Owestar works out the fewest payments to settle the whole group. When the balance hits zero, the star draws itself.
>
> WHAT YOU GET
> • Split equally, by shares, by items or by exact amounts
> • Scan a receipt and tap who had what
> • Add an expense without making a group first
> • Group chat that is end-to-end encrypted
> • Rent, bills and subscriptions that repeat on their own
> • Pay links for Venmo, PayPal and Cash App, and a one-tap "mark as paid"
> • Import your history from Splitwise
> • A calendar of everything due, and Insights on where the money goes
> • Pip, a small owl who answers questions and adds expenses from a sentence
> • App lock with Face ID, a passkey or a PIN, and a privacy cover for the app switcher
> • Works offline and syncs when you are back
>
> FREE FOREVER
> Splitting, scanning, chat, sync and exports are free.
>
> OWESTAR PRO AND MAX
> Pro (yearly) adds trip reports, automatic reminders, every theme and more. Max (yearly) adds Max Family, monthly budgets, a subscription check-up, pay in parts, a yearly statement and Year in review. Payment is charged to your Apple ID at confirmation and renews each year unless cancelled at least 24 hours before the period ends. Manage or cancel in Settings > Apple ID > Subscriptions.
>
> Terms: https://<your site>/terms.html   Privacy: https://<your site>/privacy.html

**What's new (version 1.0):** `Welcome to Owestar. Split anything, settle in the fewest payments, and get everyone square.`

**Subscriptions to create (App Store Connect > Subscriptions, one group called "Owestar Premium")**

| Product ID | Name | Price | Period |
|---|---|---|---|
| `owestar_pro_yearly` | Owestar Pro | $14.99 (pick the closest tier to $15) | 1 year, 7-day free trial |
| `owestar_max_yearly` | Owestar Max | $24.99 | 1 year |

Put Max above Pro in the group so upgrades are prorated and downgrades wait for renewal.

## Google Play

| Field | Limit | Text |
|---|---|---|
| App name | 30 | `Owestar: Split Bills & Trips` |
| Short description | 80 | `Split trips, rent and dinners with friends. Settle up in the fewest payments.` (77) |
| Full description | 4000 | same as the App Store description, with the Apple ID sentence changed to "Payment is charged to your Google Play account... Manage in Play Store > Subscriptions" |
| Category | | Finance |
| Content rating | | fill the questionnaire: messaging between users = yes, no violence, no gambling |
| Data safety | | see below |

## Privacy answers (what the app really does)

Apple "App Privacy" and Google "Data safety". Update these if you change features.

| Data | Collected? | Linked to the person? | Used for |
|---|---|---|---|
| Email address | Only if they create a cloud account (optional) | Yes | Sign-in, account recovery, email reminders they ask for |
| User content: expenses, groups, chat | Stored on the device. If they turn on sync or cloud chat it is stored **encrypted**; you cannot read it | Yes | App functionality |
| Purchases | Handled by Apple or Google | Yes | App functionality |
| Diagnostics / crash reports | Only when the person switches "send error reports" on | No | Fixing bugs |
| Contacts, location, health, browsing history, financial info, tracking | **No** | | |

- **Tracking:** none. Answer "No" to "Do you track users". No ad SDKs.
- Card numbers never touch the app in the store versions (Apple/Google take payment).
- Data deletion: Settings > Delete my account and data (in the app). Put the same in the Play "delete account" URL: `https://<your site>/privacy.html#delete`.

## Export compliance (Apple asks this on every upload)
The app uses standard encryption (AES-GCM, HTTPS) to protect chat and backups. Choose "Yes, it uses encryption", then the option for standard
algorithms. For consumer apps like this the usual outcome is exempt, but apps whose main purpose includes encrypted messaging may need a yearly
self-classification email to the US government (BIS). Read Apple's page "Complying with Encryption Export Regulations" and, if unsure, ask the lawyer you
are already asking about the privacy policy. Do not guess on this one.

## Notes for the App Review team (paste into App Store Connect > App Review Information)

> Owestar works without an account. Tap Get started, then Skip, and the app opens with sample data you can explore. Settings > "Remove sample data" clears it.
> Sign in is optional and only used for cloud backup and cloud chat. Demo account for chat and two-step sign-in: email <review email>, code is sent by email; we also created a test account that does not require two-step sign-in. (Fill these two lines in once you have made the test account.)
> Subscriptions: Owestar Pro and Max are yearly auto-renewing subscriptions in the "Owestar Premium" group, bought with App Store billing; the Restore purchases button is in Settings and on the Premium screen.
> User-generated content: chats are private between people who were invited to a group. Every message can be reported (long-press > Report this message), and any person can be hidden on the device (long-press > Hide). Support: <support email>.
> Account deletion: Settings > Delete my account and data.

## Screenshots
`python3 desk/tools/store_shots.py` writes captioned screenshots to `out/store-screenshots/` at the exact sizes (iPhone 6.7" and 6.5", iPad 12.9", Android). Upload the 6.7" set for iPhone (Apple scales it down) and the iPad set only if you tick iPad. The `plain/` folders hold the same screens without captions.
The leaderboard screenshot shows the **placeholder** users. Either leave that one out until the board has real people, or keep it out of the first release.

## App preview video
`python3 desk/tools/store_video.py` makes `out/store-preview.mp4` (886x1920, about 23 seconds, no sound). App Store Connect accepts it as the iPhone 6.7" preview. The same footage works on Play as a promo video once you upload it to YouTube.

## Added in 1.9.0: privacy nutrition label
- Audio Data: collected (only on tap of the mic), purpose App Functionality, not linked to the user, not used for tracking.
- Product Interaction (usage data): collected only if opted in, purpose Analytics, not linked to the user, not used for tracking.
- Purchases: purpose App Functionality, linked to a random plan ID.
- Review note: "Say it" needs the microphone; the first use shows the system prompt. Free accounts get 8 voice entries a month.
