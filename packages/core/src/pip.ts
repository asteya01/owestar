import { PIP } from './config';
import { balances } from './settle';
import { formatMoney, parseAmount } from './money';
import type { Cents, Group } from './types';

export interface PipCard { desc: string; amount: Cents; paidBy: string; with: string[]; groupId: string; }
export interface PipReply { text: string; sug?: string[]; card?: PipCard; }
export interface PipContext { groups: Group[]; meId: string; }
const pick = <T,>(a: T[], seed: string): T => a[[...seed].reduce((n, c) => n + c.charCodeAt(0), 0) % a.length];
const norm = (s: string) => s.toLowerCase().trim().replace(/[?!.,]+$/g, '').replace(/\s+/g, ' ');

function totals(ctx: PipContext) {
  const owedToMe: { name: string; cents: Cents; cur: string }[] = [], iOwe: { name: string; cents: Cents; cur: string }[] = [];
  for (const g of ctx.groups) {
    const net = balances(g);
    for (const m of g.members) if (m.id !== ctx.meId) {
      // simple pairwise view: what that person's balance implies relative to you in this group
      const mine = net[ctx.meId] || 0, theirs = net[m.id] || 0;
      if (mine > 0 && theirs < 0) owedToMe.push({ name: m.name, cents: Math.min(mine, -theirs), cur: g.currency });
      if (mine < 0 && theirs > 0) iOwe.push({ name: m.name, cents: Math.min(-mine, theirs), cur: g.currency });
    }
  }
  return { owedToMe, iOwe };
}
const list = (a: { name: string; cents: Cents; cur: string }[]) => a.map(x => `${x.name} ${formatMoney(x.cents, x.cur)}`).join(', ');

/** Turns “dinner 42 paid by Sam” or “taxi 18 split with Sam and Alex” into a card to confirm. */
export function parseExpense(text: string, ctx: PipContext): PipCard | null {
  const g = ctx.groups[0]; if (!g) return null;
  const m = /^(?:add\s+)?(.+?)\s+\$?([0-9][0-9.,+*/()-]*)(?:\s+(.*))?$/i.exec(text.trim());
  if (!m) return null;
  const amount = parseAmount(m[2]); if (!amount) return null;
  const rest = (m[3] || '').toLowerCase();
  const find = (n: string) => g.members.find(x => x.name.toLowerCase() === n.toLowerCase());
  let paidBy = ctx.meId;
  const pb = /paid by (\w+)/.exec(rest); if (pb) { const x = pb[1] === 'me' ? { id: ctx.meId } : find(pb[1]); if (x) paidBy = x.id; }
  let withIds = g.members.map(x => x.id);
  const sw = /(?:split )?with ([\w\s,]+?)(?:$| paid)/.exec(rest);
  if (sw) { const ids = sw[1].split(/,| and /).map(s => s.trim()).filter(Boolean).map(find).filter(Boolean).map(x => x!.id); if (ids.length) withIds = [...new Set([ctx.meId, ...ids])]; }
  return { desc: m[1].replace(/^\w/, c => c.toUpperCase()), amount, paidBy, with: withIds, groupId: g.id };
}

export function pipReply(q: string, ctx: PipContext): PipReply {
  const low = norm(q);
  if (/^(hi|hello|hey|yo|good (morning|afternoon|evening))$/.test(low)) return { text: pick(PIP.greeting, low), sug: PIP.suggestions.slice(0, 3) };
  if (/^(thanks|thank you|thx|ty)$/.test(low)) return { text: pick(PIP.thanks, low) };
  if (/what can (you|i)|^help$|^menu$/.test(low)) return { text: 'I can tell you who owes whom, add an expense from a sentence like “dinner 42 paid by Sam”, and explain any feature.', sug: PIP.suggestions };
  const t = totals(ctx);
  if (/balance|where do i stand|am i square/.test(low)) {
    if (!t.owedToMe.length && !t.iOwe.length) return { text: PIP.allSquare };
    const parts = [t.owedToMe.length ? `You’re owed ${list(t.owedToMe)}.` : '', t.iOwe.length ? `You owe ${list(t.iOwe)}.` : ''].filter(Boolean);
    return { text: parts.join(' '), sug: ['Who owes me?', 'What do I owe?'] };
  }
  if (/who owes me|owes me/.test(low)) return t.owedToMe.length ? { text: `${list(t.owedToMe)}.`, sug: ['What do I owe?'] } : { text: 'Nobody owes you right now.' };
  if (/what do i owe|who do i owe/.test(low)) return t.iOwe.length ? { text: `You owe ${list(t.iOwe)}.`, sug: ['Who owes me?'] } : { text: 'You don’t owe anyone. Nice.' };
  const card = parseExpense(q, ctx);
  if (card) return { text: `Got it: ${card.desc}, ${formatMoney(card.amount, ctx.groups[0].currency)}. Add it?`, card };
  const h = PIP.help.find(x => x.match.some(w => low.includes(w)));
  if (h) return { text: h.answer, sug: PIP.suggestions.slice(0, 2) };
  return { text: pick(PIP.unknown, low), sug: PIP.suggestions.slice(0, 3) };
}
