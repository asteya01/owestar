/* Messages in the Claude preview. The preview can't reach the chat server, so nothing could ever answer.
   Here (and ONLY here: PRO_PREVIEW is false on the website, the desktop app and installed apps) messages are
   marked sent and the people in the chat reply, so you can see how Messages feels. Nothing leaves the page. */
(function () {
  if (typeof PRO_PREVIEW === 'undefined' || !PRO_PREVIEW) return;
  const LINES = {
    hi: ['Hey! 👋', 'Hi there!', 'Hello! What’s up?'],
    thanks: ['Anytime 🙌', 'No problem!', 'Of course!'],
    pay: ['Sending it now 💸', 'Paid! Check your Venmo.', 'Got it, will settle tonight.'],
    when: ['Around 7?', 'Sounds good, see you then.', 'I’m free after 6.'],
    q: ['Good question, let me check.', 'I think yes?', 'Not sure. What do you think?'],
    other: ['Got it 👍', 'Love that.', 'Same here 😄', 'Makes sense!', 'Ha, true.', 'On it.']
  };
  const pick = (k, c) => { const a = LINES[k]; c._pi = ((c._pi || 0) + 1); return a[c._pi % a.length]; };
  const kind = t => /\b(hi|hey|hello|yo)\b/i.test(t) ? 'hi' : /thank|thx/i.test(t) ? 'thanks' : /\$|\bpay|paid|owe|venmo|send/i.test(t) ? 'pay' : /\b(when|time|tonight|tomorrow)\b/i.test(t) ? 'when' : /\?/.test(t) ? 'q' : 'other';
  const people = c => { const g = S.groups.find(x => x.id === c.gid); const names = g ? g.members.filter(m => m.id !== me(g)).map(m => m.name) : (c.kind === 'duo' ? [c.name] : []); return names.length ? names : ['Sam']; };
  const _send = sendChat;
  sendChat = async function (c, p, ttl) {
    const m = await _send.apply(this, arguments);
    try {
      if (!m || !c) return m;
      setTimeout(() => {   // "delivered": the server would have echoed it back
        m.state = 'sent'; c.outbox = (c.outbox || []).filter(x => x.id !== m.id); save(); chatRefresh(c);
        if (p.k !== 'text' || !p.text) return;
        const who = people(c), name = who[Math.floor(Math.random() * who.length)];
        const typing = 900 + Math.random() * 1100;
        setTimeout(() => {
          const dev = 'sim_' + name.toLowerCase();
          c.devNames[dev] = name;
          c.msgs.push({ id: uid() + uid(), ts: Date.now(), dev, mine: false, state: 'sent', p: { k: 'text', text: pick(kind(p.text), c), n: name } });
          if (route.c !== c.id) c.unread = (c.unread || 0) + 1;
          save(); chatRefresh(c, true, true);
          if (route.c !== c.id && typeof say === 'function') say(`${name}: ${c.msgs[c.msgs.length - 1].p.text}`, null, { icon: 'forum', noUndo: true });
        }, typing);
      }, 500);
    } catch (e) { }
    return m;
  };
  // no "can't reach Owestar" worry in a preview
  try { const _hb = healthBanner; healthBanner = function () { const h = _hb.apply(this, arguments); return /Can.t reach Owestar/.test(h) ? '' : h; }; } catch (e) { }
})();
