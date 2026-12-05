# Owestar iOS app: prompt for Sleek

How to use this: paste **Part 1 (master prompt)** into Sleek as your first message. When the first screens are generated, send the **Part 2 follow-up prompts** one at a time to build out the rest of the app screen by screen. Part 3 is a final polish pass.

---

## Part 1: Master prompt (paste this first)

Design a complete, premium iPhone app called **owestar**, a shared-expenses app for friends, couples, roommates and travel groups. Tagline: **"Everyone square, every time."** It must feel calm, warm and trustworthy, like a beautiful personal-finance app, never like a spreadsheet. Target iOS 26 and follow the Apple Human Interface Guidelines with the new **Liquid Glass** design language. iPhone 16 Pro size (393 × 852 pt), safe areas respected, Dynamic Type friendly, 44 pt minimum tap targets.

### Brand
- **Logo:** a lilac asterisk "✳" followed by the lowercase word **"owestar"** in **DM Sans Bold**, letter-spacing −4.8%. The asterisk is 1.36× the text size, regular weight, colour #8867BA. No icon box around it in headers; on the app icon, use a white ✳ on a soft lilac-to-violet gradient tile.
- **Typeface:** **DM Sans** for everything (Regular 400, Medium 500, Semibold 600, Bold 700). Large titles 34 pt Semibold, tracking −1.2 pt. Big money figures 36–44 pt Semibold, tracking −4%, tabular numbers.
- **Palette (light):** background #FAF9FC, cards #FFFFFF with a 1 pt #EAE7EE border (no heavy shadows), secondary surface #F3F0F8, primary lilac #8C6BB1 (pressed #7A5EAB), lavender wash #EDE5F7, text #2B2638, secondary text #776C85, tertiary #A39AAE. Positive (you are owed) sage green #4F765A on #EAF0E9. Negative (you owe) warm terracotta #964E29 on #FBEDE3.
- **Palette (dark):** background #15121B, cards #1D1925, border #2C2635, lavender wash #2A2236, text #F1EDF7, secondary #AB9FBB, primary #B49AD6, positive #8CC49A, negative #E7A27C.
- **Shape:** 16 pt card radius, 12 pt buttons and inputs, pill chips. Generous spacing (16/20/24 pt). Soft lavender radial glow at the top of main screens.
- **Liquid Glass:** the tab bar, top toolbars, floating Add button, sheets and **every segmented control, slider and toggle** are Liquid Glass: translucent, refracting the content behind them, with a soft specular edge. When a segmented control or slider changes value, the selection pill **morphs and slides like liquid** to its new position, stretching slightly mid-motion before settling. The tab bar shrinks into a compact glass capsule on scroll.
- **Tone of copy:** warm, short, human. "Life's better shared." "Clear the tab. Keep the good vibes." Never blamey: "Sam owes you $38.10", not "Sam is in debt".

### The problems owestar fixes (show these through the design)
1. **No daily limits, ever.** Unlimited expenses, groups and members. No ads, no timers.
2. **No typing forms.** Type an expense like a text ("Dinner 84 paid by Sam") and owestar fills in everything.
3. **Receipt scanning is free.** Snap the bill; it reads every item, tax and tip and splits it.
4. **Friends don't need the app.** One link shows them their share in any browser, and they can pay from it.
5. **No mystery math.** "Why this number?" shows every expense behind a balance: what you paid, your share, the effect.
6. **Trips make sense.** Mark a group as a trip and expenses line up by day (Day 1, Day 2…) with daily totals.
7. **Settling is one tap.** Tap Pay: Venmo, PayPal, Cash App, Revolut, Monzo, Zelle or UPI opens with the amount filled in.
8. **Any currency.** 150+ currencies; pay in euros, settle in dollars at that day's rate.
9. **No weird limits.** Remove anyone who isn't on an expense, any time.
10. **No arguments.** Payments get confirmed by the person who was paid, and every expense has a visible edit history.

