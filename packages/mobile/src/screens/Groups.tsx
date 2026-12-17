import React, { useState } from 'react';
import { View } from 'react-native';
import { Avatar, Button, Card, Chip, Field, Header, Screen, SectionTitle } from '../components/UI';
import { Text } from '../theme';
import { useStore } from '../store';
import { useToast } from '../components/Toast';
import { success } from '../native/haptics';

export function NewGroup({ navigation }: { navigation: any }) {
  const [name, setName] = useState(''), [who, setWho] = useState(''), [people, setPeople] = useState<string[]>([]), [cur, setCur] = useState('USD');
  const { addGroup, meId, meName } = useStore(), toast = useToast();
  const add = () => { const n = who.trim(); if (n && !people.includes(n)) setPeople([...people, n]); setWho(''); };
  const make = () => {
    const id = addGroup({ name: name.trim() || 'New group', icon: 'users', currency: cur, members: [{ id: meId, name: meName }, ...people.map((n, i) => ({ id: 'm' + Date.now().toString(36) + i, name: n }))] });
    success(); toast('Group created'); navigation.replace('Group', { id });
  };
  return <Screen><Header title="New group" />
    <Card style={{ gap: 14 }}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Lisbon trip" autoFocus />
      <Field label="Add people" value={who} onChangeText={setWho} placeholder="First name" onSubmitEditing={add} returnKeyType="done" autoCapitalize="words" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{people.map(n => <Chip key={n} label={`${n}  ✕`} on onPress={() => setPeople(people.filter(x => x !== n))} />)}</View>
      <Button kind="soft" small title="Add person" onPress={add} disabled={!who.trim()} />
    </Card>
    <SectionTitle>Currency</SectionTitle>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'INR'].map(c => <Chip key={c} label={c} on={c === cur} onPress={() => setCur(c)} />)}</View>
    <View style={{ marginTop: 28 }}><Button title="Create group" onPress={make} disabled={!name.trim()} /></View>
  </Screen>;
}
