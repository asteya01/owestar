import React from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { CATEGORIES, byCategory, byMonth, formatMoney, toCsv } from '@owestar/core';
import { Button, Card, Empty, Header, Rise, Screen, SectionTitle } from '../components/UI';
import { Text, useTheme } from '../theme';
import { useStore } from '../store';
import { Share } from 'react-native';
import { atLeast } from '@owestar/core';

const AR = Animated.createAnimatedComponent(Rect);
function Bar({ x, w, h, max, i, color }: { x: number; w: number; h: number; max: number; i: number; color: string }) {
  const k = useSharedValue(0); React.useEffect(() => { k.value = withDelay(i * 60, withTiming(1, { duration: 600 })); }, []);
  const props = useAnimatedProps(() => { const hh = (h / max) * 120 * k.value; return { y: 130 - hh, height: hh }; });
  return <AR x={x} width={w} rx={5} fill={color} animatedProps={props} />;
}
export function Insights({ navigation }: { navigation: any }) {
  const { groups, tier } = useStore(), { p } = useTheme();
  const all = groups.flatMap(g => g.expenses.filter(e => !e.settle)), cur = groups[0]?.currency || 'USD';
  if (!all.length) return <Screen><Header title="Insights" /><Empty icon="📊" title="Nothing to chart yet" body="Add a few expenses and your spending shows up here." /></Screen>;
  const cats = byCategory(all).slice(0, 6), months = byMonth(all).slice(-6), maxM = Math.max(...months.map(m => m.total), 1), maxC = Math.max(...cats.map(c => c.total), 1);
  const total = all.reduce((s, e) => s + e.amount, 0);
  const exportCsv = () => Share.share({ title: 'Owestar expenses', message: toCsv(groups.flatMap(g => g.expenses.map(e => ({ date: e.date, group: g.name, desc: e.desc, amount: e.amount, paidBy: g.members.find(m => m.id === e.paidBy)?.name || '', category: e.category })))) });
  return <Screen><Header title="Insights" sub="Where the money went." />
    <Rise><Card><Text v="small">Total spent together</Text><Text v="title">{formatMoney(total, cur)}</Text></Card></Rise>
    <SectionTitle>By month</SectionTitle>
    <Rise i={1}><Card><Svg width="100%" height={150} viewBox="0 0 300 150">{months.map((m, i) => <Bar key={m.label} i={i} x={10 + i * 48} w={34} h={m.total} max={maxM} color={p.accent} />)}</Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{months.map(m => <Text key={m.label} v="small" style={{ width: 48, textAlign: 'center' }}>{m.label.slice(-5)}</Text>)}</View></Card></Rise>
    <SectionTitle>By category</SectionTitle>
    {cats.map((c, i) => <Rise key={c.category} i={i + 2}><Card style={{ marginBottom: 8, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text v="label">{CATEGORIES.find(x => x.id === c.category)?.name || c.category}</Text><Text v="label">{formatMoney(c.total, cur)}</Text></View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: p.soft }}><View style={{ height: 8, borderRadius: 4, width: `${(c.total / maxC) * 100}%`, backgroundColor: p.accent }} /></View></Card></Rise>)}
    <Button kind="soft" title={atLeast(tier, 'pro') ? 'Export spreadsheet (CSV)' : 'Export spreadsheet (Pro)'} onPress={() => atLeast(tier, 'pro') ? exportCsv() : navigation.navigate('Paywall', { need: 'pro' })} style={{ marginTop: 14 }} />
  </Screen>;
}
