import React, { useMemo, useState } from 'react';
import { Image, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { CATEGORIES, formatMoney, parseAmount, shares, splitProblem, type SplitMode } from '@owestar/core';
import { Avatar, Button, Card, Chip, Field, Header, Press, Screen, SectionTitle, Segmented } from '../components/UI';
import { Text, useTheme } from '../theme';
import { useStore } from '../store';
import { useToast } from '../components/Toast';
import { success, warn } from '../native/haptics';
import { askPermission } from '../native/permissions';

export function AddExpense({ route, navigation }: { route: any; navigation: any }) {
  const { groups, meId, addExpense } = useStore(), toast = useToast(), { p } = useTheme();
  // The Add tab stays mounted, so everything is derived from the current groups, never frozen at first render.
  const [picked, setPicked] = useState<string | null>(null);
  const gid = picked && groups.some(x => x.id === picked) ? picked : route.params?.groupId && groups.some(x => x.id === route.params.groupId) ? route.params.groupId : groups[0]?.id || '';
  const g = groups.find(x => x.id === gid);
  const [desc, setDesc] = useState(''), [raw, setRaw] = useState(''), [paidSel, setPaidBy] = useState<string | null>(null), [cat, setCat] = useState('food');
  const [mode, setMode] = useState<SplitMode>('equal'), [whoSel, setWho] = useState<string[] | null>(null), [vals, setVals] = useState<Record<string, string>>({});
  const paidBy = paidSel && g?.members.some(m => m.id === paidSel) ? paidSel : meId;
  const who = whoSel ? whoSel.filter(id => g?.members.some(m => m.id === id)) : g?.members.map(m => m.id) || [];
  const [photo, setPhoto] = useState<string | null>(null);
  const amount = parseAmount(raw);
  const split = useMemo(() => ({ mode, with: who, values: Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, mode === 'exact' ? Math.round((Number(v) || 0) * 100) : Number(v) || 0])) }), [mode, who, vals]);
  const problem = amount ? splitProblem({ amount, split }) : null;
  const pick = (id: string) => { setPicked(id); setWho(null); setPaidBy(null); setVals({}); };
  const scan = async () => {
    const st = await askPermission('camera');
    if (st !== 'granted') { toast('Camera is off. You can turn it on in Settings > Permissions.'); return; }
    const r = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (!r.canceled) { setPhoto(r.assets[0].uri); if (!desc) setDesc('Receipt'); }
  };
  const choose = async () => {
    const st = await askPermission('photos'); if (st !== 'granted') { toast('Photos are off. You can turn them on in Settings > Permissions.'); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.6 }); if (!r.canceled) setPhoto(r.assets[0].uri);
  };
  const save = () => {
    if (!g || !amount || !desc.trim() || problem) { warn(); return; }
    addExpense(g.id, { desc: desc.trim(), amount, paidBy, date: Date.now(), category: cat, split, note: photo ? 'receipt' : undefined });
    success(); toast(`Added ${desc.trim()}`);
    setDesc(''); setRaw(''); setVals({}); setPhoto(null); setWho(null); setPaidBy(null);
    if (route.params?.groupId) navigation.navigate('Group', { id: g.id }); else navigation.navigate('Home');
  };
  if (!g) return <Screen><Header title="Add expense" /><Text>Make a group first, then add expenses to it.</Text><Button title="New group" onPress={() => navigation.replace('NewGroup')} style={{ marginTop: 16 }} /></Screen>;
  const preview = amount && !problem ? shares({ amount, split }) : null;
  return <Screen>
    <Header title="Add expense" />
    <Card style={{ gap: 14 }}>
      <Field label="Amount (you can type sums like 12+8.50)" value={raw} onChangeText={setRaw} keyboardType="numbers-and-punctuation" placeholder="0.00" style={{ fontSize: 28, height: 64 }} />
      {amount ? <Text v="small">= {formatMoney(amount, g.currency)}</Text> : null}
      <Field label="What was it?" value={desc} onChangeText={setDesc} placeholder="Dinner" autoCapitalize="sentences" />
      <View style={{ flexDirection: 'row', gap: 10 }}><Button small kind="soft" title="Scan receipt" onPress={scan} /><Button small kind="soft" title="From photos" onPress={choose} /></View>
      {photo ? <Image source={{ uri: photo }} style={{ height: 120, borderRadius: 12 }} /> : null}
    </Card>
    {groups.length > 1 ? <><SectionTitle>Group</SectionTitle><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{groups.map(x => <Chip key={x.id} label={x.name} on={x.id === gid} onPress={() => pick(x.id)} />)}</View></> : null}
    <SectionTitle>Who paid</SectionTitle>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{g.members.map(m => <Chip key={m.id} label={m.id === meId ? 'You' : m.name} on={paidBy === m.id} onPress={() => setPaidBy(m.id)} />)}</View>
    <SectionTitle>Split</SectionTitle>
    <Segmented value={mode} onChange={setMode} options={[{ id: 'equal', label: 'Equally' }, { id: 'exact', label: 'Amounts' }, { id: 'percent', label: 'Percent' }, { id: 'shares', label: 'Shares' }]} />
    <View style={{ marginTop: 12, gap: 8 }}>{g.members.map(m => { const on = who.includes(m.id); return <Card key={m.id} style={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: on ? 1 : 0.5 }}>
      <Press onPress={() => setWho(on ? who.filter(x => x !== m.id) : [...who, m.id])}><Avatar name={m.name} size={34} /></Press>
      <Text style={{ flex: 1 }}>{m.id === meId ? 'You' : m.name}</Text>
      {mode !== 'equal' && on ? <Field value={vals[m.id] || ''} onChangeText={t => setVals({ ...vals, [m.id]: t })} keyboardType="decimal-pad" placeholder={mode === 'percent' ? '%' : mode === 'shares' ? '1' : '0'} style={{ width: 80, height: 38, textAlign: 'right' }} /> : null}
      {preview && on ? <Text v="small">{formatMoney(preview[m.id] || 0, g.currency)}</Text> : null}</Card>; })}</View>
    {problem ? <Text v="small" c="owe" style={{ marginTop: 8 }}>{problem}</Text> : null}
    <SectionTitle>Category</SectionTitle>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CATEGORIES.map(c => <Chip key={c.id} label={c.name} on={cat === c.id} onPress={() => setCat(c.id)} />)}</View>
    <View style={{ marginTop: 28 }}><Button title="Save expense" onPress={save} disabled={!amount || !desc.trim() || !!problem} /></View>
  </Screen>;
}
