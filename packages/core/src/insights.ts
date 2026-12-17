import type { Cents, Expense } from './types';

export function byCategory(expenses: Expense[]): { category: string; total: Cents }[] {
  const m = new Map<string, Cents>();
  expenses.filter(e => !e.settle).forEach(e => m.set(e.category, (m.get(e.category) || 0) + e.amount));
  return [...m.entries()].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
}
export function byMonth(expenses: Expense[], months = 6, now = Date.now()): { label: string; total: Cents }[] {
  const out: { label: string; total: Cents; key: string }[] = [];
  const d = new Date(now);
  for (let i = months - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push({ key: `${x.getFullYear()}-${x.getMonth()}`, label: x.toLocaleString('en', { month: 'short' }), total: 0 }); }
  expenses.filter(e => !e.settle).forEach(e => { const x = new Date(e.date), k = `${x.getFullYear()}-${x.getMonth()}`, o = out.find(r => r.key === k); if (o) o.total += e.amount; });
  return out.map(({ label, total }) => ({ label, total }));
}
export function toCsv(rows: { date: number; group: string; desc: string; amount: Cents; paidBy: string; category: string }[]): string {
  const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  return ['Date,Group,What,Amount,Paid by,Category', ...rows.map(r => [new Date(r.date).toISOString().slice(0, 10), q(r.group), q(r.desc), (r.amount / 100).toFixed(2), q(r.paidBy), q(r.category)].join(','))].join('\n');
}
