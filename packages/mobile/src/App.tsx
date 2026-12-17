import React, { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold, useFonts } from '@expo-google-fonts/dm-sans';
import { ThemeProvider, useTheme } from './theme';
import { ToastProvider } from './components/Toast';
import { Root } from './navigation';
import { Onboarding } from './screens/Onboarding';
import { Lock } from './screens/Lock';
import { Mark } from './components/Brand';
import { useStore } from './store';
import { billing } from './billing';
import { setupChannel } from './native/notifications';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { p, isDark } = useTheme(), { settings, meId, setTier } = useStore();
  const [locked, setLocked] = useState(settings.appLock), [away, setAway] = useState(false), [ready, setReady] = useState(useStore.persist.hasHydrated());
  useEffect(() => useStore.persist.onFinishHydration(() => setReady(true)), []);
  useEffect(() => { setupChannel(); billing.init(meId).then(() => billing.tier()).then(t => { if (t !== 'free') setTier(t); }).catch(() => {}); }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { setAway(s !== 'active'); if (s === 'background' && useStore.getState().settings.appLock) setLocked(true); });
    return () => sub.remove();
  }, []);
  if (!ready) return <View style={{ flex: 1, backgroundColor: p.bg }} />;
  if (!settings.onboarded) return <Onboarding />;
  if (locked && settings.appLock) return <Lock onOpen={() => setLocked(false)} />;
  return <><StatusBar style={isDark ? 'light' : 'dark'} /><Root />
    {away && settings.coverInSwitcher ? <View style={{ position: 'absolute', inset: 0, backgroundColor: p.bg, alignItems: 'center', justifyContent: 'center' }}><Mark size={96} /></View> : null}</>;
}
export default function App() {
  const [loaded] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_700Bold });
  useEffect(() => { if (loaded) SplashScreen.hideAsync().catch(() => {}); }, [loaded]);
  if (!loaded) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><ThemeProvider><ToastProvider><Gate /></ToastProvider></ThemeProvider></SafeAreaProvider></GestureHandlerRootView>;
}
