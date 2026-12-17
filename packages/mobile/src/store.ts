import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Expense, Group, Tier } from '@owestar/core';

export interface Settings { theme: 'system' | 'light' | 'dark'; currency: string; haptics: boolean; appLock: boolean; coverInSwitcher: boolean; reminders: boolean; onboarded: boolean; }
interface State {
  meId: string; meName: string; groups: Group[]; settings: Settings; tier: Tier; pipChat: { id: string; from: 'me' | 'pip'; text: string; sug?: string[]; cardDone?: boolean; card?: unknown }[];
  setName(n: string): void; set(p: Partial<Settings>): void; setTier(t: Tier): void;
  addGroup(g: Omit<Group, 'id' | 'created' | 'expenses'>): string; removeGroup(id: string): void;
  addExpense(groupId: string, e: Omit<Expense, 'id'>): void; removeExpense(groupId: string, id: string): void;
  addMember(groupId: string, name: string): void;
  pushPip(m: State['pipChat'][number]): void; clearPip(): void; wipe(): void;
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const defaults = { meId: 'me', meName: 'You', groups: [] as Group[], tier: 'free' as Tier, pipChat: [] as State['pipChat'], settings: { theme: 'system', currency: 'USD', haptics: true, appLock: false, coverInSwitcher: false, reminders: true, onboarded: false } as Settings };

export const useStore = create<State>()(persist((set) => ({
  ...defaults,
  setName: n => set(s => ({ meName: n, groups: s.groups.map(g => ({ ...g, members: g.members.map(m => m.id === s.meId ? { ...m, name: n } : m) })) })),
  set: p => set(s => ({ settings: { ...s.settings, ...p } })),
  setTier: tier => set({ tier }),
  addGroup: g => { const id = uid(); set(s => ({ groups: [{ ...g, id, created: Date.now(), expenses: [] }, ...s.groups] })); return id; },
  removeGroup: id => set(s => ({ groups: s.groups.filter(g => g.id !== id) })),
  addExpense: (gid, e) => set(s => ({ groups: s.groups.map(g => g.id === gid ? { ...g, expenses: [{ ...e, id: uid() }, ...g.expenses] } : g) })),
  removeExpense: (gid, id) => set(s => ({ groups: s.groups.map(g => g.id === gid ? { ...g, expenses: g.expenses.filter(x => x.id !== id) } : g) })),
  addMember: (gid, name) => set(s => ({ groups: s.groups.map(g => g.id === gid ? { ...g, members: [...g.members, { id: uid(), name }] } : g) })),
  pushPip: m => set(s => ({ pipChat: [...s.pipChat.slice(-60), m] })),
  clearPip: () => set({ pipChat: [] }),
  wipe: () => set({ ...defaults }),
}), { name: 'owestar.mobile.v1', storage: createJSONStorage(() => AsyncStorage), version: 1 }));

export const useGroup = (id: string) => useStore(s => s.groups.find(g => g.id === id));
