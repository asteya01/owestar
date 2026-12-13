// Talk to Pip. A helper that lives inside Owestar: it reads your own balances, groups, bills and deadlines on this device,
// knows how every feature works, and can add an expense you type in plain words. There are no message limits and nothing
// leaves your device. It is not a general chatbot: when it can't do something it says so, in a different way each time.
const PIP_HEAD = '70 6 260 260';
S.pipChat = S.pipChat || [];
const PC = { open: false, think: false, last: -1 };
const pcPick = (a, key) => { let i; do { i = Math.floor(Math.random() * a.length); } while (a.length > 1 && PC[key] === i); PC[key] = i; return a[i]; };
const pcMoney = (b, cur) => esc(totals(Object.fromEntries(Object.entries(b).map(([c, v]) => [c, Math.abs(v)]))));
const pcFirst = () => ((typeof myName === 'function' && myName()) || '').split(' ')[0];
const PC_CHIPS = ['What’s my balance?', 'Who owes me?', 'What’s coming up?', 'How do I invite friends?', 'Scan a receipt', 'Is my data private?'];
const PC_NO = [
  q => `That one’s outside my nest. I know your money, your groups and how Owestar works, so try me on those.`,
  q => `Hm, I can’t help with “${q.slice(0, 40)}” yet. I’m good at balances, bills, trips and settling up.`,
  q => `I don’t have that one. I’m an owl of one trick: keeping you square. Ask me about that instead.`,
  q => `Not something I can do from here, and I’d rather say so than guess. Want to see what I can do?`,
  q => `I looked everywhere in my feathers and came up empty on that. Balances, bills and how-tos are my thing.`,
  q => `Good question, wrong owl. I only know Owestar and your own numbers. Shall we start there?`,
  q => `I can’t answer that one right now. Here is what I’m really good at, though.`,
  q => `Whoo knows? Not me, on that one. Ask me about your tab, a trip, or how to do something in the app.`,
];
function pcSummary() {
  const { dt, ot } = allTotals(), nets = S.friends.map(f => [f, friendBal(f)]).filter(([, b]) => b.net);
  const owed = nets.filter(([, b]) => b.net > 0).length, owe = nets.filter(([, b]) => b.net < 0).length;
  return { dt, ot, owed, owe, any: Object.keys(dt).length || Object.keys(ot).length };
}
function pcList(sign) {
  const rows = S.friends.map(f => [f, friendBal(f)]).filter(([, b]) => sign > 0 ? b.net > 0 : b.net < 0).sort((a, b) => Math.abs(b[1].net) - Math.abs(a[1].net)).slice(0, 5);
  return rows;
}
const pcAmt = b => esc(totals(Object.fromEntries(Object.entries(b.tot).map(([c, v]) => [c, Math.abs(v)]))));
function pcUpcoming() {
  const out = [], today = new Date(); today.setHours(0, 0, 0, 0);
  (S.bills || []).forEach(b => { const d = new Date(today.getFullYear(), today.getMonth(), b.due); if (d < today) d.setMonth(d.getMonth() + 1); const n = Math.round((d - today) / 864e5); const g = S.groups.find(x => x.id === b.g); if (n <= 14) out.push([n, `${b.label} (${formatMoney(b.amount, g ? g.cur : '$')})`]); });
  (S.events || []).forEach(ev => { const end = ev.end || ev.start, n = Math.round((new Date(end + 'T00:00') - today) / 864e5); if (n >= 0 && n <= 14) out.push([n, `${ev.title}${ev.kind === 'deadline' ? ' (deadline)' : ''}`]); });
  return out.sort((a, b) => a[0] - b[0]).slice(0, 6).map(([n, t]) => `${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'}: ${t}`);
}
const PC_TOPICS = [
  [/\b(scan|receipt|photo of (a |the )?bill|ocr)\b/, () => ({ t: 'Tap the camera, snap the bill, then tap the items each person had. The photo is read on your device, so nothing is uploaded. You can also just type it like a text, such as “dinner 84 paid by Sam”.', acts: [['Scan a bill', 'scan']] })],
  [/\b(invite|share (a |the )?(group|link)|qr|join (a |the )?group|friends? (to )?join|add (my )?friends?)\b/, () => ({ t: S.groups.length ? 'Open a group and tap Invite. You get a link and a QR code. Friends join in their browser with no account, and everyone sees the same live balances. “Stop sharing” erases the shared copy.' : 'First make a group, then tap Invite inside it for a link and QR code. Friends join without an account.', acts: S.groups.length ? [['Invite to ' + S.groups[0].name, 'ginvite', S.groups[0].id]] : [['Make a group', 'newgroup']] })],
  [/\b(settle|pay (back|someone|him|her|them)|venmo|paypal|cash ?app|send money)\b/, () => ({ t: 'Open Owe & pay, pick the person and tap Pay. Venmo, PayPal or Cash App opens with the amount already filled in. When you come back, tap “Yes, record it” and the balance squares itself. Owestar tracks it. It never moves money itself.', acts: [['Owe & pay', 'nav', 'owe']] })],
  [/\b(rent|bills?|subscriptions?|recurring|repeat(ing)?|monthly)\b/, () => ({ t: 'Rent & subs keeps your monthly bills and shared subscriptions. Add one once, and Owestar reminds you and splits it each month. Any expense can also repeat daily, weekly or monthly.', acts: [['Rent & subs', 'nav', 'rent']] })],
  [/\b(calendar|deadline|due date|schedule|trip day)\b/, () => ({ t: 'The Calendar shows bills, expenses, payments and trips as dots. Add your own events and deadlines too. A deadline gets a meter: the bar is how far along you are and the black tick is where today falls.', acts: [['Open Calendar', 'nav', 'cal']] })],
  [/\b(currency|exchange rate|foreign|euros?|trip rate|abroad)\b/, () => ({ t: 'Pick a currency on any expense and enter the rate. Turn on “Use this rate for the whole trip” and every later expense in that currency starts with it, so the numbers stay consistent.' })],
  [/\b(export|backup|csv|pdf|report|download my data)\b/, () => ({ t: 'Settings has a full backup and CSV export. Pro adds trip reports as PDF, and Max adds a yearly statement.', acts: [['Open Settings', 'nav', 'settings']] })],
  [/\b(sync|new phone|lost (my )?phone|account key|restore|another device)\b/, () => ({ t: 'Turn on sync in Settings and save your account key somewhere safe. On a new phone, sign in with that key and everything comes back. The key is the only way to restore, so don’t lose it.', acts: [['Open Settings', 'nav', 'settings']] })],
  [/\b(delete (my )?(account|data)|erase|wipe)\b/, () => ({ t: 'Settings → Delete my account and data erases your synced copy and everything on this device. It asks you to type DELETE first. A paid plan is cancelled separately under Manage plan.', acts: [['Open Settings', 'nav', 'settings']] })],
  [/\b(price|pricing|cost|pro\b|max\b|premium|upgrade|free)\b/, () => ({ t: 'Splitting, scanning, chat, sync and exports are free forever. Pro is $15 a year (trip reports, reminders, all themes). Max is $24.99 a year and adds Family sharing, budgets, a subscription check-up and a yearly statement.', acts: [['See plans', 'nav', 'pro']] })],
  [/\b(privacy|private|secure|security|encrypt|safe|data|who can see)\b/, () => ({ t: 'Your groups stay on your device. Synced data and chat are end-to-end encrypted, so even we can’t read them. No ads, no trackers, and we never sell data. The full policy is on the website.', acts: [['Read the privacy policy', 'url', '/privacy.html']] })],
  [/\b(terms|legal|conditions)\b/, () => ({ t: 'The terms of use are short and in plain English.', acts: [['Read the terms', 'url', '/terms.html']] })],
  [/\b(help|support|contact|bug|problem|not working|broken)\b/, () => ({ t: 'I can answer most things right here. For anything else, the Help page has guides and a way to reach a person.', acts: [['Open Help', 'url', '/help.html']] })],
  [/\b(dark mode|theme|colou?rs?|island|notch|screen ?saver|night)\b/, () => ({ t: 'Settings → Appearance has light and dark, themes, the Dynamic Island switch (on supported devices) and the screen saver.', acts: [['Open Settings', 'nav', 'settings']] })],
  [/\b(undo|deleted|restore (an? )?expense|got deleted|accidentally)\b/, () => ({ t: 'Every delete has an Undo for a few seconds. After that, Settings → Recently deleted keeps expenses for 30 days (a year with Max).', acts: [['Open Settings', 'nav', 'settings']] })],
  [/\b(chat|message|messages|text my)\b/, () => ({ t: 'Messages gives each group an end-to-end encrypted chat. You can react, reply by swiping, and share expenses right in the conversation.', acts: [['Open Messages', 'nav', 'chat']] })],
  [/\b(splitwise|import)\b/, () => ({ t: 'In Splitwise, open a group and choose Export as spreadsheet. Then pick the file under “Switching from Splitwise?” on the welcome screen, or in Settings.', acts: [['Open Settings', 'nav', 'settings']] })],
  [/\b(demo|how does (it|this) work|tour|tutorial)\b/, () => ({ t: 'There’s a one-minute demo with made-up friends. Nothing is saved.', acts: [['Watch the demo', 'demostart']] })],
];
function pipBrain(q) {
  const low = q.toLowerCase().trim().replace(/\bhows\b/g, 'how is').replace(/\bwhats\b/g, 'what is').replace(/\bur\b/g, 'your').replace(/\bu\b/g, 'you').replace(/\br\b/g, 'are').replace(/[?!.]+$/g, ''), name = pcFirst();
  if (/^(hi|hello|hey|yo|hiya|sup|good (morning|afternoon|evening)|howdy)\b/.test(low)) return { t: pcPick([`Hi${name ? ' ' + name : ''}! Ready when you are.`, `Hello${name ? ', ' + name : ''}. Who do we need to square up today?`, `Hey${name ? ' ' + name : ''}! Ask me anything about your money or how Owestar works.`], 'g'), chips: true };
  if (/\b(thanks|thank you|thx|cheers|ty)\b/.test(low)) return { t: pcPick(['Anytime!', 'Happy to help. Everyone square.', 'You’re welcome. Hoot hoot.', 'My pleasure.'], 't') };
  if (/\b(who are you|your name|what are you|what can you do|what do you do)\b/.test(low) || /^help\??$/.test(low)) return { t: 'I’m Pip. I live inside Owestar and I know your balances, groups, bills and deadlines. I can add an expense from a sentence, tell you who owes whom, and explain any feature. I’m not a general chatbot, and I’ll tell you when something is beyond me.', chips: true };
  if (/\b(how (is|are) (you|your)( day| doing| going| been)?|how('?s| is) it going|how you doing|what is up|wassup|you good|you ok(ay)?)\b/.test(low) || /^(sup|wyd|what are you (up to|doing))$/.test(low)) return { t: pcPick(['Doing great, thanks for asking! Mostly perched here watching balances. How’s your day?', 'Pretty good. Nobody owes anybody anything strange today, which makes an owl happy. How about you?', 'Wonderful, I just got a fresh coat of feathers. How’s yours going?', 'Can’t complain. Everyone’s square in my corner of the tree. How are you?'], 'sm'), chips: true };
  if (/\b(are you (real|an? ai|a bot|a robot|human|alive|chatgpt|claude)|is this (ai|a bot))\b/.test(low)) return { t: 'I’m Pip, a little owl-shaped helper that lives inside Owestar. Not a person, and not a general chatbot, but I know your balances and every feature.' };
  if (/\b(good ?night|goodnight|gn|bye|see you|cya|later|gtg)\b/.test(low)) return { t: pcPick(['Night night! I’ll keep watch over your balances.', 'See you soon. Stay square!', 'Bye for now. Hoot if you need me.'], 'by') };
  if (/\b(i am|i\'?m|im|feeling) (so |really |very )?(bored|sad|tired|stressed|anxious|angry|upset)\b/.test(low)) return { t: pcPick(['Sorry to hear that. Money stuff can wear anyone out. If it helps, I can check that nothing is owed or overdue.', 'That sounds like a lot. I’m here. Want me to show what’s coming up, so nothing surprises you?'], 'mo'), chips: true };
  if (/\b(i am|i\'?m|im) (so |really |very )?(good|great|fine|happy|well|ok|okay|awesome)\b/.test(low)) return { t: pcPick(['Love to hear it!', 'Great! Let’s keep it that way.', 'Nice. Hoot hoot!'], 'ok') };
  if (/\b(favou?rite|do you (sleep|eat|like|have)|where do you live|how old|your (age|birthday|home))\b/.test(low)) return { t: pcPick(['I live in the corner of your screen, I’m fond of sunflower seeds, and I never sleep on a bill. Anything money-related I can help with?', 'Small owl, big opinions about splitting evenly. Want to put me to work?'], 'fv') };
  if (/\b(joke|funny|make me laugh)\b/.test(low)) return { t: pcPick(['Why did the owl split the bill? Because it’s a hoot to be square.', 'I’d tell you a money joke, but you’d probably owe me one back.', 'What do owls say at the end of dinner? “Whoo’s paying?”'], 'j') };
  if (/\b(love you|you.?re (great|awesome|cute|the best)|good (owl|bird))\b/.test(low)) return { t: pcPick(['That made my feathers fluff. Thank you!', 'Aw. You’re pretty great yourself.', 'Hoot! Best compliment all day.'], 'l') };
  if (/\b(what('?s| is)? (the )?(date|day|time)|what time|today.?s date)\b/.test(low)) return { t: `It’s ${new Date().toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.` };
  // "add that", "yes add it", "no add that expense": confirm the last card Pip showed
  if (/^(no |yes |yeah |yep |ok |okay |sure |please )*(please )?(add|do|save|confirm|go ahead|log|record)( it| that| this| the)?( expense| one)?( please)?[.!]*$/.test(low) || /^(yes|yeah|yep|sure|ok|okay|do it|go ahead)[.!]*$/.test(low)) {
    const m = [...S.pipChat].reverse().find(x => x.card && !x.done);
    if (m) { const ok = pcAdd(m.card); m.done = 1; return { t: ok ? `Done. ${esc(m.card.desc)} is in. Undo it from the toast if I got it wrong.` : 'I couldn’t find that group any more.', html: 1 }; }
  }
  // IOUs: "I owe Mark $2 for ChatGPT", "make it so I owe mark 2 dollars", "Sam owes me 15 for lunch"
  {
    const amt = '\\$?\\s*(\\d+(?:[.,]\\d{1,2})?)\\s*(?:dollars?|bucks?|usd)?';
    let m = low.match(new RegExp('\\b(?:i owe|owe)\\s+([a-z][a-z\\x27-]*)\\s+' + amt + '(?:\\s+(?:for|on|from|because of)\\s+(.+))?$')), dir = 'owe';
    if (!m) { const n = low.match(new RegExp('\\b([a-z][a-z\\x27-]*)\\s+owes?\\s+me\\s+' + amt + '(?:\\s+(?:for|on|from)\\s+(.+))?$')); if (n) { m = n; dir = 'owed'; } }
    if (m && !/^(you|anyone|everyone|nobody|him|her|them)$/.test(m[1])) {
      const who = m[1], names = new Set([...(S.friends || []).map(f => f.name), ...S.groups.flatMap(g => g.members.slice(1).map(x => x.name))]);
      const real = [...names].find(n => n.trim().toLowerCase() === who) || null;
      const cents = Math.round(parseFloat(m[2].replace(',', '.')) * 100), desc0 = (m[3] || '').trim();
      if (!real) return { t: `I don’t know anyone called ${esc(who)} yet. Add them as a friend first, then I can note what you ${dir === 'owe' ? 'owe' : 'are owed'}.`, acts: [['Add a friend', 'nav', 'friends']], html: 1 };
      if (cents > 0) { const desc = desc0 ? desc0.replace(/^./, c => c.toUpperCase()) : (dir === 'owe' ? 'Owed to ' : 'Owed by ') + real; const g = pairGroup(real, true), mem = g.members.find(x => x.id !== me(g) && x.name.trim().toLowerCase() === real.trim().toLowerCase());
        return { t: dir === 'owe' ? `Got it. You owe ${esc(real)} ${esc(formatMoney(cents, g.cur))}. Add it?` : `Got it. ${esc(real)} owes you ${esc(formatMoney(cents, g.cur))}. Add it?`, html: 1, card: { desc, amount: cents, g: g.id, payer: dir === 'owe' ? mem.id : me(g), who: [dir === 'owe' ? me(g) : mem.id], cat: guessCategory(desc, S.customCats), date: null } }; }
    }
  }
  if (/\b(who owes me|owes me|owe me)\b/.test(low)) { const r = pcList(1); return r.length ? { t: 'Here’s who owes you:\n' + r.map(([f, b]) => `• ${f.name}: ${pcAmt(b)}`).join('\n'), acts: [['Open ' + r[0][0].name, 'friend', r[0][0].id]], html: 1 } : { t: 'Nobody owes you anything right now. You’re all clear.' }; }
  if (/\b(what do i owe|who do i owe|i owe|do i owe)\b/.test(low)) { const r = pcList(-1); return r.length ? { t: 'You owe:\n' + r.map(([f, b]) => `• ${f.name}: ${pcAmt(b)}`).join('\n'), acts: [['Pay ' + r[0][0].name, 'payfriend', r[0][0].id]], html: 1 } : { t: 'You don’t owe anyone. Lovely.' }; }
  if (/\b(balance|where do i stand|net|how much (do|am) i|total)\b/.test(low) && !/\b(budget|spent)\b/.test(low)) { const s = pcSummary(); return s.any ? { t: `Across all your groups, you’re owed ${esc(totals(s.dt))} and you owe ${esc(totals(s.ot))}.`, html: 1, acts: [['Settle up', 'nav', 'owe']] } : { t: 'You’re all square. Nothing owed either way.' }; }
  if (/\b(coming up|upcoming|due (soon|this week)|what.?s next|deadlines?|this week)\b/.test(low) && !/how/.test(low)) { const u = pcUpcoming(); return u.length ? { t: 'Next two weeks:\n' + u.map(x => '• ' + x).join('\n'), acts: [['Open Calendar', 'nav', 'cal']] } : { t: 'Nothing due in the next two weeks. A quiet stretch.', acts: [['Add a deadline', 'caladd']] }; }
  if (/\b(how many|how much).*(spent|spend)|spent this month\b/.test(low)) { const d = new Date(), m0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); let n = 0; S.groups.forEach(g => g.expenses.forEach(e => { if (!e.settle && e.date >= m0) n++; })); return { t: `You’ve logged ${plural(n, 'expense')} this month. Insights has the full breakdown by category.`, acts: [['Open Insights', 'nav', 'total']] }; }
  // friends, chats and groups: Pip knows who is in your Owestar
  if (/\b(who (are|is) (all )?(my|in my)|list (of )?(my )?|show (me )?(my )?|do i have (any )?|how many)\s*(friends?|people|contacts)\b/.test(low) || /^(my )?friends( list)?$/.test(low) || /\bwho do i (split|share) (with|bills with)\b/.test(low)) {
    const fr = S.friends || [];
    if (!fr.length) return { t: 'You haven’t added any friends yet. Add someone and I’ll keep track of what you owe each other.', acts: [['Add a friend', 'nav', 'friends']] };
    return { t: `You have ${fr.length} friend${fr.length === 1 ? '' : 's'}:\n` + fr.slice(0, 10).map(f => { const b = friendBal(f); return `• ${esc(f.name)}${b.net > 0 ? ' owes you ' + pcAmt(b) : b.net < 0 ? ' · you owe ' + pcAmt(b) : ' · all square'}`; }).join('\n') + (fr.length > 10 ? `\n…and ${fr.length - 10} more` : ''), acts: [['Open Friends', 'nav', 'friends']], html: 1 };
  }
  if (/\b(who (can|could|do) i (message|chat|text|talk|dm)( with| to)?|who (is|are) in my (chats?|messages)|my (chats|conversations)|which chats|chat with who|who can i (send|write))\b/.test(low)) {
    const ch = S.chats || [], gs = S.groups || [], people = new Set(); gs.forEach(g => g.members.forEach(m => { if (m.id !== me(g)) people.add(m.name); }));
    const lines = [];
    if (ch.length) lines.push(`Your chats: ${ch.slice(0, 6).map(c => esc(c.name || 'Chat')).join(', ')}${ch.length > 6 ? ' and more' : ''}.`);
    if (people.size) lines.push(`You can message anyone in your groups: ${[...people].slice(0, 8).map(esc).join(', ')}${people.size > 8 ? ' and more' : ''}.`);
    if (!lines.length) return { t: 'You don’t have a chat yet. Make a group, or paste a friend’s invite link in Messages, and you can talk right there.', acts: [['Open Messages', 'nav', 'chat'], ['Make a group', 'newgroup']] };
    return { t: lines.join('\n'), acts: [['Open Messages', 'nav', 'chat']], html: 1 };
  }
  if (/\b(what|which) groups\b|^(list (of )?)?(my )?groups$|\bhow many groups\b|\bwhat groups am i in\b/.test(low)) {
    const gs = S.groups || [];
    if (!gs.length) return { t: 'No groups yet. Make one for a trip, your home or a night out and I’ll keep the tally.', acts: [['Make a group', 'newgroup']] };
    return { t: `You’re in ${gs.length} group${gs.length === 1 ? '' : 's'}:\n` + gs.slice(0, 8).map(g => `• ${esc(g.name)} (${g.members.length} ${g.members.length === 1 ? 'person' : 'people'})`).join('\n'), acts: [['Open ' + gs[0].name, 'group', gs[0].id]], html: 1 };
  }
  { const gm = (S.groups || []).find(g => low.length > 6 && new RegExp('\\bwho(\\x27?s| is| are)? (in|on) (the )?' + g.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(low));
    if (gm) return { t: `In ${esc(gm.name)}: ${gm.members.map(m => esc(m.name)).join(', ')}.`, acts: [['Open ' + gm.name, 'group', gm.id]], html: 1 }; }
  // an expense in plain words
  if (!/^(how|what|why|where|can|could|does|do|is|are|when|which|who|should)\b/.test(low) && /\d/.test(low) && S.groups.length) {
    const p = parseQuick(q, G()); if (p && p.amount > 0 && p.desc) return { t: `Got it. Add this?`, card: { desc: p.desc, amount: p.amount, g: p.g.id, payer: p.payer, who: p.who, cat: p.cat, date: p.date || null } };
  }
  for (const [re, fn] of PC_TOPICS) if (re.test(low)) return fn();
  return { t: pcPick(PC_NO, 'n')(q), chips: true, no: 1 };
}
function pcAdd(card) {
  const g = S.groups.find(x => x.id === card.g); if (!g) return false;
  const e = { id: uid(), desc: card.desc, amount: card.amount, payers: { [card.payer]: card.amount }, type: 'equal', values: Object.fromEntries(card.who.map(id => [id, 1])), date: card.date || Date.now(), cat: card.cat, notes: '' };
  g.expenses.push(e); save(); if (typeof postExpenseToChat === 'function') try { postExpenseToChat(g, e); } catch (x) { }
  say(`Added ${card.desc} to ${g.name}`, () => { const i = g.expenses.indexOf(e); if (i >= 0) g.expenses.splice(i, 1); save(); render(); });
  return true;
}
// ---- UI ----
function pcMsgHTML(m) {
  const mine = m.r === 'u'; let body = esc(m.t).replace(/\n/g, '<br>'); if (m.html) body = m.t.replace(/\n/g, '<br>');
  const card = m.card && !m.done ? (() => { const g = S.groups.find(x => x.id === m.card.g); return g ? `<div class="pccard"><b>${esc(m.card.desc)}</b> · ${esc(formatMoney(m.card.amount, g.cur))}<div class="faint">${esc(g.name)} · ${esc(name(g, m.card.payer))} paid · split ${m.card.who.length === g.members.length ? 'with everyone' : plural(m.card.who.length, 'way')}</div><div class="pcacts"><button class="gbtn pro sm" data-pc="addcard" data-i="${m.i}">Add it</button><button class="gbtn ghost sm" data-pc="skip" data-i="${m.i}">Not that</button></div></div>` : ''; })() : '';
  const acts = (m.acts || []).length ? `<div class="pcacts">${m.acts.map(([l, a, d]) => `<button class="pcact" data-pc="act" data-a2="${a}" data-d="${esc(d || '')}">${esc(l)}</button>`).join('')}</div>` : '';
  return `<div class="pcrow ${mine ? 'u' : 'p'}">${mine ? '' : `<span class="pcav">${pip(30, '', PIP_HEAD)}</span>`}<div class="pcb">${body}${card}${acts}</div></div>`;
}
function pcFullHTML(overlay) {
  const h = S.pipChat.map((m, i) => (m.i = i, pcMsgHTML(m))).join('');
  const intro = !S.pipChat.length ? `<div class="pcrow p"><span class="pcav">${pip(30, '', PIP_HEAD)}</span><div class="pcb">Hi${pcFirst() ? ' ' + esc(pcFirst()) : ''}, I’m Pip. Ask me about your balances, bills or how anything works. I can even add an expense from a sentence.</div></div>` : '';
  return `${overlay ? `<div class="pchd">${pip(40, '', PIP_HEAD)}<div class="grow"><b>Pip</b><span>Ask anything. No limits.</span></div><button class="icon" data-pc="clear" title="Clear chat" aria-label="Clear chat">${ms('delete')}</button><button class="icon" data-pc="close" aria-label="Close">${ms('close')}</button></div>` : `<div class="pchd">${pip(40, '', PIP_HEAD)}<div class="grow"><b>Pip</b><span>Ask anything. No limits.</span></div><button class="icon" data-pc="clear" title="Clear chat" aria-label="Clear chat">${ms('delete')}</button></div>`}
  <div class="pcmsgs" role="log" aria-live="polite">${intro}${h}${PC.think ? `<div class="pcrow p"><span class="pcav">${pip(30, '', PIP_HEAD)}</span><div class="pcb pcdots"><i></i><i></i><i></i></div></div>` : ''}</div>
  <div class="pcchips">${PC_CHIPS.map(c => `<button class="pcchip" data-pc="chip">${esc(c)}</button>`).join('')}</div>
  <form class="pcform" autocomplete="off"><input class="field" name="q" placeholder="Ask Pip, or type “dinner 42 paid by Sam”" aria-label="Message Pip" maxlength="300"><button class="gbtn pro" type="submit" aria-label="Send">${ms('send', 18)}</button></form>`;
}
function pcMount(el, overlay) {
  if (!el) return;
  // a redraw must never eat what you're typing: keep the text, the highlight and the focus
  const old = el.querySelector('input[name=q]'), keep = old ? { v: old.value, a: old.selectionStart, b: old.selectionEnd, f: document.activeElement === old } : null;
  el.innerHTML = pcFullHTML(overlay);
  if (!keep && PC.draft) { const ni = el.querySelector('input[name=q]'); if (ni) ni.value = PC.draft; }
  if (keep && keep.v) { const ni = el.querySelector('input[name=q]'); if (ni) { ni.value = keep.v; if (keep.f) { ni.focus(); try { ni.setSelectionRange(keep.a, keep.b); } catch (x) { } } } }
  const box = el.querySelector('.pcmsgs'); if (box) box.scrollTop = box.scrollHeight;
  if (!el.dataset.pcbound) { el.dataset.pcbound = '1';
    el.addEventListener('submit', e => { e.preventDefault(); const i = el.querySelector('input[name=q]'); const v = i.value.trim(); if (v) { i.value = ''; PC.draft = ''; pcSend(v, el, overlay); } });
    el.addEventListener('input', e => { if (e.target && e.target.name === 'q') PC.draft = e.target.value; });
    el.addEventListener('click', e => { const t = e.target.closest('[data-pc]'); if (!t) return; const k = t.dataset.pc;
      if (k === 'chip') { PC.draft = ''; pcSend(t.textContent, el, overlay); }
      else if (k === 'close') pcClose();
      else if (k === 'clear') { S.pipChat = []; save(); pcMount(el, overlay); }
      else if (k === 'skip') { const m = S.pipChat[+t.dataset.i]; if (m) { m.done = 1; S.pipChat.push({ r: 'p', t: 'No problem. Tell me again and I’ll try once more.', at: Date.now() }); save(); pcMount(el, overlay); } }
      else if (k === 'addcard') { const m = S.pipChat[+t.dataset.i]; if (m && m.card) { const ok = pcAdd(m.card); m.done = 1; S.pipChat.push({ r: 'p', t: ok ? `Done. ${m.card.desc} is in. You can undo it from the toast for a few seconds.` : 'That group isn’t there any more.', at: Date.now() }); save(); pcMount(el, overlay); if (ok && typeof haptic === 'function') haptic('success'); } }
      else if (k === 'act') pcDo(t.dataset.a2, t.dataset.d);
    });
  }
}
function pcDo(a, d) {
  if (a === 'url') { window.open((typeof OWESTAR_HOME !== 'undefined' ? OWESTAR_HOME : '') + d, '_blank', 'noopener'); return; }
  if (PC.open && !document.querySelector('#pipchat.embed')) pcClose();
  const b = document.createElement('button'); b.dataset.a = a; if (a === 'nav') b.dataset.v = d; else if (a === 'ginvite') b.dataset.g = d; else if (d) b.dataset.id = d; if (a === 'caladd') b.dataset.d = '';
  b.style.display = 'none'; (typeof app !== 'undefined' && app ? app : document.body).appendChild(b); b.click(); b.remove();
}
function pcSend(text, el, overlay) {
  S.pipChat.push({ r: 'u', t: text, at: Date.now() }); PC.think = true; save(); pcRemountAll();
  const r = pipBrain(text), wait = Math.min(1100, 380 + r.t.length * 3);
  setTimeout(() => { PC.think = false; S.pipChat.push({ r: 'p', t: r.t, at: Date.now(), acts: r.acts, card: r.card, html: r.html });
    if (S.pipChat.length > 80) S.pipChat = S.pipChat.slice(-80); save(); pcRemountAll(true); }, wait);
}
function pcRemountAll(focus) { document.querySelectorAll('#pipchat, .pipmount').forEach(el => { const keep = (el.querySelector('input[name=q]') || {}).value; pcMount(el, el.id === 'pipchat'); const i = el.querySelector('input[name=q]'); if (i && focus) i.focus(); }); }
function pcOpen() {
  if (!pipOn() || PC.open) { document.querySelector('#pipchat input[name=q]')?.focus(); return; }
  PC.open = true; const bk = document.createElement('div'); bk.id = 'pipback'; bk.addEventListener('click', pcClose); document.body.appendChild(bk);
  const el = document.createElement('div'); el.id = 'pipchat'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Chat with Pip'); document.body.appendChild(el); pcMount(el, true);
  requestAnimationFrame(() => { el.classList.add('in'); bk.classList.add('in'); el.querySelector('input[name=q]')?.focus(); document.getElementById('pipfab')?.classList.add('hide'); });
}
function pcClose() { const el = document.getElementById('pipchat'), bk = document.getElementById('pipback'); PC.open = false; el?.classList.remove('in'); bk?.classList.remove('in'); setTimeout(() => { el?.remove(); bk?.remove(); }, 260); document.getElementById('pipfab')?.classList.remove('hide'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && PC.open) pcClose(); });
// the Pip button, on every screen
function pcFab() {
  let f = document.getElementById('pipfab');
  const show = pipOn() && !(typeof modal !== 'undefined' && modal) && route && route.v !== 'welcome' && !(route.v === 'chat' && route.c) && !document.getElementById('saver') && !document.querySelector('.scanstage');
  if (!show) { f?.remove(); return; }
  if (!f) { f = document.createElement('button'); f.id = 'pipfab'; f.setAttribute('aria-label', 'Talk to Pip'); f.title = 'Talk to Pip'; f.innerHTML = pip(54, '', PIP_HEAD) + '<i class="pfdot"></i>'; f.addEventListener('click', () => { if (typeof wide === 'function' && wide() && route.v === 'chat') { const i = document.querySelector('.pipmount input[name=q]'); if (i) { i.focus(); return; } } pcOpen(); }); document.body.appendChild(f); }
  f.classList.toggle('hide', PC.open); f.classList.toggle('notab', !!(typeof wide === 'function' && wide()));
}
{ const _r = render; render = function () { const r = _r.apply(this, arguments); try { document.querySelectorAll('.pipmount').forEach(el => pcMount(el, false)); pcFab(); } catch (e) { } return r; }; }
setInterval(() => { try { pcFab(); } catch (e) { } }, 1500);
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a=pipopen]'); if (!t) return; e.stopPropagation(); if (typeof wide === 'function' && wide()) { if (route.c) go({ v: 'chat' }); setTimeout(() => document.querySelector('.pipmount input[name=q]')?.focus(), 80); } else pcOpen(); }, true);
// Messages: Pip is the first conversation, and fills the empty pane on wide screens
{ const _c = chatScreen; chatScreen = function () { let h = _c.apply(this, arguments); if (typeof h !== 'string' || !pipOn()) return h;
    const last = S.pipChat[S.pipChat.length - 1], prev = last ? (last.r === 'u' ? 'You: ' : '') + String(last.t).replace(/<[^>]+>/g, '').replace(/\n/g, ' ').slice(0, 60) : 'Ask me about your money or how anything works';
    const row = `<button class="crow pinned" data-a="pipopen"><span class="pipav">${pip(44, '', PIP_HEAD)}</span><div class="grow"><div class="crt"><span class="t ell">Pip</span><span class="pill">Assistant</span></div><div class="crs"><span class="ell">${esc(prev)}</span></div></div></button>`;
    const i = h.indexOf('class="chead2"'); if (i >= 0) { const j = h.indexOf('</button></div>', i); if (j >= 0) h = h.slice(0, j + 15) + row + h.slice(j + 15); }
    h = h.replace(/<div class="cconv"><div class="empty" style="margin:auto">[\s\S]*?Pick a chat[\s\S]*?<\/div><\/div>/, '<div class="cconv"><div class="pipmount embedded"></div></div>');
    return h; }; }
