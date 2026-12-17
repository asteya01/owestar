import React, { useState } from 'react';
import { View } from 'react-native';
import { formatMoney } from '@owestar/core';
import { Avatar, Button, Card, Chip, Empty, Field, Header, Rise, Screen, SectionTitle } from '../components/UI';
import { Text } from '../theme';
import { useStore } from '../store';
import { allPayments, nameOf, open, payLink, type PayApp } from '../lib';
import { useToast } from '../components/Toast';
import { success } from '../native/haptics';
import { remindToSettle } from '../native/notifications';

/** “Owe & pay”: who to pay, who owes you, one-tap payment links, and “mark paid”. */
export function Owe() {
  const { groups, meId, addExpense } = useStore(), toast = useToast();
  const { toPay, toGet } = allPayments(groups, meId);
  const [app, setApp] = useState<PayApp>('venmo'), [handle, setHandle] = useState('');
  const markPaid = (gid: string, from: string, to: string, amount: number) => {
    addExpense(gid, { desc: 'Payment', amount, paidBy: from, date: Date.now(), category: 'other', split: { mode: 'exact', with: [to], values: { [to]: amount } }, settle: true });
    success(); toast('Marked as paid');
  };
  if (!toPay.length && !toGet.length) return <Screen><Header title="Owe & pay" /><Empty icon="✨" title="Everyone’s square" body="Nobody owes anybody. Enjoy it." /></Screen>;
  return <Screen><Header title="Owe & pay" sub="The fewest payments to get everyone square." />
    {toPay.length ? <><SectionTitle>You pay</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>{(['venmo', 'paypal', 'cashapp'] as PayApp[]).map(a => <Chip key={a} label={{ venmo: 'Venmo', paypal: 'PayPal', cashapp: 'Cash App' }[a]} on={app === a} onPress={() => setApp(a)} />)}</View>
      <Field value={handle} onChangeText={setHandle} placeholder="Their username (optional)" autoCapitalize="none" />
      <View style={{ height: 10 }} />
      {toPay.map((x, i) => <Rise key={i} i={i}><Card style={{ marginBottom: 10, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar name={nameOf(x.group, x.to)} /><View style={{ flex: 1 }}><Text v="label">{nameOf(x.group, x.to)}</Text><Text v="small">{x.group.name}</Text></View><Text v="h2" c="owe">{formatMoney(x.amount, x.group.currency)}</Text></View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button small title="Pay" disabled={!handle.trim()} onPress={() => open(payLink(app, handle.trim(), x.amount, x.group.name))} style={{ flex: 1 }} />
          <Button small kind="soft" title="Mark paid" onPress={() => markPaid(x.group.id, x.from, x.to, x.amount)} style={{ flex: 1 }} /></View></Card></Rise>)}</> : null}
    {toGet.length ? <><SectionTitle>Owed to you</SectionTitle>
      {toGet.map((x, i) => <Rise key={i} i={i}><Card style={{ marginBottom: 10, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar name={nameOf(x.group, x.from)} /><View style={{ flex: 1 }}><Text v="label">{nameOf(x.group, x.from)}</Text><Text v="small">{x.group.name}</Text></View><Text v="h2" c="owed">{formatMoney(x.amount, x.group.currency)}</Text></View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button small kind="soft" title="Remind in 3 days" onPress={async () => { const id = await remindToSettle(nameOf(x.group, x.from)); toast(id ? 'Reminder set' : 'Turn on notifications in Settings > Permissions'); }} style={{ flex: 1 }} />
          <Button small title="They paid me" onPress={() => markPaid(x.group.id, x.from, x.to, x.amount)} style={{ flex: 1 }} /></View></Card></Rise>)}</> : null}
  </Screen>;
}
