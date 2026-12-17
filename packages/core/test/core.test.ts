import { describe, it, expect } from 'vitest';
import { parseAmount, divide, shares, balances, settleUp, isSquare, pipReply, parseExpense, byCategory, toCsv, PERMISSIONS } from '../src';
import type { Group } from '../src';

const g: Group = { id: 'g1', name: 'Trip', icon: 'plane', currency: 'USD', created: 0, members: [{ id: 'me', name: 'You' }, { id: 'sam', name: 'Sam' }, { id: 'ali', name: 'Alex' }], expenses: [] };

describe('money', () => {
  it('parses sums safely', () => { expect(parseAmount('12.50+8')).toBe(2050); expect(parseAmount('84/3')).toBe(2800); expect(parseAmount('(20+5)*2')).toBe(5000); expect(parseAmount('$1,200')).toBe(120000); });
  it('rejects code', () => { expect(parseAmount('alert(1)')).toBeNull(); expect(parseAmount('1+')).toBeNull(); expect(parseAmount('')).toBeNull(); expect(parseAmount('1/0')).toBeNull(); });
  it('divides without losing a cent', () => { expect(divide(100, 3)).toEqual([34, 33, 33]); expect(divide(100, 3).reduce((a, b) => a + b)).toBe(100); });
});
describe('splits', () => {
  it('equal', () => { const s = shares({ amount: 1000, split: { mode: 'equal', with: ['a', 'b', 'c'] } }); expect(Object.values(s).reduce((a, b) => a + b)).toBe(1000); });
  it('percent adds up', () => { const s = shares({ amount: 999, split: { mode: 'percent', values: { a: 50, b: 30, c: 20 }, with: ['a', 'b', 'c'] } }); expect(s.a + s.b + s.c).toBe(999); });
  it('shares', () => { const s = shares({ amount: 900, split: { mode: 'shares', values: { a: 2, b: 1 }, with: ['a', 'b'] } }); expect(s).toEqual({ a: 600, b: 300 }); });
  it('exact fixes tiny drift', () => { const s = shares({ amount: 1000, split: { mode: 'exact', values: { a: 333, b: 333, c: 333 }, with: ['a', 'b', 'c'] } }); expect(s.a + s.b + s.c).toBe(1000); });
});
describe('settling up', () => {
  const trip: Group = { ...g, expenses: [
    { id: '1', desc: 'Cabin', amount: 30000, paidBy: 'me', date: 1, category: 'travel', split: { mode: 'equal', with: ['me', 'sam', 'ali'] } },
    { id: '2', desc: 'Gas', amount: 6000, paidBy: 'sam', date: 2, category: 'transport', split: { mode: 'equal', with: ['me', 'sam', 'ali'] } },
  ] };
  it('balances add to zero', () => { expect(Object.values(balances(trip)).reduce((a, b) => a + b)).toBe(0); });
  it('uses the fewest payments', () => {
    const p = settleUp(balances(trip)); expect(p.length).toBeLessThanOrEqual(2);
    const net = balances(trip); p.forEach(x => { net[x.from] += x.amount; net[x.to] -= x.amount; }); expect(isSquare(net)).toBe(true);
  });
});
describe('Pip', () => {
  const ctx = { groups: [{ ...g, expenses: [{ id: '1', desc: 'Dinner', amount: 9000, paidBy: 'me', date: 1, category: 'food', split: { mode: 'equal' as const, with: ['me', 'sam', 'ali'] } }] }], meId: 'me' };
  it('answers balances', () => { expect(pipReply('what is my balance', ctx).text).toContain('owed'); });
  it('turns a sentence into a card', () => { const c = parseExpense('dinner 42 paid by Sam', ctx); expect(c).toMatchObject({ desc: 'Dinner', amount: 4200, paidBy: 'sam' }); });
  it('splits with named people', () => { const c = parseExpense('taxi 18 split with Sam', ctx)!; expect(c.with.sort()).toEqual(['me', 'sam']); });
  it('says when it does not know', () => { const r = pipReply('what is the capital of mars', ctx); expect(r.text.length).toBeGreaterThan(10); expect(r.card).toBeUndefined(); });
  it('knows how to help', () => { expect(pipReply('how do i invite friends', ctx).text).toContain('invite'); });
});
describe('insights and permissions', () => {
  it('groups by category', () => { expect(byCategory([{ id: '1', desc: 'a', amount: 100, paidBy: 'x', date: 1, category: 'food', split: { mode: 'equal', with: ['x'] } }])[0]).toEqual({ category: 'food', total: 100 }); });
  it('csv escapes quotes', () => { expect(toCsv([{ date: 0, group: 'a"b', desc: 'x', amount: 100, paidBy: 'me', category: 'food' }])).toContain('"a""b"'); });
  it('every permission has store-ready wording', () => { for (const [k, p] of Object.entries(PERMISSIONS)) { expect(p.why.length, k).toBeGreaterThan(30); if (k !== 'internet') { expect(p.ios.length, k).toBeGreaterThan(60); expect(p.android.length, k).toBeGreaterThan(40); } } });
});
