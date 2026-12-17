import React, { useRef, useState } from 'react';
import { Dimensions, FlatList, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { BRAND, ONBOARDING, space } from '@owestar/core';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, useTheme } from '../theme';
import { Button, Field } from '../components/UI';
import { Mark } from '../components/Brand';
import { useStore } from '../store';
import { success } from '../native/haptics';

const W = Dimensions.get('window').width;
export function Onboarding() {
  const { p } = useTheme(), ins = useSafeAreaInsets(), [i, setI] = useState(0), [name, setName] = useState(''), ref = useRef<FlatList>(null);
  const store = useStore();
  const last = i === ONBOARDING.length;
  const next = () => { if (last) { if (name.trim()) store.setName(name.trim()); success(); store.set({ onboarded: true }); } else { ref.current?.scrollToIndex({ index: i + 1, animated: true }); setI(i + 1); } };
  const pages = [...ONBOARDING, { title: 'What should friends call you?', body: 'Just a first name. You can change it any time.' }];
  return <View style={{ flex: 1, backgroundColor: p.bg, paddingTop: ins.top + 24, paddingBottom: ins.bottom + 16 }}>
    <Animated.View entering={FadeIn.duration(700)} style={{ alignItems: 'center', marginTop: 16 }}><Mark size={84} /><Text v="h2" style={{ marginTop: 8 }}>{BRAND.name}</Text></Animated.View>
    <FlatList ref={ref} data={pages} horizontal pagingEnabled scrollEnabled={false} showsHorizontalScrollIndicator={false} keyExtractor={x => x.title}
      renderItem={({ item, index }) => <View style={{ width: W, paddingHorizontal: 32, justifyContent: 'center', gap: 12 }}>
        <Text v="title" style={{ textAlign: 'center' }}>{item.title}</Text>
        <Text style={{ textAlign: 'center' }} c="text2">{item.body}</Text>
        {index === ONBOARDING.length ? <View style={{ marginTop: 12 }}><Field value={name} onChangeText={setName} placeholder="Your first name" autoCapitalize="words" returnKeyType="done" onSubmitEditing={next} /></View> : null}
      </View>} />
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: space.l }}>
      {pages.map((_, k) => <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? p.accent : p.line }} />)}</View>
    <View style={{ paddingHorizontal: space.xl }}><Button title={last ? 'Get started' : 'Continue'} onPress={next} /></View>
  </View>;
}
