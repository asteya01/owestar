import type { Cents, Expense } from './types';
import { divide } from './money';

/** What each person owes for one expense, in cents. The result always adds up to the expense amount. */
export function shares(e: Pick<Expense, 'amount' | 'split'>): Record<string, Cents> {
  const ids = e.split.with, out: Record<string, Cents> = {};
  if (!ids.length) return out;
  const v = e.split.values || {};
  if (e.split.mode === 'equal') { divide(e.amount, ids.length).forEach((c, i) => { out[ids[i]] = c; }); return out; }
  if (e.split.mode === 'exact') {
    ids.forEach(id => { out[id] = Math.round(v[id] || 0); });
    fix(out, e.amount, ids); return out;
  }
  const weights = ids.map(id => Math.max(0, v[id] ?? (e.split.mode === 'shares' ? 1 : 0)));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let used = 0;
  ids.forEach((id, i) => { out[id] = Math.floor((e.amount * weights[i]) / sum); used += out[id]; });
  let left = e.amount - used, k = 0;
  while (left > 0) { out[ids[k % ids.length]] += 1; left--; k++; }
  return out;
}
/** If exact amounts are a few cents off the total, the last person absorbs it. */
function fix(out: Record<string, Cents>, total: Cents, ids: string[]) {
  const diff = total - ids.reduce((a, id) => a + out[id], 0);
  if (diff !== 0) out[ids[ids.length - 1]] += diff;
}
/** Is the split valid as typed? Returns a plain-English problem, or null. */
export function splitProblem(e: Pick<Expense, 'amount' | 'split'>): string | null {
  if (!e.split.with.length) return 'Pick at least one person to split with.';
  const v = e.split.values || {};
  if (e.split.mode === 'exact') { const t = e.split.with.reduce((a, id) => a + (v[id] || 0), 0); if (t !== e.amount) return `The amounts add up to ${(t / 100).toFixed(2)}, not ${(e.amount / 100).toFixed(2)}.`; }
  if (e.split.mode === 'percent') { const t = e.split.with.reduce((a, id) => a + (v[id] || 0), 0); if (Math.abs(t - 100) > 0.01) return `The percentages add up to ${t}%, not 100%.`; }
  return null;
}