### Navigation
A Liquid Glass tab bar with 5 tabs: **Home**, **Groups**, **Scan** (centre, raised circular lilac glass button with a camera-viewfinder icon), **Messages**, **You**. A floating glass "+" button on Home and inside groups opens Add Expense. Pull-down search on Home ("Search or add anything…").

### Screens to generate now
1. **Welcome / onboarding (3 swipeable cards):** "Shared money, without the awkward." / "Snap any bill. It splits itself." / "Friends just need a link." A big lilac "Get started" button and a secondary glass button "I already use owestar" (signs in with a one-time 10-character code from another device, no password, no email). Small print: "No account or password needed."
2. **Home:** eyebrow "A LITTLE CLARITY, A LOT LESS AWKWARD", large title "Life's better shared, Jamie ✳", then three pastel balance cards in a horizontal stack:
   - **Your total balance**, lavender card, "+$673.35", caption "A little peace of mind."
   - **You're owed**, sage card, "$726.30", caption "Across 1 group · good things coming".
   - **You owe**, peach card, "$52.95", caption "Clear the tab. Keep the good vibes.", with an underlined "Settle up ↗" link.

   Below the cards:
   - A row of glass quick-action chips: Settle up, Scan a bill, Add friend, Split rent, Quick add.
   - A **Quick add** text field: "Type it like a text: 'Uber 32 paid by Alex'" with a camera button.
   - **Your groups** as cards with a coloured banner, icon tile, "4 members" pill, name, subtitle and "you get back $726.30" in sage, or "you owe" in terracotta.
   - **Recent activity** rows with category icon tiles, "+$96.30 you lent" / "−$28.80 you borrowed".
   - **Coming up** bills (rent, Netflix, Wi-Fi) with due dates.
3. **Group detail ("Bali, here we come", a trip):**
   - **Header:** a hero banner in the group colour, a members avatar stack, and a "Trip · Mar 12–19" chip.
   - **Stats:** Group spent / Your share / You're owed.
   - **Budget card:** a Liquid Glass progress bar, "$1,151 of $1,500", "$84 a day left for 4 days". The bar turns amber at 80% and terracotta when over.
   - **Expense list:** grouped by trip day ("Day 3 · Wed") with daily totals.
   - **Balances:** each person with sage or terracotta amounts, plus a "Why this number?" link.
   - **Settle up:** "Fewest payments to settle" (Alex → You $184.51) and a big lilac "Settle up" button.
4. **Add expense (sheet):**
   - **Amount:** a huge centred amount with a currency pill ("USD $ ▾", which opens a searchable list of 150+ currencies with flags), and "What was it for?" with auto-category chips.
   - **Paid by:** a selector.
   - **Split between:** avatar chips you tap to include or exclude, with shortcuts "Everyone · Just me and Sam · Clear".
   - **How to split it:** a Liquid Glass segmented control with **Equally · Exact · % · Shares · More**. The selection pill slides like liquid.
   - **Exact and %:** each person gets **their own colour** and a live amount. People you leave blank automatically share **what's left of the bill**. Show a **coverage bar** ("$64.00 of $84.00 covered · $20.00 left") filled with each person's colour segment, plus a "Split what's left evenly" button.
   - **Summary line:** a plain-English sentence, e.g. "$90.00 split between Alex, Sam and you: $30.00 each."
   - **Checkbox:** "Use this split for every new expense in Bali" (default split).
   - **Details:** date, Repeat (Never / Every week / Every 2 weeks / Every month / Every year), notes and receipt photo. A big glass "Save expense" button.
5. **Scan a bill:**
   - **Camera:** a full-screen viewfinder with glass corner guides and a mirror toggle.
   - **Results:** every item, tax and tip read out, with avatar chips under each item to assign who had it, and a field "Tell owestar who had what: 'Sam had the burger, everyone shared the nachos'".
   - **"Let everyone pick their own":** creates a link. Friends tap their items on their own phones and the split fills in live, e.g. "2 of 4 have picked".
