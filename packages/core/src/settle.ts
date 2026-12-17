import type { Cents, Group, Payment } from './types';
import { shares } from './split';

/** Net balance per member: positive means they are owed money, negative means they owe. */
export function balances(g: Pick<Group, 'members' | 'expenses'>): Record<string, Cents> {
  const net: Record<string, Cents> = {};
  g.members.forEach(m => { net[m.id] = 0; });
  for (const e of g.expenses) {
    net[e.paidBy] = (net[e.paidBy] || 0) + e.amount;
    const s = shares(e);
    for (const id of Object.keys(s)) net[id] = (net[id] || 0) - s[id];
  }
  return net;
}

/** The fewest payments that make everyone square. */
export function settleUp(net: Record<string, Cents>): Payment[] {
  const pos = Object.entries(net).filter(([, c]) => c > 0).map(([id, c]) => ({ id, c })).sort((a, b) => b.c - a.c);
  const neg = Object.entries(net).filter(([, c]) => c < 0).map(([id, c]) => ({ id, c: -c })).sort((a, b) => b.c - a.c);
  const out: Payment[] = [];
  let i = 0, j = 0;
  while (i < pos.length && j < neg.length) {
    const amt = Math.min(pos[i].c, neg[j].c);
    if (amt > 0) out.push({ from: neg[j].id, to: pos[i].id, amount: amt });
    pos[i].c -= amt; neg[j].c -= amt;
    if (pos[i].c === 0) i++;
    if (neg[j].c === 0) j++;
  }
  return out;
}

export const isSquare = (net: Record<string, Cents>) => Object.values(net).every(c => c === 0);
