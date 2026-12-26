import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Platform, Share, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_HTML, APP_ORIGIN } from './web/appHtml';
import { billing } from './billing';
import { Lock } from './screens/Lock';
import { ThemeProvider } from './theme';
import { askPermission, permissionState } from './native/permissions';
import { setupChannel } from './native/notifications';
import * as H from './native/haptics';

SplashScreen.preventAutoHideAsync().catch(() => {});
const LS_KEY = 'owestar.shell.ls', LOCK_KEY = 'owestar.shell.lock';
const haptic = (k: string) => { if (k === 'success') H.success(); else if (k === 'warn' || k === 'error') H.warn(); else if (k === 'heavy' || k === 'medium') H.thud(); else H.tap(); };

/**
 * The phone app. It runs the real Owestar app (desk/app, packed by desk/web/build_native.py) inside a native shell,
 * so the look and every feature match the web and desktop apps exactly. The shell adds what only a phone can do:
 * haptics, Face ID / fingerprint lock, real notifications, the App Store / Google Play purchase sheet, the share sheet,
 * saving files, and the Android back button.
 */
function Inner() {
  const ins = useSafeAreaInsets(), web = useRef<any>(null);
  const [boot, setBoot] = useState<{ ls: Record<string, string>; notif: string; lock: boolean } | null>(null);
  const [locked, setLocked] = useState(false), [bg, setBg] = useState('#FAFAF8'), [dark, setDark] = useState(false);
  const lockOn = useRef(false);

  useEffect(() => { (async () => {
    const [raw, lock, notif] = await Promise.all([AsyncStorage.getItem(LS_KEY), AsyncStorage.getItem(LOCK_KEY), permissionState('notifications')]);
    let ls: Record<string, string> = {}; try { ls = raw ? JSON.parse(raw) : {}; } catch { /* start fresh */ }
    lockOn.current = lock === '1';
    setBoot({ ls, notif: notif === 'granted' ? 'granted' : notif === 'denied' ? 'denied' : 'default', lock: lockOn.current });
    setLocked(lockOn.current);
    setupChannel(); billing.init().catch(() => {});     // anonymous until the app tells us the person's Pro ID ('ident'), so customers never share one store identity
    setTimeout(() => SplashScreen.hideAsync().catch(() => {}), 2500);       // never stay on the splash
  })(); }, []);

  const run = useCallback((js: string) => web.current?.injectJavaScript(js + ';true;'), []);
  const reply = useCallback((id: number, v: unknown) => run(`window.__rpcReply(${id}, ${JSON.stringify(v)})`), [run]);

  useEffect(() => {
    const a = Notifications.addNotificationResponseReceivedListener(r => { const id = (r.notification.request.content.data as any)?.id; if (id) run(`window.__nativeNoteTap&&window.__nativeNoteTap(${JSON.stringify(id)})`); });
    const s = AppState.addEventListener('change', st => { if (st === 'background' && lockOn.current) setLocked(true); });
    const b = Platform.OS === 'android' ? BackHandler.addEventListener('hardwareBackPress', () => { run('window.__nativeBack&&window.__nativeBack()'); return true; }) : null;
    return () => { a.remove(); s.remove(); b?.remove(); };
  }, [run]);

  const onMessage = useCallback(async (e: WebViewMessageEvent) => {
    let m: any; try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    switch (m.t) {
      case 'ready': SplashScreen.hideAsync().catch(() => {}); break;
      case 'haptic': haptic(m.k); break;
      case 'bg': setBg(m.color); setDark(!!m.dark); break;
      case 'exit': BackHandler.exitApp(); break;
      case 'lock': lockOn.current = !!m.on; AsyncStorage.setItem(LOCK_KEY, m.on ? '1' : '0'); break;
      case 'ls': {                                                    // mirror the app's saved data so the phone always keeps a copy
        const raw = await AsyncStorage.getItem(LS_KEY); let cur: Record<string, string> = {}; try { cur = raw ? JSON.parse(raw) : {}; } catch { /* */ }
        for (const [k, v] of Object.entries(m.d as Record<string, string | null>)) { if (v === null) delete cur[k]; else cur[k] = v; }
        AsyncStorage.setItem(LS_KEY, JSON.stringify(cur)); break; }
      case 'perm': { const s = await askPermission('notifications'); reply(m.id, s === 'granted' ? 'granted' : 'denied'); break; }
      case 'notify': Notifications.scheduleNotificationAsync({ content: { title: m.title, body: m.body, data: { id: m.id } }, trigger: null }).catch(() => {}); break;
      case 'open': Linking.openURL(m.url).catch(() => {}); break;
      case 'share': Share.share({ title: m.title, message: m.message }).catch(() => {}); break;
      case 'save': {
        try { const uri = (FileSystem.cacheDirectory || '') + String(m.name).replace(/[^\w.\- ]/g, '_'); await FileSystem.writeAsStringAsync(uri, m.b64, { encoding: FileSystem.EncodingType.Base64 }); if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: m.mime || undefined }); } catch { /* the app shows its own message if needed */ }
        break; }
      case 'ident': await billing.identify(m.pid); reply(m.id, { ok: true }); break;
      case 'tier': await billing.identify(m.pid); reply(m.id, await billing.current()); break;
      case 'buy': await billing.identify(m.pid); reply(m.id, await billing.purchase(m.plan)); break;
      case 'restore': await billing.identify(m.pid); reply(m.id, await billing.restore()); break;
      case 'manage': Linking.openURL(billing.manageUrl()).catch(() => {}); break;
    }
  }, [reply]);

  if (!boot) return <View style={{ flex: 1, backgroundColor: '#FAFAF8' }} />;
  if (locked) return <ThemeProvider><Lock onOpen={() => setLocked(false)} /></ThemeProvider>;
  const pre = `window.__PLAT=${JSON.stringify(Platform.OS)};window.__INSETS=${JSON.stringify({ top: Math.round(ins.top), bottom: Math.round(ins.bottom), left: Math.round(ins.left), right: Math.round(ins.right) })};window.__NATIVE_PERMS=${JSON.stringify({ notifications: boot.notif })};window.__NATIVE_LS=${JSON.stringify(boot.ls)};true;`;
  return <View style={{ flex: 1, backgroundColor: bg }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <WebView ref={web} style={{ flex: 1, backgroundColor: bg }} source={{ html: APP_HTML, baseUrl: APP_ORIGIN }} originWhitelist={['*']}
      injectedJavaScriptBeforeContentLoaded={pre} onMessage={onMessage} javaScriptEnabled domStorageEnabled
      contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} bounces={false} overScrollMode="never" scrollEnabled={false}
      allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} mediaCapturePermissionGrantType="grant" allowsBackForwardNavigationGestures={false}
      setSupportMultipleWindows={false} textZoom={100} hideKeyboardAccessoryView keyboardDisplayRequiresUserAction={false} allowFileAccess
      cacheEnabled sharedCookiesEnabled thirdPartyCookiesEnabled
      onShouldStartLoadWithRequest={r => r.url === 'about:blank' || r.url.startsWith(APP_ORIGIN) || r.url.startsWith('data:') || r.url.startsWith('blob:') || (Linking.openURL(r.url).catch(() => {}), false)}
      onContentProcessDidTerminate={() => web.current?.reload()} onRenderProcessGone={() => web.current?.reload()} />
  </View>;
}
export function Shell() { return <SafeAreaProvider><Inner /></SafeAreaProvider>; }
