import React, { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { PIP, formatMoney, pipReply, type PipCard } from '@owestar/core';
import { Button, Chip, Press } from '../components/UI';
import { Icon } from '../components/Icon';
import { Text, useTheme } from '../theme';
import { uid, useStore } from '../store';
import { success, tap } from '../native/haptics';
import { Field } from '../components/UI';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Pip answers on the phone, with no server and no limits. The words live in packages/core/src/config.ts. */
export function PipChat() {
  const { p } = useTheme(), ins = useSafeAreaInsets(), { pipChat, pushPip, groups, meId, addExpense } = useStore(), [text, setText] = useState(''), list = useRef<FlatList>(null);
  const ask = (q: string) => {
    if (!q.trim()) return; tap();
    pushPip({ id: uid(), from: 'me', text: q.trim() }); setText('');
    const r = pipReply(q, { groups, meId });
    setTimeout(() => { pushPip({ id: uid(), from: 'pip', text: r.text, sug: r.sug, card: r.card }); list.current?.scrollToEnd({ animated: true }); }, 350);
  };
  const confirm = (m: { id: string; card?: unknown }) => {
    const c = m.card as PipCard; const g = groups.find(x => x.id === c.groupId); if (!g) return;
    addExpense(g.id, { desc: c.desc, amount: c.amount, paidBy: c.paidBy, date: Date.now(), category: 'other', split: { mode: 'equal', with: c.with } });
    useStore.setState(s => ({ pipChat: s.pipChat.map(x => x.id === m.id ? { ...x, cardDone: true } : x) })); success();
    pushPip({ id: uid(), from: 'pip', text: `Added. ${c.desc}, ${formatMoney(c.amount, g.currency)}.` });
  };
  const last = pipChat[pipChat.length - 1];
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: p.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={ins.bottom + 48}>
    <FlatList ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingTop: ins.top + 16, gap: 10 }} data={pipChat} keyExtractor={m => m.id}
      onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
      ListHeaderComponent={<View style={{ alignItems: 'center', gap: 6, marginBottom: 14 }}><Text style={{ fontSize: 46 }}>🦉</Text><Text v="h2">{PIP.name}</Text><Text v="small" style={{ textAlign: 'center' }}>{PIP.intro}</Text></View>}
      renderItem={({ item: m }) => <Animated.View entering={FadeInDown.springify().damping(15)} style={{ alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '82%', gap: 8 }}>
        <View style={{ backgroundColor: m.from === 'me' ? p.accent : p.card, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14, borderWidth: m.from === 'me' ? 0 : 0.5, borderColor: p.line }}>
          <Text style={{ color: m.from === 'me' ? p.onAccent : p.text }}>{m.text}</Text></View>
        {m.card && !m.cardDone ? <Button small title="Add it" onPress={() => confirm(m)} /> : null}
      </Animated.View>} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
      {(last?.from === 'pip' && last.sug ? last.sug : !pipChat.length ? PIP.suggestions : []).map(s => <Chip key={s} label={s} onPress={() => ask(s)} />)}</View>
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingBottom: 12, alignItems: 'center' }}>
      <View style={{ flex: 1 }}><Field value={text} onChangeText={setText} placeholder="Ask Pip, or type an expense" onSubmitEditing={() => ask(text)} returnKeyType="send" style={{ borderRadius: 25, height: 48 }} /></View>
      <Press onPress={() => ask(text)} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: p.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" color={p.onAccent} size={20} /></Press></View>
  </KeyboardAvoidingView>;
}
