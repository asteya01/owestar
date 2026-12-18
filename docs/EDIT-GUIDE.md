# How to change Owestar yourself

You don't need to understand the code. Almost everything you've asked me to change lives in a handful of places. Find the row, open the file in VS Code (**Ctrl+P**, type part of the file name, Enter), change the words or numbers, save, and look at the result.

**Rule of thumb:** change text and numbers freely. Don't delete punctuation like `'`, `,` or `}` next to them. If something breaks, press **Ctrl+Z** until it works again, or ask me.

## 1. Where is everything?

| I want to change… | Laptop app (desktop + web) | iPhone and Android apps |
|---|---|---|
| **What Pip says** (the AI helper) | `desk/app/pipchat.js` | `packages/core/src/config.ts` (section `PIP`) |
| **Pip's "I can't do that" replies** | `PC_NO` in `pipchat.js` | `PIP.unknown` in `config.ts` |
| **Pip's quick-reply buttons** | `PC_CAPS`, `PC_FOLLOW`, `PC_HELP` in `pipchat.js` | `PIP.suggestions` and `PIP.help` in `config.ts` |
| **Prices** (display) | `TIERS` near the top of `desk/app/pro.js` | `PLANS` in `config.ts` |
| **Prices** (what people are charged) | `owestar-server/payments-setup.mjs` (1500 = $15, 2499 = $24.99), then run it again | App Store Connect and Google Play Console (the store charges, not the app) |
| **Plan features list** | `desk/app/pro.js` | `PLANS.pro.features` and `PLANS.max.features` in `config.ts` |
| **Brand colours** | top of `desk/app/quiet.css` (look for `5E43C8`) | `BRAND` in `config.ts` and `packages/core/src/theme.ts` |
| **Font** | `font-family:"DM Sans"` in `quiet.css` | `FONT` in `packages/mobile/src/theme.tsx` |
| **Animations and speed** | `desk/app/flow.js`, `juice.js`, `quiet.css` | `spring` in `packages/core/src/theme.ts`, `Rise` in `components/UI.tsx` |
| **Permission wording** | `config/permissions.config.json` (one file for everything) | the same file |
| **Welcome pages** | `desk/app/app.js` (search `welcome`) | `ONBOARDING` in `config.ts` |
| **Website words, FAQ, prices** | `cf/build/content.json` and `cf/build/template.html` | n/a |
| **Support email** | `config/permissions.config.json` (`supportEmail`) and `cf/build/pages.py` | same JSON file |
| **Store listing text** | `desk/store/STORES.md` | same |
| **The logo** | **Don't edit it.** It's fixed. Files are in `brand/` | same |

## 2. The permission text (the one the app stores read)

Open `config/permissions.config.json`. Each permission looks like this:

```
"camera": {
  "title": "Camera",
  "why": "Scan a receipt so Owestar can read the total...",   <- shown inside the app
  "ios": "Owestar uses the camera only when you tap Scan...", <- the box iPhone shows, and App Store reviewers read
  "android": "...",                                           <- same for Android
  "ifDenied": "..."                                           <- shown if the person said no
}
```

Edit the sentences, save, then run **Terminal > Run Task > Apply permission wording** (or type `npm run permissions:apply`).
That one step does three things: updates the laptop app, checks your wording is descriptive enough for review, and the phone apps pick it up the next time they build.

**What reviewers want:** say what the feature is, *when* it asks, and that nothing leaves the phone without the person's say. A sentence like "Camera is needed" gets rejected. The checker complains if a sentence is under 40 characters.

## 3. Changing Pip

**Laptop:** open `desk/app/pipchat.js`. Pip works by rules: "if the question has these words, answer with this." Search for a topic word (for example `invite`) to find its rule, then edit the answer text between the quotes. To add a topic, copy a rule block, change the keywords and the answer.

**Phone:** open `packages/core/src/config.ts`, find `PIP`. To add a topic, add one more line to `PIP.help`:

```
{ match: ['export', 'download'], answer: 'Go to Insights, then Export spreadsheet.' },
```

`match` is a list of words. If any appear in the question, Pip gives that answer. Then check it: `npm test` (it tells you in plain words if something stopped working).

Pip does **not** call an outside AI service. It runs on the phone or laptop, so there is no bill and no privacy question. If you later want a "real" AI, that's a bigger change; ask me.

## 4. Colours, fonts, animations

- **Laptop colours:** `desk/app/quiet.css`. After editing, run **Run Task > Rebuild the web app and website**. (It also regenerates `styles.css` from `quiet.css`; that's what the builders do.)
- **Phone colours:** `BRAND` in `config.ts` (accent violet and money colours). `light` and `dark` palettes are in `packages/core/src/theme.ts`.
- **Animation feel:** on phones, `spring` in `theme.ts` (higher `damping` = less bounce, higher `stiffness` = faster). On the laptop, `--spring` in `quiet.css`.
- **Turn something off:** Settings has a "Smooth motion" switch on the laptop; the phone apps respect the phone's own "Reduce motion".

## 5. See your change

| To see it on… | Do this |
|---|---|
| Laptop | Terminal > Run Task > **Run desktop app** |
| iPhone / Android (live preview) | **Run iPhone app** or **Run Android app**, then scan the QR code with the **Expo Go** app on a phone. Saving a file updates the phone in about a second. |
| Android emulator | Install Android Studio once, then Run Android app and press `a` |
| iPhone simulator | Needs a Mac with Xcode. Without a Mac, use Expo Go on a real iPhone. |

## 6. Check nothing broke, then save it to GitHub

1. **Run Task > Run the tests** (covers money maths, splitting, Pip and permissions).
2. Source Control (left sidebar, third icon): type a short message like "Change Pip greeting", press the tick, then **Sync**.
3. Version numbers (only when you ship): `desk/package.json` and `apps/*/app.config` read from `scripts/appconfig.js` (`version`).

## 7. Asking me for changes safely

- Say **what** and **where** in plain words: "In Pip, when someone says thanks, reply with something warmer."
- Say what must not change: "Keep everything else."
- I will run the tests and show you screenshots before calling it done.

## 8. Stripe notifications on your phone and laptop

The server buzzes you for: new subscriber or trial, payment received, payment failed, cancellation, refund, dispute.
- **Turn on:** `cd owestar-server && node notify-setup.mjs` (also offered at the end of `bash deploy.sh`). It prints a private channel name.
- **Phone:** install the free **ntfy** app, tap +, paste the name. **Laptop:** open `https://ntfy.sh/<your name>` and click Subscribe (or use the ntfy desktop app).
- **Change the wording or which events buzz:** `owestar-server/src/notify.js`, function `describeEvent`. Then `bash deploy.sh`.
- **Turn off:** `npx wrangler secret delete NOTIFY_TOPIC`.

## 9. Changing the phone apps
The iPhone and Android apps show the same app as the laptop and web. So to change how something looks or what it says, edit it in `desk/app` (see the table above, left column), then run `npm run native:build`. The `packages/core/src/config.ts` column only applies to the older all-native screens.
