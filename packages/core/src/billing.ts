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
  /** Starts the store connection. Pass the person's Pro ID when known so purchases belong to THEM (never one shared id). */
  init(userId?: string): Promise<void>;
  /** Signs the store account in as this Pro ID (RevenueCat logIn). Safe to call again with the same ID. */
  identify(userId: string): Promise<void>;
  /** What the store says right now, without opening any store sheet. `configured` is false while no RevenueCat key is set. */
  current(): Promise<BillingResult & { configured: boolean }>;
  tier(): Promise<Tier>;
  priceLabel(plan: PlanId): Promise<string | null>;
  purchase(plan: PlanId): Promise<BillingResult>;
  restore(): Promise<BillingResult>;
  manageUrl(): string;
}
export const tierRank: Record<Tier, number> = { free: 0, pro: 1, max: 2 };
export const atLeast = (have: Tier, need: Tier) => tierRank[have] >= tierRank[need];
