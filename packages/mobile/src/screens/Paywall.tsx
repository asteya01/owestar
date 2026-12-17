import React, { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { PLANS, type PlanId } from '@owestar/core';
import { Button, Card, Header, Press, Rise, Screen } from '../components/UI';
import { Icon } from '../components/Icon';
import { Text, useTheme } from '../theme';
import { useStore } from '../store';
import { billing } from '../billing';
import { useToast } from '../components/Toast';
import { success } from '../native/haptics';

/** The checkout inside the app. It uses the App Store (iPhone) or Google Play (Android), which is what both stores require for subscriptions. */
export function Paywall({ route, navigation }: { route: any; navigation: any }) {
  const { p } = useTheme(), toast = useToast(), { tier, setTier } = useStore();
  const [plan, setPlan] = useState<PlanId>(route.params?.need === 'max' ? 'max' : 'pro'), [busy, setBusy] = useState(false), [price, setPrice] = useState<Record<string, string>>({});
  useEffect(() => { (['pro', 'max'] as PlanId[]).forEach(async k => { const l = await billing.priceLabel(k); if (l) setPrice(x => ({ ...x, [k]: l })); }); }, []);
  const buy = async () => {
    setBusy(true); const r = await billing.purchase(plan); setBusy(false);
    if (r.ok) { setTier(r.tier); success(); toast(`Welcome to ${PLANS[plan].name}`); navigation.goBack(); }
    else if (!r.cancelled) toast(r.error || 'The purchase didn’t go through.');
  };
  const restore = async () => { setBusy(true); const r = await billing.restore(); setBusy(false); if (r.ok) { setTier(r.tier); success(); toast('Purchases restored'); navigation.goBack(); } else toast(r.error || 'Nothing to restore yet.'); };
  const P = PLANS[plan];
  return <Screen>
    <Header title="Owestar Premium" sub={`${P.trialDays} days free, then ${price[plan] || `$${P.yearly} a year`}. Cancel any time.`} />
    <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
      {(['pro', 'max'] as PlanId[]).map(k => <Press key={k} onPress={() => setPlan(k)} style={{ flex: 1, borderRadius: 18, padding: 16, backgroundColor: plan === k ? p.accent : p.card, borderWidth: 0.5, borderColor: p.line }}>
        <Text v="h2" style={{ color: plan === k ? p.onAccent : p.text }}>{PLANS[k].name}</Text>
        <Text v="small" style={{ color: plan === k ? p.onAccent : p.text2 }}>{price[k] || `$${PLANS[k].yearly} a year`}</Text></Press>)}</View>
    <Rise><Card style={{ gap: 12 }}><Text v="small">{P.blurb}</Text>{P.features.map(f => <View key={f} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name="check" color={p.owed} size={18} /><Text style={{ flex: 1 }}>{f}</Text></View>)}</Card></Rise>
    <View style={{ marginTop: 20, gap: 10 }}>
      <Button title={tier === plan ? 'You have this plan' : `Start ${P.trialDays}-day free trial`} onPress={buy} loading={busy} disabled={tier === plan} />
      <Button kind="ghost" title="Restore purchases" onPress={restore} />
    </View>
    <Text v="small" style={{ textAlign: 'center', marginTop: 16 }}>Payment is charged to your {Platform.OS === 'ios' ? 'Apple ID' : 'Google Play account'} when the trial ends. The subscription renews every year unless you cancel at least 24 hours before it renews. Manage or cancel in your {Platform.OS === 'ios' ? 'App Store' : 'Google Play'} settings.</Text>
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 10 }}>
      <Press onPress={() => Linking.openURL('https://owestar.asteya.workers.dev/terms.html')}><Text v="small" c="accent">Terms</Text></Press>
      <Press onPress={() => Linking.openURL('https://owestar.asteya.workers.dev/privacy.html')}><Text v="small" c="accent">Privacy</Text></Press></View>
  </Screen>;
}
