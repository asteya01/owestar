import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '../components/UI';
import { Mark } from '../components/Brand';
import { Text, useTheme } from '../theme';
import { unlock } from '../native/biometrics';

export function Lock({ onOpen }: { onOpen: () => void }) {
  const { p } = useTheme(); const [failed, setFailed] = useState(false);
  const go = async () => { if (await unlock()) onOpen(); else setFailed(true); };
  useEffect(() => { go(); }, []);
  return <View style={{ flex: 1, backgroundColor: p.bg, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
    <Mark size={84} /><Text v="h2">Owestar is locked</Text>
    {failed ? <Button title="Unlock" onPress={go} /> : null}</View>;
}
