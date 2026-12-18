import React, { useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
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

/** If anything crashes, show the message on screen (and in the terminal) instead of a blank page, so errors are easy to copy and report. */
class Boundary extends React.Component<{ children: React.ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error, info: { componentStack?: string | null }) { console.error('Owestar crashed:', err.message, info.componentStack); }
  render() {
    if (!this.state.err) return this.props.children;
    return <View style={{ flex: 1, padding: 24, paddingTop: 80, backgroundColor: '#FAFAF8' }}>
      <Text style={{ fontSize: 22, fontWeight: '700', marginBottom: 8 }}>Something broke</Text>
      <Text selectable style={{ color: '#B4471B', marginBottom: 16 }}>{this.state.err.message}</Text>
      <Text onPress={() => this.setState({ err: null })} style={{ color: '#5E43C8', fontSize: 16 }}>Try again</Text></View>;
  }
}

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
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><ThemeProvider><ToastProvider><Boundary><Gate /></Boundary></ToastProvider></ThemeProvider></SafeAreaProvider></GestureHandlerRootView>;
}
