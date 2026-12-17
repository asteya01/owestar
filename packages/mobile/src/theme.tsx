import React, { createContext, useContext, useMemo } from 'react';
import { Platform, StyleSheet, Text as RNText, type TextProps, useColorScheme } from 'react-native';
import { dark, light, type Palette } from '@owestar/core';
import { useStore } from './store';

export interface Theme { p: Palette; isDark: boolean; ios: boolean; }
const Ctx = createContext<Theme>({ p: light, isDark: false, ios: Platform.OS === 'ios' });
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pref = useStore(s => s.settings.theme), sys = useColorScheme();
  const isDark = pref === 'system' ? sys === 'dark' : pref === 'dark';
  const v = useMemo(() => ({ p: isDark ? dark : light, isDark, ios: Platform.OS === 'ios' }), [isDark]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);

/** Font families. They are loaded in App.tsx from @expo-google-fonts/dm-sans. */
export const FONT = { regular: 'DMSans_400Regular', medium: 'DMSans_500Medium', bold: 'DMSans_700Bold' };
type Variant = 'title' | 'h2' | 'body' | 'small' | 'label' | 'big';
const sizes: Record<Variant, { fontSize: number; fontFamily: string; lineHeight: number }> = {
  big: { fontSize: 52, fontFamily: FONT.bold, lineHeight: 58 }, title: { fontSize: 30, fontFamily: FONT.bold, lineHeight: 36 }, h2: { fontSize: 19, fontFamily: FONT.bold, lineHeight: 25 },
  body: { fontSize: 16, fontFamily: FONT.regular, lineHeight: 22 }, small: { fontSize: 13, fontFamily: FONT.regular, lineHeight: 18 }, label: { fontSize: 15, fontFamily: FONT.medium, lineHeight: 20 },
};
export function Text({ v = 'body', c, style, ...rest }: TextProps & { v?: Variant; c?: 'text' | 'text2' | 'text3' | 'accent' | 'owed' | 'owe' | 'onAccent' }) {
  const { p } = useTheme();
  return <RNText {...rest} style={[sizes[v], { color: p[c || (v === 'small' ? 'text2' : 'text')] }, style]} />;
}
export const hair = StyleSheet.hairlineWidth;
