import React from 'react';
import { View } from 'react-native';
import { formatMoney } from '@owestar/core';
import { Avatar, Button, Card, Empty, Header, Money, Press, Rise, Screen, SectionTitle } from '../components/UI';
import { Icon } from '../components/Icon';
import { Text, useTheme } from '../theme';
import { useStore } from '../store';
import { allPayments, myNet } from '../lib';

export function Home({ navigation }: { navigation: any }) {
  const { p } = useTheme(); const { groups, meId, meName } = useStore();
  const net = groups.reduce((s, g) => s + myNet(g, meId), 0), cur = groups[0]?.currency || 'USD';
  const { toPay, toGet } = allPayments(groups, meId);
  const hour = new Date().getHours(), hi = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return <Screen>
    <Header title={`${hi}, ${meName === 'You' ? 'friend' : meName}`} sub="Here’s where everyone stands." />
    <Rise><Card style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}>
      <Text v="small">{net === 0 ? 'You’re all square' : net > 0 ? 'You’re owed' : 'You owe'}</Text>
      <Money cents={Math.abs(net)} currency={cur} v="big" c={net === 0 ? 'text' : net > 0 ? 'owed' : 'owe'} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <Button small title="Add expense" onPress={() => navigation.navigate('Add')} />
        <Button small kind="soft" title="Settle up" onPress={() => navigation.navigate('Owe')} />
      </View>
    </Card></Rise>
    {!groups.length ? <Empty title="Start your first group" body="A trip, a flat, a dinner. Add the people and we’ll keep score." action="New group" onAction={() => navigation.navigate('NewGroup')} /> : <>
      {toPay.length + toGet.length > 0 ? <><SectionTitle>Next up</SectionTitle>
        {[...toPay, ...toGet].slice(0, 3).map((x, i) => <Rise key={x.from + x.to + i} i={i + 1}><Card onPress={() => navigation.navigate('Owe')} style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={x.group.members.find(m => m.id === (x.from === meId ? x.to : x.from))?.name || '?'} />
          <View style={{ flex: 1 }}><Text v="label">{x.from === meId ? `Pay ${x.group.members.find(m => m.id === x.to)?.name}` : `${x.group.members.find(m => m.id === x.from)?.name} owes you`}</Text><Text v="small">{x.group.name}</Text></View>
          <Text v="label" c={x.from === meId ? 'owe' : 'owed'}>{formatMoney(x.amount, x.group.currency)}</Text></Card></Rise>)}</> : null}
      <SectionTitle>Your groups</SectionTitle>
      {groups.map((g, i) => <Rise key={g.id} i={i}><Card onPress={() => navigation.navigate('Group', { id: g.id })} style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: p.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="users" color={p.accent} /></View>
        <View style={{ flex: 1 }}><Text v="label">{g.name}</Text><Text v="small">{g.members.length} people · {g.expenses.length} expenses</Text></View>
        <Icon name="chevron" size={18} color={p.text3} /></Card></Rise>)}
      <Button kind="ghost" title="New group" onPress={() => navigation.navigate('NewGroup')} style={{ marginTop: 6 }} /></>}
  </Screen>;
}
