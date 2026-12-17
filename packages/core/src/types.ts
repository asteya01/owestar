/** Money is always whole cents (an integer). 12.34 dollars is 1234. */
export type Cents = number;

export interface Member { id: string; name: string; }
export type SplitMode = 'equal' | 'exact' | 'percent' | 'shares';
export interface Expense {
  id: string; desc: string; amount: Cents; paidBy: string; date: number; category: string;
  split: { mode: SplitMode; /** member id -> exact cents, percent, or shares (ignored for equal) */ values?: Record<string, number>; with: string[] };
  note?: string; receiptUri?: string; repeat?: 'weekly' | 'monthly' | null; settle?: boolean;
}
export interface Group { id: string; name: string; icon: string; currency: string; members: Member[]; expenses: Expense[]; created: number; }
export interface Payment { from: string; to: string; amount: Cents; }
export type Tier = 'free' | 'pro' | 'max';
