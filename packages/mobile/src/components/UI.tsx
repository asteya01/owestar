import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatMoney, radius, space, spring } from '@owestar/core';
import { Text, useTheme } from '../theme';
import { tap } from '../native/haptics';

const AP = Animated.createAnimatedComponent(Pressable);
/** Every tappable thing shrinks a little on press and springs back. Same spring everywhere. */
export function Press({ children, style, onPress, haptic = true, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; haptic?: boolean }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <AP {...rest} android_ripple={Platform.OS === 'android' ? { color: '#7F7F7F22', borderless: false } : undefined}
    onPressIn={() => { s.value = withSpring(0.97, spring); }} onPressOut={() => { s.value = withSpring(1, spring); }}
    onPress={e => { if (haptic) tap(); onPress?.(e); }} style={[a, style]}>{children as React.ReactNode}</AP>;
}

export function Screen({ children, scroll = true, pad = true, bottom = 24 }: { children: React.ReactNode; scroll?: boolean; pad?: boolean; bottom?: number }) {
  const { p } = useTheme(), ins = useSafeAreaInsets();
  const inner = { paddingTop: ins.top + 8, paddingHorizontal: pad ? space.l : 0, paddingBottom: bottom + ins.bottom };
  return scroll
    ? <ScrollView style={{ flex: 1, backgroundColor: p.bg }} contentContainerStyle={inner} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
    : <View style={[{ flex: 1, backgroundColor: p.bg }, inner]}>{children}</View>;
}

/** Cards and rows rise in one after another. Pass an index to stagger them. */
export function Rise({ children, i = 0, style }: { children: React.ReactNode; i?: number; style?: StyleProp<ViewStyle> }) {
  return <Animated.View entering={FadeInDown.delay(Math.min(i, 8) * 45).springify().damping(16)} style={style}>{children}</Animated.View>;
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { p, isDark } = useTheme();
  const base: ViewStyle = { backgroundColor: p.card, borderRadius: radius.l, padding: space.l, borderWidth: StyleSheet.hairlineWidth, borderColor: p.line, ...(isDark ? {} : Platform.select({ ios: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }, android: { elevation: 1 } })) };
  return onPress ? <Press onPress={onPress} style={[base, style]}>{children}</Press> : <View style={[base, style]}>{children}</View>;
}

export function Button({ title, onPress, kind = 'primary', icon, disabled, loading, small, style }: { title: string; onPress: () => void; kind?: 'primary' | 'soft' | 'ghost' | 'danger'; icon?: string; disabled?: boolean; loading?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const { p } = useTheme();
  const bg = kind === 'primary' ? p.accent : kind === 'danger' ? p.owe : kind === 'soft' ? p.soft : 'transparent';
  const fg = kind === 'primary' || kind === 'danger' ? p.onAccent : kind === 'soft' ? p.accent : p.text2;
  return <Press onPress={onPress} disabled={disabled || loading} accessibilityRole="button" accessibilityLabel={title}
    style={[{ height: small ? 38 : 52, paddingHorizontal: small ? 16 : 22, borderRadius: radius.pill, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: disabled ? 0.45 : 1, borderWidth: kind === 'ghost' ? StyleSheet.hairlineWidth : 0, borderColor: p.line }, style]}>
    <Text v="label" style={{ color: fg, fontSize: small ? 14 : 16 }}>{loading ? 'One moment…' : title}</Text>
  </Press>;
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  const { p } = useTheme();
  return <Press onPress={onPress} style={{ height: 36, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: on ? p.accent : p.soft }}>
    <Text v="label" style={{ color: on ? p.onAccent : p.accent, fontSize: 14 }}>{label}</Text></Press>;
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  const { p } = useTheme();
  return <View style={{ flexDirection: 'row', backgroundColor: p.soft, borderRadius: radius.m, padding: 3 }}>
    {options.map(o => <Press key={o.id} onPress={() => onChange(o.id)} style={{ flex: 1, height: 36, borderRadius: radius.m - 3, alignItems: 'center', justifyContent: 'center', backgroundColor: value === o.id ? p.card : 'transparent' }}>
      <Text v="label" style={{ fontSize: 14, color: value === o.id ? p.text : p.text2 }}>{o.label}</Text></Press>)}
  </View>;
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { p } = useTheme(); const hue = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 360;
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: `hsl(${hue},45%,${p.bg === '#0E0E10' ? 28 : 88}%)`, alignItems: 'center', justifyContent: 'center' }}>
    <Text v="label" style={{ color: `hsl(${hue},45%,${p.bg === '#0E0E10' ? 80 : 30}%)`, fontSize: size * 0.4 }}>{name.slice(0, 1).toUpperCase()}</Text></View>;
}

/** Money that counts up to its value, so balances feel alive. Stops animating for people who turned motion off. */
export function Money({ cents, currency, v = 'body', c, signed }: { cents: number; currency: string; v?: 'big' | 'title' | 'h2' | 'body' | 'label'; c?: 'owed' | 'owe' | 'text'; signed?: boolean }) {
  const [shown, setShown] = useState(cents), from = useRef(cents);
  useEffect(() => {
    const start = from.current, delta = cents - start, t0 = Date.now(), dur = 600; let raf = 0;
    const step = () => { const k = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3); setShown(Math.round(start + delta * e)); if (k < 1) raf = requestAnimationFrame(step); else from.current = cents; };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [cents]);
  return <Text v={v} c={c}>{(signed && shown > 0 ? '+' : '') + formatMoney(shown, currency)}</Text>;
}

export function Empty({ title, body, action, onAction, icon = '🦉' }: { title: string; body: string; action?: string; onAction?: () => void; icon?: string }) {
  return <Rise style={{ alignItems: 'center', paddingVertical: space.xxl, gap: space.s }}>
    <Text style={{ fontSize: 54 }}>{icon}</Text><Text v="h2" style={{ textAlign: 'center' }}>{title}</Text><Text v="small" style={{ textAlign: 'center', maxWidth: 280 }}>{body}</Text>
    {action ? <Button title={action} onPress={onAction!} style={{ marginTop: space.m }} /> : null}</Rise>;
}

export function Field(props: TextInputProps & { label?: string }) {
  const { p } = useTheme(); const { label, style, ...rest } = props;
  return <View style={{ gap: 6 }}>{label ? <Text v="small">{label}</Text> : null}
    <TextInput placeholderTextColor={p.text3} {...rest} style={[{ height: 50, borderRadius: radius.m, paddingHorizontal: 14, backgroundColor: p.soft, color: p.text, fontFamily: 'DMSans_400Regular', fontSize: 16 }, style]} /></View>;
}

export function SectionTitle({ children }: { children: string }) { return <Text v="small" style={{ marginTop: space.xl, marginBottom: space.s, marginLeft: 4, fontFamily: 'DMSans_700Bold' }}>{children}</Text>; }
export function Header({ title, right, sub }: { title: string; right?: React.ReactNode; sub?: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: space.l }}>
    <View style={{ flex: 1 }}><Text v="title">{title}</Text>{sub ? <Text v="small">{sub}</Text> : null}</View>{right}</View>;
}