6. **Messages:**
   - **Chat list:** one chat per group, each with the group's balance chip.
   - **Conversation:**
     - The **live tally strip pinned at the top** ("Alex owes you $184.51 · Sam owes you $38.10") and a pinned-message bar ("📌 Door code is 4821").
     - Bubbles: mine are a lavender gradient, theirs are white cards.
     - Cards: expense cards styled like **receipt stubs** with perforated edges, payment request cards with a **Pay** button, and payment cards with "Yes, got it / Not yet" confirmation buttons and a "Confirmed" stamp.
     - Polls with live vote bars, voice notes with a waveform, photos, @mentions highlighted in soft yellow, replies with a quote bar, and "+1" reactions.
     - The composer has a "+" menu (Photo, Peek, Poll, Request, Expense) and a mic button.
     - Show "End-to-end encrypted" under the chat name.
7. **Settle up / Owe & pay:**
   - Two sections, "You owe" and "Owed to you", each person with a big **Pay** or **Request** button.
   - The payment sheet shows payment app buttons (Venmo, PayPal, Cash App, Revolut, Monzo, Zelle, UPI) with their brand colours, a "Record cash payment" option, and a confirmation state.

### States to include
- **Empty states with friendly illustrations:** no groups yet, no expenses yet, everyone square ("Everyone's square. Nice.").
- **An offline glass banner:** "You're offline. Keep adding expenses as normal. Messages and sync will catch up when you reconnect."
- **A duplicate warning sheet:** "Already added? Sam added 'Dinner' for $84 on Tue." with "It's the same one" / "It's a different one".
- **Light and dark mode** for every screen.

---

## Part 2: Follow-up prompts (send one at a time)

