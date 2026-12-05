/* Owestar's voice. Short, warm, specific; a friend who's good with money, never a form. Lines rotate so the same
   notification doesn't read the same way twice in a row. */
const pick = (list, seed) => list[Math.abs([...String(seed)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, Math.floor(Date.now() / 864e5))) % list.length];
const VOICE = {
  owedTitle: (f, a) => pick([`${f} still owes you ${a}`, `${a} from ${f} is still out there`, `Psst. ${f} owes you ${a}`], f),
  owedBody: (f, a, n) => n >= 3 ? `These nudges about ${f} don’t seem to be landing. We’ll stop for now. One tap still sends a friendly request.`
    : pick([`It’s been a week. That ${a} is starting to unpack its bags. Send ${f} a friendly nudge?`,
      `One tap sends ${f} your pay link. No awkward text required.`,
      `Owie drafted a very polite request. You just have to press send.`], f + n),
  oweTitle: (f, a) => pick([`You owe ${f} ${a}`, `${f}’s ${a} is waiting on you`], f),
  oweBody: (f, a, n) => n >= 3 ? `We’ve mentioned ${f} a few times, so we’ll go quiet. You know where to find us.`
    : pick([`Square up in one tap and stay ${f}’s favourite person.`, `Ten seconds now beats a “hey, did you get my message?” later.`, `Pay it, forget it. Owie will do a little spin.`], f + n),
  billTitle: (l, d) => d === 0 ? `${l} is due today` : `${l} is due tomorrow`,
  billBody: (share, grp, d, logged) => d === 0 ? `Your share is ${share}. Sort it now and the group chat stays about memes.` + (logged ? '' : ' Tap to split it.')
    : pick([`Your share is ${share}. Do it today and future you owes you one.`, `${share} for ${grp}. Ten seconds today saves a “did you pay?” tomorrow.`], grp) + (logged ? '' : ' Tap to split it.'),
  budget80: (g, left, days) => [`${g} is at 80% of its budget`, days ? `${left} left for ${days} days. Tacos, not lobster.` : `${left} left. Still plenty, just not lobster plenty.`],
  budgetOver: (g, over) => [`${g} just went over budget`, `By ${over}. No judgement. Owie has also ordered dessert before.`],
  confirmed: (n, a) => [`${n} got your ${a}`, `Confirmed. That one’s officially off your plate.`],
  plusOne: n => `${n} gave your message a +1`,
  test: ['Owie says hi', 'This is what an Owestar notification looks like. We keep them rare and worth opening.'],
  on: ['You’re in', 'We’ll only ping you when money moves, a bill is due or someone needs you. Promise.'],
  square: (n, a) => pick([`You and ${n} are square.`, `All square with ${n}.`, `${n} and you: even.`], n),
  squareSub: a => pick([`${a} settled. Nobody has to bring it up again.`, `${a} settled. Owie approves.`, `${a} settled. Friendship intact.`], a),
};
