import React from 'react';
import { Share, View } from 'react-native';
import { BRAND, balances, formatMoney, settleUp } from '@owestar/core';
import { Avatar, Button, Card, Empty, Header, Money, Press, Rise, Screen, SectionTitle } from '../components/UI';
import { Icon } from '../components/Icon';
import { Text, useTheme } from '../theme';
import { useGroup, useStore } from '../store';
import { nameOf } from '../lib';
import { useToast } from '../components/Toast';
import { warn } from '../native/haptics';

export function GroupDetail({ route, navigation }: { route: any; navigation: any }) {
  const g = useGroup(route.params.id), { meId, removeExpense, removeGroup } = useStore(), { p } = useTheme(), toast = useToast();
  if (!g) return <Screen><Empty title="This group is gone" body="It was deleted." action="Back" onAction={() => navigation.goBack()} /></Screen>;
  const net = balances(g), plan = settleUp(net);
  return <Screen>
    <Header title={g.name} sub={`${g.members.length} people`} right={<Press onPress={() => Share.share({ message: `Join “${g.name}” on ${BRAND.name}: ${BRAND.site}/app/` })} style={{ padding: 8 }}><Icon name="link" color={p.accent} /></Press>} />
    <Card style={{ gap: 12 }}>{g.members.map(m => <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Avatar name={m.name} size={36} /><Text style={{ flex: 1 }}>{m.id === meId ? 'You' : m.name}</Text>
      <Money cents={Math.abs(net[m.id] || 0)} currency={g.currency} v="label" c={!net[m.id] ? 'text' : net[m.id] > 0 ? 'owed' : 'owe'} /></View>)}</Card>
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
      <Button title="Add expense" onPress={() => navigation.navigate('Tabs', { screen: 'Add', params: { groupId: g.id } })} style={{ flex: 1 }} />
      <Button kind="soft" title="Settle up" onPress={() => navigation.navigate('Tabs', { screen: 'Owe' })} style={{ flex: 1 }} /></View>
    {plan.length ? <><SectionTitle>Fewest payments to be square</SectionTitle>
      {plan.map((x, i) => <Rise key={i} i={i}><Card style={{ marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between' }}><Text>{nameOf(g, x.from)} pays {nameOf(g, x.to)}</Text><Text v="label">{formatMoney(x.amount, g.currency)}</Text></Card></Rise>)}</> : null}
    <SectionTitle>Expenses</SectionTitle>
    {!g.expenses.length ? <Empty title="No expenses yet" body="Add the first one and Owestar does the maths." /> :
      g.expenses.map((e, i) => <Rise key={e.id} i={i}><Card onPress={() => { removeExpense(g.id, e.id); warn(); toast('Expense deleted', () => useStore.setState(s => ({ groups: s.groups.map(x => x.id === g.id ? { ...x, expenses: [e, ...x.expenses] } : x) }))); }} style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Text v="label">{e.desc}</Text><Text v="small">{nameOf(g, e.paidBy)} paid · {new Date(e.date).toLocaleDateString()}</Text></View><Text v="label">{formatMoney(e.amount, g.currency)}</Text></Card></Rise>)}
    {g.expenses.length ? <Text v="small" style={{ textAlign: 'center', marginTop: 4 }}>Tap an expense to delete it. You can undo.</Text> : null}
    <Button kind="ghost" title="Delete group" onPress={() => { removeGroup(g.id); navigation.popToTop(); toast('Group deleted'); }} style={{ marginTop: 24 }} />
  </Screen>;
}