**2.1 Friend profile and "Why this number?"**
Add two screens.
- **Friend profile (Alex):** a big sage "Alex owes you $184.51" across all groups, a per-group breakdown, shared expenses, and buttons for Request, Pay, Remind and Share link.
- **Why this number? (bottom sheet):** a clean table of every expense behind the balance (date, what, Alex paid, Alex's share, effect +/−), with a running total that ends exactly at $184.51. End with the sentence "Alex paid $312 and their share was $496.51, so Alex owes you $184.51."

Same Liquid Glass style, DM Sans and lilac palette.

**2.2 Rent and subscriptions**
Add a "Rent & subs" screen:
- **List:** monthly bills (Rent $2,400 · split 3 ways, Netflix $22.99, Wi-Fi $60) with due-date chips ("Due in 3 days") and auto-reminder toggles in Liquid Glass.
- **Split rent:** a "Split rent" flow with a **Liquid Glass slider per room** (big room 40% / small rooms 30% each) where the sliders' glass thumbs feel liquid and the amounts update live.
- **Repeating expenses:** a section listing expenses that repeat ("Groceries · every week · next Sun"), each with Stop.

**2.3 Insights**
Add an Insights screen:
- A donut chart of spending by category, with a centre label "Total spent $1,151.40" and the line "Shared experiences. Priceless memories."
- Category rows with % bars, a month-by-month bar chart, and top merchants.
- Use the lilac, sage, peach and soft blue palette for the chart colours.

**2.4 Sign-in on another device and sync**
Add the account flow:
- **"Sign in on another device":** shows a large 10-character code (7KQ2M-XD9PA) and a QR code, with "Waiting for your other device…" and a 10-minute countdown.
- **The new device:** "Enter your code" with a segmented code input.
- **Success:** "Signed in. 3 groups synced to this device."
- **Account settings:** the list of devices and an "Account key" reveal with Copy and Save buttons.

Copy: "No password, no email. Everything is end-to-end encrypted."

**2.5 Settings**
Add a Settings screen in grouped iOS style:
- **Appearance:** Theme colour swatches, Light/Dark/Auto as a liquid segmented control, and Style.
- **Language:** a list of 26 languages with native names (English, Español, 中文, हिन्दी, العربية, Français, Português, বাংলা, Русский, اردو, Bahasa Indonesia, Deutsch, 日本語, Türkçe, Tiếng Việt, 한국어, Italiano, Polski, ไทย, Nederlands, Filipino, فارسی, Українська, Kiswahili, தமிழ், Română). Show right-to-left layout support.
- **Main currency:** a searchable list.
- **Notifications:** quiet hours with liquid time sliders.
- **Your payment details:** Venmo handle, PayPal.me, UPI ID.
- **Security:** App lock with Face ID and a 4-digit PIN, auto-lock after 1 / 5 / 15 minutes.
- **Your data:** Export PDF / CSV, Import from Splitwise, Import bank statement.
- **Fix a problem:** Check connection, Repair data, Clear cache, Restore backup.
- **About:** About owestar, and a gold "owestar Pro" row.

**2.6 Trip report and sharing**
Add:
- **Trip report preview:** a one-page PDF-style document with totals, who paid what, a category donut, the fewest payments and every expense, plus a share sheet.
- **"Copy summary for the group chat":** a sheet showing the plain-text summary ("Bali, here we come: $1,151 spent. Alex pays you $184.51, Sam pays you $38.10. Split with owestar.") with a Copy button and a Send to Messages / WhatsApp option.

**2.7 Pro and paywall-free pricing**
Add an "owestar Pro" screen:
- A soft gold-on-lavender hero and the honest line "Splitting is free forever. Pro is for extras."
- Pro includes: Trip reports, Automatic reminders, Themes and app icons, and Sync between phone and computer.
- Plans: $24.99/year (Save 30%) and $2.99/month, with a 7-day free trial.
- No dark patterns: a clear "Not now" and restore purchases.

**2.8 Lock screen, widgets and Live Activity**
Design:
- **App lock screen:** the ✳ logo, Face ID prompt and PIN dots.
- **Home Screen widgets (small, medium, large) in Liquid Glass:** total balance, "You're owed / You owe", and next bill due.
- **Live Activity on the Lock Screen and Dynamic Island** while friends are picking their receipt items: "2 of 4 picked · $64 of $84 covered".

**2.9 Friend's web view (no app)**
Design the mobile web page a friend opens from a share link:
- The owestar logo and "Jamie split Bali, here we come with you".
- Their share, a list of expenses, and one big Pay button with payment app options.
- The item-picking page: "What did you have at La Brisa?", tappable item rows with checkboxes, avatars of others who picked the same item, and a sticky bottom bar "Sam's items with tax and tip: $37.65 · Send my picks".

---

## Part 3: Polish pass (send last)

Polish everything for consistency:
- **Typography:** DM Sans everywhere, with tabular numbers for all money.
- **Glass:** every segmented control, slider, toggle, tab bar and floating button is Liquid Glass, with the liquid morphing selection.
- **Colour:** sage means money coming to you and terracotta means money you owe, consistently.
- **Microinteractions:** add annotations for:
  - amounts counting up on Home;
  - the coverage bar filling with each person's colour;
  - the "Confirmed" stamp landing with a soft bounce;
  - receipt items flying into the split when friends pick them.
- **Accessibility:** make sure every screen works in dark mode and at larger text sizes, with 4.5:1 contrast for text.
- **App icon:** a white ✳ on a lilac (#A58BD1) to violet (#7A5EAB) gradient, in the iOS 26 Liquid Glass icon style (light, dark and tinted variants).
- **App Store screenshots:** six, with headlines:
  1. "Split anything. Argue about nothing."
  2. "Snap the bill. It splits itself."
  3. "Friends just tap what they had."
  4. "Every number, explained."
  5. "Talk money, right where it is."
  6. "Free. No limits. No ads."
