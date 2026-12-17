import { Linking } from 'react-native';
import { balances, settleUp, type Group, type Payment } from '@owestar/core';

export const nameOf = (g: Group, id: string) => g.members.find(m => m.id === id)?.name ?? '?';
export const myNet = (g: Group, meId: string) => balances(g)[meId] || 0;
export function allPayments(groups: Group[], meId: string) {
  const toPay: (Payment & { group: Group })[] = [], toGet: (Payment & { group: Group })[] = [];
  for (const g of groups) for (const p of settleUp(balances(g))) { if (p.from === meId) toPay.push({ ...p, group: g }); else if (p.to === meId) toGet.push({ ...p, group: g }); }
  return { toPay, toGet };
}
export type PayApp = 'venmo' | 'paypal' | 'cashapp';
/** Opens the payment app (or its website) with the amount filled in. */
export function payLink(app: PayApp, handle: string, cents: number, note: string): string {
  const amt = (cents / 100).toFixed(2), n = encodeURIComponent(note), h = encodeURIComponent(handle.replace(/^[@$]/, ''));
  if (app === 'venmo') return `https://venmo.com/${h}?txn=pay&amount=${amt}&note=${n}`;
  if (app === 'paypal') return `https://paypal.me/${h}/${amt}`;
  return `https://cash.app/$${h}/${amt}`;
}
export const open = (url: string) => Linking.openURL(url).catch(() => {});
