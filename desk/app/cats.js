// Splitbird categories: groups -> categories. [key, label, icon, keywords]
const CAT_GROUPS = [
  ['Food & drink', '#FF8A3D', [
    ['food', 'Restaurants', 'restaurant', ['dinner', 'lunch', 'breakfast', 'brunch', 'restaurant', 'pizza', 'sushi', 'burger', 'tacos', 'ramen', 'bbq', 'bistro', 'grill', 'diner', 'kitchen']],
    ['takeout', 'Takeout & delivery', 'takeout_dining', ['takeout', 'delivery', 'doordash', 'uber eats', 'ubereats', 'grubhub', 'deliveroo', 'just eat', 'postmates', 'instacart']],
    ['groceries', 'Groceries', 'shopping_basket', ['grocer', 'supermarket', 'costco', 'walmart', 'trader joe', 'aldi', 'lidl', 'tesco', 'whole foods', 'safeway', 'kroger', 'market', 'produce']],
    ['coffee', 'Coffee', 'local_cafe', ['coffee', 'cafe', 'starbucks', 'espresso', 'latte', 'boba', 'tea']],
    ['drinks', 'Bars & drinks', 'local_bar', ['beer', 'bar', 'wine', 'drinks', 'pub', 'cocktail', 'brewery', 'liquor']],
    ['snacks', 'Snacks', 'cookie', ['snack', 'ice cream', 'dessert', 'candy', 'bakery']],
  ]],
  ['Home', '#AF52DE', [
    ['rent', 'Rent', 'home', ['rent', 'landlord', 'lease']],
    ['mortgage', 'Mortgage', 'account_balance', ['mortgage']],
    ['utilities', 'Utilities', 'bolt', ['electric', 'electricity', 'water bill', 'gas bill', 'utility', 'utilities', 'power', 'heating', 'sewer', 'trash']],
    ['internet', 'Internet', 'wifi', ['internet', 'wifi', 'wi-fi', 'broadband', 'comcast', 'xfinity', 'spectrum', 'fiber']],
    ['phone', 'Phone plan', 'mobile', ['phone bill', 'phone plan', 'verizon', 't-mobile', 'at&t', 'mobile plan']],
    ['insurance', 'Home insurance', 'shield', ['renters insurance', 'home insurance', 'insurance']],
    ['repairs', 'Repairs', 'handyman', ['repair', 'plumber', 'electrician', 'maintenance', 'fix']],
    ['furniture', 'Furniture & decor', 'chair', ['furniture', 'ikea', 'sofa', 'decor', 'lamp']],
    ['cleaning', 'Cleaning & supplies', 'cleaning_services', ['cleaning', 'cleaner', 'detergent', 'supplies', 'paper towel', 'toilet paper']],
    ['hoa', 'HOA & building fees', 'apartment', ['hoa', 'strata', 'building fee', 'condo fee']],
    ['deposit', 'Security deposit', 'key', ['deposit']],
  ]],
  ['Subscriptions & memberships', '#6366F1', [
    ['ai', 'AI tools & agents', 'smart_toy', ['chatgpt', 'openai', 'claude', 'anthropic', 'gemini', 'copilot', 'cursor', 'perplexity', 'midjourney', 'ai agent', 'agent', 'grok', 'mistral', 'replit', 'lovable', 'onspace', 'elevenlabs', 'runway']],
    ['software', 'Apps & software', 'apps', ['adobe', 'microsoft 365', 'office 365', 'notion', 'figma', 'canva', 'app store', 'google play', 'software', 'license', 'saas', '1password', 'github']],
    ['streaming', 'Streaming video', 'live_tv', ['netflix', 'hulu', 'disney', 'hbo', 'max ', 'prime video', 'paramount', 'peacock', 'youtube premium', 'crunchyroll', 'apple tv']],
    ['music', 'Music & audio', 'headphones', ['spotify', 'apple music', 'tidal', 'audible', 'deezer', 'soundcloud']],
    ['gaming', 'Gaming', 'sports_esports', ['xbox', 'game pass', 'playstation', 'psn', 'nintendo', 'steam', 'epic games', 'roblox']],
    ['cloud', 'Cloud storage', 'cloud', ['icloud', 'google one', 'dropbox', 'onedrive', 'storage plan']],
    ['vpn', 'VPN & security', 'vpn_lock', ['vpn', 'nordvpn', 'expressvpn', 'antivirus']],
    ['news', 'News & magazines', 'newspaper', ['newspaper', 'nytimes', 'new york times', 'magazine', 'substack', 'patreon']],
    ['gym', 'Gym & fitness', 'fitness_center', ['gym', 'fitness', 'peloton', 'yoga', 'climbing', 'membership fee']],
    ['clubs', 'Clubs & associations', 'groups', ['club', 'association', 'league', 'dues']],
    ['retail', 'Retail memberships', 'loyalty', ['amazon prime', 'prime membership', 'costco membership', 'sams club', 'walmart+']],
    ['family_plan', 'Family plans', 'family_restroom', ['family plan', 'family sharing', 'duo plan']],
  ]],
  ['Transport', '#0A84FF', [
    ['rideshare', 'Rideshare & taxi', 'local_taxi', ['uber', 'lyft', 'taxi', 'cab ', 'bolt ride', 'grab']],
    ['fuel', 'Fuel', 'local_gas_station', ['gas', 'fuel', 'petrol', 'diesel', 'shell', 'chevron', 'exxon', 'bp ']],
    ['parking', 'Parking', 'local_parking', ['parking']],
    ['tolls', 'Tolls', 'toll', ['toll', 'fastrak', 'ez-pass', 'e-zpass']],
    ['transit', 'Public transport', 'directions_bus', ['bus', 'metro', 'subway', 'transit', 'clipper', 'oyster', 'tram']],
    ['car_rental', 'Car rental', 'car_rental', ['car rental', 'hertz', 'avis', 'enterprise', 'turo', 'zipcar']],
    ['car', 'Car upkeep', 'directions_car', ['car wash', 'oil change', 'tires', 'mechanic', 'car insurance', 'registration']],
  ]],
  ['Travel', '#5E5CE6', [
    ['hotel', 'Hotels & stays', 'hotel', ['hotel', 'airbnb', 'cabin', 'hostel', 'motel', 'resort', 'vrbo', 'booking.com', 'lodging', 'inn']],
    ['flights', 'Flights', 'flight', ['flight', 'airline', 'airfare', 'delta', 'united', 'american airlines', 'southwest', 'ryanair', 'easyjet']],
    ['trains', 'Trains & coaches', 'train', ['train', 'amtrak', 'rail', 'coach', 'greyhound', 'flixbus']],
    ['activities', 'Tours & activities', 'tour', ['tour', 'kayak', 'excursion', 'ski pass', 'lift ticket', 'rental gear', 'museum', 'park entry']],
    ['visa', 'Visas & travel fees', 'badge', ['visa', 'passport', 'esta', 'travel insurance']],
  ]],
  ['Fun', '#FF375F', [
    ['events', 'Events & tickets', 'confirmation_number', ['tickets', 'concert', 'festival', 'show', 'ticketmaster', 'theatre', 'theater']],
    ['movies', 'Movies', 'movie', ['movie', 'cinema', 'amc', 'imax']],
    ['party', 'Parties', 'celebration', ['party', 'karaoke', 'bowling', 'club night']],
    ['hobbies', 'Hobbies', 'palette', ['hobby', 'craft', 'art supplies', 'board game']],
    ['sports', 'Sports', 'sports_soccer', ['court', 'field rental', 'golf', 'tennis', 'football', 'soccer']],
  ]],
  ['Shopping', '#30B0C7', [
    ['clothes', 'Clothes', 'checkroom', ['clothes', 'shirt', 'shoes', 'jacket', 'zara', 'h&m', 'uniqlo']],
    ['electronics', 'Electronics', 'devices', ['electronics', 'laptop', 'phone case', 'charger', 'best buy', 'apple store', 'headphones']],
    ['gifts', 'Gifts', 'redeem', ['gift', 'present']],
    ['household', 'Household items', 'shopping_bag', ['target', 'household', 'home goods', 'kitchen stuff']],
    ['online', 'Online shopping', 'local_shipping', ['amazon', 'ebay', 'etsy', 'aliexpress', 'temu', 'shein', 'order #']],
  ]],
  ['Health', '#FF2D55', [
    ['pharmacy', 'Pharmacy', 'medication', ['pharmacy', 'cvs', 'walgreens', 'medicine', 'prescription', 'boots']],
    ['doctor', 'Doctor & dentist', 'stethoscope', ['doctor', 'dentist', 'clinic', 'hospital', 'therapy', 'copay']],
    ['health_ins', 'Health insurance', 'health_and_safety', ['health insurance', 'medical insurance']],
  ]],
  ['Taxes & fees', '#64748B', [
    ['property_tax', 'Property tax', 'real_estate_agent', ['property tax', 'council tax', 'rates bill']],
    ['sales_tax', 'Sales tax & VAT', 'receipt', ['sales tax', 'vat', 'gst', 'hst']],
    ['income_tax', 'Income tax', 'request_quote', ['income tax', 'irs', 'hmrc', 'tax return', 'tax payment', 'estimated tax']],
    ['gov_fees', 'Government fees', 'account_balance', ['dmv', 'licence', 'license fee', 'permit', 'government fee', 'registration fee']],
    ['fines', 'Fines & tickets', 'gavel', ['fine', 'parking ticket', 'speeding']],
    ['bank_fees', 'Bank fees', 'credit_card', ['bank fee', 'overdraft', 'atm fee', 'wire fee', 'fx fee']],
  ]],
  ['Kids & pets', '#F59E0B', [
    ['childcare', 'Childcare', 'child_care', ['daycare', 'babysitter', 'nanny', 'childcare']],
    ['kids', 'Kids', 'toys', ['toys', 'kids', 'school trip', 'diapers']],
    ['pets', 'Pets', 'pets', ['pet', 'dog', 'cat food', 'petco', 'chewy', 'groomer']],
    ['vet', 'Vet', 'vaccines', ['vet', 'veterinary']],
  ]],
  ['Education', '#14B8A6', [
    ['tuition', 'Tuition', 'school', ['tuition', 'university', 'college fee']],
    ['books', 'Books', 'menu_book', ['book', 'textbook', 'kindle']],
    ['courses', 'Courses', 'cast_for_education', ['course', 'udemy', 'coursera', 'masterclass', 'class fee', 'lesson']],
  ]],
  ['Work', '#475569', [
    ['office', 'Office & supplies', 'business_center', ['office', 'printer', 'stationery', 'coworking', 'wework']],
    ['work_meals', 'Work meals', 'lunch_dining', ['client lunch', 'team lunch', 'team dinner']],
    ['reimburse', 'Reimbursable', 'receipt_long', ['reimburse', 'expense report']],
  ]],
  ['Events & gifts', '#EC4899', [
    ['wedding', 'Weddings', 'favorite', ['wedding', 'bachelor', 'bachelorette', 'bridal']],
    ['birthday', 'Birthdays', 'cake', ['birthday', 'bday']],
    ['holidays', 'Holidays', 'park', ['christmas', 'holiday', 'thanksgiving', 'diwali', 'eid', 'new year']],
    ['donations', 'Donations', 'volunteer_activism', ['donation', 'charity', 'fundraiser', 'gofundme']],
  ]],
  ['Other', '#7C8598', [
    ['general', 'General', 'receipt_long', []],
  ]],
];

