import React, { useCallback, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { DATA_SAFETY, PERMISSIONS, type PermissionKey } from '@owestar/core';
import { Button, Card, Header, Rise, Screen, SectionTitle } from '../components/UI';
import { Icon } from '../components/Icon';
import { Text, useTheme } from '../theme';
import { askPermission, permissionState, type PermState } from '../native/permissions';

/**
 * Every permission, in plain words. The wording comes from config/permissions.config.json,
 * the same file that fills in the iPhone and Android store forms, so the app and the stores always agree.
 */
export function Permissions() {
  const { p } = useTheme(); const [st, setSt] = useState<Partial<Record<PermissionKey, PermState>>>({});
  const refresh = useCallback(async () => { const n: typeof st = {}; for (const k of Object.keys(PERMISSIONS) as PermissionKey[]) n[k] = await permissionState(k); setSt(n); }, []);
  useFocusEffect(useCallback(() => { refresh(); const sub = AppState.addEventListener('change', s => s === 'active' && refresh()); return () => sub.remove(); }, [refresh]));
  const label = (k: PermissionKey) => k === 'internet' ? 'Always on' : st[k] === 'granted' ? 'Allowed' : st[k] === 'denied' ? 'Blocked' : st[k] === 'unavailable' ? 'Not available' : 'Asks when needed';
  return <Screen><Header title="Permissions" sub="Owestar only asks when you use a feature that needs it." />
    {(Object.keys(PERMISSIONS) as PermissionKey[]).map((k, i) => { const x = PERMISSIONS[k], s = st[k]; return <Rise key={k} i={i}><Card style={{ marginBottom: 10, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name={k === 'camera' ? 'camera' : k === 'photos' ? 'image' : k === 'notifications' ? 'bell' : k === 'contacts' ? 'person' : k === 'faceid' ? 'lock' : 'globe'} color={p.accent} />
        <Text v="h2" style={{ flex: 1 }}>{x.title}</Text>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: s === 'granted' || k === 'internet' ? p.soft : p.line }}><Text v="small" c={s === 'granted' || k === 'internet' ? 'owed' : 'text2'}>{label(k)}</Text></View></View>
      <Text v="small">{x.why}</Text>
      {s === 'denied' ? <><Text v="small" c="text3">{x.ifDenied}</Text><Button small kind="soft" title="Open phone settings" onPress={() => Linking.openSettings()} /></> : null}
      {s === 'undetermined' && k !== 'internet' ? <Button small kind="soft" title="Allow" onPress={async () => { await askPermission(k); refresh(); }} /> : null}
    </Card></Rise>; })}
    <SectionTitle>Your data</SectionTitle>
    <Card style={{ gap: 8 }}>{[ DATA_SAFETY.sold ? 'Your data may be sold.' : 'We never sell your data.', DATA_SAFETY.shared ? 'Data is shared with partners.' : 'We never share it with advertisers or data brokers.', DATA_SAFETY.encryptedInTransit ? 'Everything sent over the internet is encrypted.' : '', `We collect only: ${DATA_SAFETY.collected.join(', ')}.`, DATA_SAFETY.deletion ].filter(Boolean).map((d: string) => <View key={d} style={{ flexDirection: 'row', gap: 10 }}><Icon name="check" size={18} color={p.owed} /><Text v="small" style={{ flex: 1 }}>{d}</Text></View>)}</Card>
  </Screen>;
}
