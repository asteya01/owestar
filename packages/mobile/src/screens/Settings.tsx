import React from 'react';
import { Alert, Linking, Share, Switch, View } from 'react-native';
import { APP_INFO, BRAND, PERMISSIONS, atLeast } from '@owestar/core';
import { Button, Card, Header, Press, Screen, SectionTitle, Segmented } from '../components/UI';
import { Icon, type IconName } from '../components/Icon';
import { Text, useTheme } from '../theme';
import { useStore } from '../store';
import { billing } from '../billing';
import { cancelAllReminders } from '../native/notifications';
import { canUseBiometrics } from '../native/biometrics';
import { useToast } from '../components/Toast';

function Row({ icon, label, sub, right, onPress }: { icon: IconName; label: string; sub?: string; right?: React.ReactNode; onPress?: () => void }) {
  const { p } = useTheme();
  const inner = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }}><Icon name={icon} color={p.accent} /><View style={{ flex: 1 }}><Text v="label">{label}</Text>{sub ? <Text v="small">{sub}</Text> : null}</View>{right ?? (onPress ? <Icon name="chevron" size={16} color={p.text3} /> : null)}</View>;
  return onPress ? <Press onPress={onPress}>{inner}</Press> : inner;
}
export function Settings({ navigation }: { navigation: any }) {
  const s = useStore(), { p } = useTheme(), toast = useToast();
  const toggleLock = async (v: boolean) => { if (v && !(await canUseBiometrics())) { toast('Set up Face ID, fingerprint or a passcode on your phone first.'); return; } s.set({ appLock: v }); };
  const wipe = () => Alert.alert('Delete my data?', 'This erases every group and expense on this phone. It can’t be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete everything', style: 'destructive', onPress: () => { cancelAllReminders(); s.wipe(); } }]);
  return <Screen><Header title="Settings" />
    <Card><Row icon="star" label={atLeast(s.tier, 'pro') ? `Owestar ${s.tier === 'max' ? 'Max' : 'Pro'}` : 'Owestar Premium'} sub={atLeast(s.tier, 'pro') ? 'Thanks for supporting Owestar.' : '7 days free. Reports, reminders and more.'} onPress={() => navigation.navigate('Paywall', {})} />
      {atLeast(s.tier, 'pro') ? <Row icon="link" label="Manage subscription" onPress={() => Linking.openURL(billing.manageUrl())} /> : null}</Card>
    <SectionTitle>Look</SectionTitle>
    <Card><Segmented value={s.settings.theme} onChange={v => s.set({ theme: v })} options={[{ id: 'system', label: 'Match phone' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} /></Card>
    <SectionTitle>Privacy and security</SectionTitle>
    <Card>
      <Row icon="lock" label="Lock with Face ID or fingerprint" right={<Switch value={s.settings.appLock} onValueChange={toggleLock} trackColor={{ true: p.accent }} thumbColor="#FFFFFF" />} />
      <Row icon="image" label="Hide balances in the app switcher" right={<Switch value={s.settings.coverInSwitcher} onValueChange={v => s.set({ coverInSwitcher: v })} trackColor={{ true: p.accent }} thumbColor="#FFFFFF" />} />
      <Row icon="globe" label="Permissions" sub="What Owestar can use, and why" onPress={() => navigation.navigate('Permissions')} /></Card>
    <SectionTitle>Feel</SectionTitle>
    <Card><Row icon="bell" label="Reminders" right={<Switch value={s.settings.reminders} onValueChange={v => { s.set({ reminders: v }); if (!v) cancelAllReminders(); }} trackColor={{ true: p.accent }} thumbColor="#FFFFFF" />} />
      <Row icon="star" label="Haptic feedback" right={<Switch value={s.settings.haptics} onValueChange={v => s.set({ haptics: v })} trackColor={{ true: p.accent }} thumbColor="#FFFFFF" />} /></Card>
    <SectionTitle>About</SectionTitle>
    <Card>
      <Row icon="send" label="Share Owestar" onPress={() => Share.share({ message: `${BRAND.name}. ${BRAND.tagline} ${BRAND.site}` })} />
      <Row icon="chat" label="Help and contact" sub={APP_INFO.supportEmail} onPress={() => Linking.openURL(`mailto:${APP_INFO.supportEmail}`)} />
      <Row icon="lock" label="Privacy policy" onPress={() => Linking.openURL(APP_INFO.privacyUrl)} />
      <Row icon="person" label="Restore purchases" onPress={async () => { const r = await billing.restore(); if (r.ok) { s.setTier(r.tier); toast('Purchases restored'); } else toast(r.error || 'Nothing to restore.'); }} /></Card>
    <Button kind="ghost" title="Delete my data" onPress={wipe} style={{ marginTop: 24 }} />
    <Text v="small" style={{ textAlign: 'center', marginTop: 16 }}>{BRAND.name} 1.6.0 · {BRAND.tagline}</Text>
  </Screen>;
}
