import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius } from '@owestar/core';
import { Text, useTheme } from '../theme';
import { Press } from './UI';

interface T { msg: string; undo?: () => void; }
const Ctx = createContext<(msg: string, undo?: () => void) => void>(() => {});
export const useToast = () => useContext(Ctx);
/** A short message at the bottom. Pass an undo function and it shows an Undo button. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [t, setT] = useState<T | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined), { p } = useTheme(), ins = useSafeAreaInsets();
  const show = useCallback((msg: string, undo?: () => void) => { setT({ msg, undo }); clearTimeout(timer.current); timer.current = setTimeout(() => setT(null), undo ? 5000 : 2600); }, []);
  return <Ctx.Provider value={show}>{children}
    {t ? <Animated.View entering={FadeInDown.springify().damping(15)} exiting={FadeOutDown} style={{ position: 'absolute', left: 16, right: 16, bottom: ins.bottom + 90, alignItems: 'center' }} pointerEvents="box-none">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: p.text, borderRadius: radius.l, paddingVertical: 12, paddingHorizontal: 18, maxWidth: 420 }}>
        <Text v="label" style={{ color: p.bg, fontSize: 14, flexShrink: 1 }}>{t.msg}</Text>
        {t.undo ? <Press onPress={() => { t.undo?.(); setT(null); }}><Text v="label" style={{ color: p.accent, fontSize: 14 }}>Undo</Text></Press> : null}
      </View></Animated.View> : null}
  </Ctx.Provider>;
}
