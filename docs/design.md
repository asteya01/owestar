# Owestar design language (design.md)

Read this before building or changing any screen. Check the screen against it after.

## Genre
**Quiet.** People open Owestar to get something done: add a cost, see who owes what, settle up. Calm everywhere, one signature moment.

What Splitwise and Venmo share: white backgrounds, one brand colour (mint or blue), green and orange for owed and owe, system sans type, flat lists with hairline dividers, avatars as the main visual, big amounts with small grey labels, pill buttons, almost no motion, and transactional copy ("You owe Gajah $21.00").

**The gap we own:** settling up has no moment in any of them. Ours is **the square**: when a balance reaches zero, the star draws itself and the screen goes quiet for a second.

## Colour
- One background: light `#FAFAF8`, dark `#0E0E10`. Surfaces `#FFFFFF` / `#16161A`. Hairlines `#ECEAE6` / `#232328`.
- Ink `#141317` / `#F3F2EF`. Secondary `#5D5A62` / `#A4A1A9`. Tertiary `#97949B` / `#6C6970`.
- One accent: violet `#5E43C8` (dark `#A58CF5`). It only marks what matters now: the primary action, the current tab, the star.
- Meaning only: green `#16794A` = money coming to you; rust `#B4471B` = money you owe. Nothing else gets colour.
- No gradients and no decorative blobs in the app (the marketing site and Max/Premium moments may use the violet gradient). Icons and avatars are ink on paper, never a rainbow.

## Type
- One family: **DM Sans** (400, 500, 600; 800–900 for website display type).
- Hero number 56–88 px, weight 500, tracking −5.5%, with the cents at 42% size raised.
- Large title 30/600 (iOS welcome: 34 large title); section labels 13/600 secondary, in sentence case; row title 15/500; row subtitle 13 tertiary; amounts 15/600 with tabular figures.

## System
- Spacing: 4 / 8 / 16 / 24 / 32.
- One radius: 12 (circles only for avatars and dots).
- Lists with hairline dividers, not cards inside cards.
- One job per screen, and one hero element per screen.
- Platform tuning: iPhone uses 50pt controls with 14pt continuous corners and Apple sign-in first; Android uses Material pill buttons with Google sign-in first.

## Motion
- Springs that settle (`cubic-bezier(.22,1.28,.36,1)`); nothing pops in from nowhere. 150–300 ms.
- A screen arrives with an 8 px rise and fade, only when you navigate to it (never on a redraw; a modal that persists across redraws gets `.steady`).
- The hero number rolls up.
- Sheets and modals rise 16 px and settle.
- Tab underlines grow in (FLIP sliding indicators).
- Buttons press to 0.97.
- Haptics only on state changes and decisions, never on plain navigation.
- Always honour reduced motion.

## Character
**The logo** is the gradient star with its orbit ring and the white lowercase "owestar" (brand/). Navy #050611, purple #8A55FC to blue #4DA8FE, white, nothing else. Owie is retired.

## Voice
Short, warm, specific: a friend who's good with money, never a form.
- "That $38.10 is starting to unpack its bags. Send Sam a friendly nudge?"
- "Your share is $800.00. Do it today and future you owes you one."
- "$84.00 left for 4 days. Tacos, not lobster."
- "Confirmed. That one's officially off your plate."
- "These nudges about Sam don't seem to be landing. We'll stop for now."

## Moments
- **Empty:** says what goes here and offers the one action.
- **Error:** says what happened and what still works ("You're offline. Keep adding expenses as normal").
- **Win:** the square, "You and Sam are square. $38.10 settled. Friendship intact."
- **Screen saver:** six live environments, a watch-face clock (light 200 weight numerals, hairline minute rule), New York / London / Tokyo from Intl, a 2px bill-progress line in the brand gradient. Controls fade after 3.6s idle. Restrained: no neon, no glow borders, no bounce.

## Cheap test (run before shipping)
- One background, one accent.
- One family, radius and scale.
- One job per screen.
- No emoji doing design (chat reactions are content, not design).
- Springs.
- Designed empty, error and win states.
- Copy sounds like a person.
- One screenshot moment.
