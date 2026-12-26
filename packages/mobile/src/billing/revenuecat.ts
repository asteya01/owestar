import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';
import { ENTITLEMENTS, PLANS, type BillingProvider, type BillingResult, type PlanId, type Tier } from '@owestar/core';

/** Public SDK keys from RevenueCat (these are not secrets). Put them in apps/ios/.env and apps/android/.env as EXPO_PUBLIC_RC_KEY. */
const KEY = process.env.EXPO_PUBLIC_RC_KEY || '';
const tierOf = (ent: Record<string, unknown>): Tier => ent[ENTITLEMENTS.max] ? 'max' : ent[ENTITLEMENTS.pro] ? 'pro' : 'free';
const untilOf = (ent: Record<string, any>): number | undefined => { const e = ent[ENTITLEMENTS.max] || ent[ENTITLEMENTS.pro]; return e && e.expirationDateMillis ? Number(e.expirationDateMillis) : undefined; };

let who = '';
export const revenueCat: BillingProvider = {
  name: Platform.OS === 'ios' ? 'App Store' : 'Google Play',
  // Every customer is their own RevenueCat user: the app's Pro ID (32 hex characters). Until it is known the store connection
  // is anonymous, and identify() attaches the ID (RevenueCat keeps anything bought before as an alias of it).
  async init(userId) { if (!KEY) return; Purchases.configure({ apiKey: KEY, appUserID: /^[a-f0-9]{32}$/.test(userId || '') ? userId : null }); if (/^[a-f0-9]{32}$/.test(userId || '')) who = userId as string; },
  async identify(userId) { if (!KEY || !/^[a-f0-9]{32}$/.test(userId || '') || who === userId) return; try { await Purchases.logIn(userId); who = userId; } catch { /* the next purchase retries */ } },
  async current() { if (!KEY) return { ok: false, tier: 'free', configured: false }; try { const ci = await Purchases.getCustomerInfo(), t = tierOf(ci.entitlements.active); return { ok: t !== 'free', tier: t, until: untilOf(ci.entitlements.active), configured: true }; } catch { return { ok: false, tier: 'free', configured: false }; } },
  async tier() { if (!KEY) return 'free'; try { return tierOf((await Purchases.getCustomerInfo()).entitlements.active); } catch { return 'free'; } },
  async priceLabel(plan: PlanId) {
    if (!KEY) return `$${PLANS[plan].yearly} a year`;
    try { const o = await Purchases.getOfferings(); const pk = o.current?.availablePackages.find(p => p.identifier === plan || p.product.identifier.includes(plan)); return pk ? `${pk.product.priceString} a year` : null; } catch { return null; }
  },
  async purchase(plan: PlanId): Promise<BillingResult> {
    // While you are testing (no RevenueCat key yet) the button just unlocks the plan, so you can try every Premium screen. Release builds never do this.
    if (!KEY && __DEV__) return { ok: true, tier: plan };
    if (!KEY) return { ok: false, tier: 'free', error: 'Purchases are not set up yet. Add your RevenueCat key (see docs/STORE-LAUNCH.md).' };
    try {
      const o = await Purchases.getOfferings(); const pk = o.current?.availablePackages.find(p => p.identifier === plan || p.product.identifier.includes(plan));
      if (!pk) return { ok: false, tier: 'free', error: 'That plan isn’t available right now.' };
      const r = await Purchases.purchasePackage(pk); const t = tierOf(r.customerInfo.entitlements.active);
      return { ok: t !== 'free', tier: t, until: untilOf(r.customerInfo.entitlements.active) };
    } catch (e: unknown) { const x = e as { userCancelled?: boolean; message?: string }; return x.userCancelled ? { ok: false, tier: 'free', cancelled: true } : { ok: false, tier: 'free', error: x.message || 'The purchase didn’t go through.' }; }
  },
  async restore() {
    if (!KEY) return { ok: false, tier: 'free', error: 'Purchases are not set up yet.' };
    try { const ci = await Purchases.restorePurchases(); const t = tierOf(ci.entitlements.active); return { ok: t !== 'free', tier: t, until: untilOf(ci.entitlements.active) }; } catch (e: unknown) { return { ok: false, tier: 'free', error: (e as Error).message }; }
  },
  manageUrl: () => Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions',
};
