/**
 * THE EDIT-ME FILE (mobile apps). Prices, plan features, brand colours, Pip's wording and onboarding text all live here.
 * Change a value, save, and the app reloads with it. The desktop app has its own copies, listed in docs/EDIT-GUIDE.md.
 */
export const BRAND = {
  name: 'Owestar',
  tagline: 'Everyone square, every time.',
  accent: '#5E43C8',          // the one violet used for buttons and highlights
  accentDark: '#A58CF5',      // the same violet, lighter, for dark mode
  money: { owed: '#16794A', owe: '#B4471B' },   // green = money coming to you, rust = money you owe
  gradient: ['#8A55FC', '#4DA8FE'] as [string, string],
  // Fonts: change the name here and in packages/mobile/src/theme.ts (font loading) to use another typeface.
  font: 'DMSans',
  supportEmail: 'hello@owestar.app',
  site: 'https://owestar.asteya.workers.dev',
};

export const PLANS = {
  pro: { id: 'pro', name: 'Pro', yearly: 15, trialDays: 7, blurb: 'Reports, reminders and every theme', features: ['Trip reports (PDF and spreadsheet)', 'Automatic reminders to friends', 'Every theme colour', 'Dreamscape screen saver'] },
  max: { id: 'max', name: 'Max', yearly: 24.99, trialDays: 7, blurb: 'Everything in Pro, plus family and budgets', features: ['Everything in Pro', 'Max Family: share with up to 5 people', 'Monthly budgets with a heads-up at 80%', 'Subscription check-up', 'Pay in parts schedules', 'Yearly statement and Year in review', 'A full year of Recently deleted'] },
} as const;
/** The store product ids. They must match what you create in App Store Connect and Google Play Console. */
export const PRODUCT_IDS = { pro: 'owestar_pro_yearly', max: 'owestar_max_yearly' };
/** The names of the entitlements in RevenueCat. */
export const ENTITLEMENTS = { pro: 'pro', max: 'max' };

export const CATEGORIES = [
  { id: 'food', name: 'Food', icon: 'restaurant' }, { id: 'groceries', name: 'Groceries', icon: 'shopping-basket' },
  { id: 'transport', name: 'Transport', icon: 'car' }, { id: 'home', name: 'Home', icon: 'home' },
  { id: 'fun', name: 'Fun', icon: 'ticket' }, { id: 'travel', name: 'Travel', icon: 'plane' },
  { id: 'bills', name: 'Bills', icon: 'bolt' }, { id: 'other', name: 'Other', icon: 'dots' },
];

/** Pip's voice. Edit the sentences; keep the {name} and {amount} markers where they are. */
export const PIP = {
  name: 'Pip',
  intro: 'Hi, I’m Pip. Ask me who owes whom, what’s due, or just type an expense like “dinner 42 paid by Sam”.',
  greeting: ['Hi! What can I do for you?', 'Hello! Ready when you are.', 'Hey there. Ask away.'],
  thanks: ['Any time.', 'Happy to help.', 'You’re welcome.'],
  unknown: [
    'That one’s outside my nest. I know your money, your groups and how Owestar works.',
    'I don’t have an answer for that, and I’d rather say so than guess.',
    'I looked through all my feathers and came up empty on that one.',
  ],
  allSquare: 'You’re all square. Nobody owes anybody anything.',
  suggestions: ['What’s my balance?', 'Who owes me?', 'What do I owe?', 'How do I invite friends?'],
  /** Quick answers to “how do I…” questions. `match` is a list of words; if any appears in the question, Pip answers with `answer`. */
  help: [
    { match: ['invite', 'friend', 'join', 'share group'], answer: 'Open a group, tap the link icon, and send the invite. Friends join in one tap, no account needed.' },
    { match: ['scan', 'receipt', 'photo'], answer: 'Tap Add, then Scan a bill. Point the camera at the receipt and I’ll read the total. The photo never leaves your phone.' },
    { match: ['pay', 'venmo', 'paypal', 'cash app', 'settle'], answer: 'Open Owe & pay and tap Pay next to the person. It opens your payment app with the amount filled in, then marks it paid.' },
    { match: ['private', 'privacy', 'secure', 'encrypt'], answer: 'Your groups live on your phone. Shared groups and chat are end-to-end encrypted, and Owestar never sells or shares your data.' },
    { match: ['price', 'cost', 'pro', 'max', 'premium', 'free'], answer: `Splitting, scanning, chat and sync are free forever. Pro is $${PLANS.pro.yearly} a year and Max is $${PLANS.max.yearly} a year, both with a ${PLANS.pro.trialDays}-day free trial.` },
    { match: ['delete', 'erase', 'remove my data'], answer: 'Settings, then Delete my account and data. It erases your cloud data and this phone.' },
  ],
};

export const ONBOARDING = [
  { title: 'Split anything, in seconds', body: 'Dinners, trips, rent and subscriptions. Type the amount, pick who was there, done.' },
  { title: 'See who owes whom', body: 'Owestar works out the fewest payments so everyone ends up square.' },
  { title: 'Private by design', body: 'Your numbers stay on your phone. Shared groups and chat are end-to-end encrypted.' },
];
