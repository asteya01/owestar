import type { Tier } from './types';

export type PlanId = 'pro' | 'max';
export interface BillingResult { ok: boolean; tier: Tier; /** when the paid period ends (ms since 1970), if the store says */ until?: number; cancelled?: boolean; error?: string; }
/**
 * One interface, three implementations:
 *   - iPhone:  Apple in-app purchase (StoreKit), through RevenueCat
 *   - Android: Google Play Billing, through RevenueCat
 *   - Desktop: Stripe card form inside the app (desk/app/checkout.js)
 * Apple and Google require their own billing for subscriptions sold inside their apps.
 */
export interface BillingProvider {
  readonly name: string;
  init(userId: string): Promise<void>;
  tier(): Promise<Tier>;
  priceLabel(plan: PlanId): Promise<string | null>;
  purchase(plan: PlanId): Promise<BillingResult>;
  restore(): Promise<BillingResult>;
  manageUrl(): string;
}
export const tierRank: Record<Tier, number> = { free: 0, pro: 1, max: 2 };
export const atLeast = (have: Tier, need: Tier) => tierRank[have] >= tierRank[need];