// Flat lookup: key -> {label, icon, color, group}
const CATS = {};
CAT_GROUPS.forEach(([group, color, list]) => list.forEach(([k, label, icon, words]) => { CATS[k] = { label, icon, color, group, words }; }));
// Old preview keys still resolve.
CATS.transport = CATS.rideshare; CATS.travel = CATS.hotel; CATS.fun = CATS.party; CATS.shopping = CATS.household; CATS.health = CATS.doctor;
const QUICK_CATS = ['food', 'groceries', 'drinks', 'rideshare', 'hotel', 'rent', 'utilities', 'ai', 'streaming', 'software', 'party', 'online', 'general'];

function guessCategory(text, custom) {
  const t = ' ' + String(text).toLowerCase() + ' ';
  for (const c of custom || []) if (c.words && c.words.some(w => w && t.includes(w.toLowerCase()))) return c.key;
  // Longer, more specific keywords win (e.g. "gas bill" beats "gas").
  let best = 'general', bestLen = 0;
  for (const [k, c] of Object.entries(CATS)) {
    if (!c.words) continue;
    for (const w of c.words) if (w.length > bestLen && t.includes(w)) { best = k; bestLen = w.length; }
  }
  return best;
}
if (typeof module !== 'undefined') module.exports = { CAT_GROUPS, CATS, guessCategory };
