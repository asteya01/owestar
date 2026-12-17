import * as Haptics from 'expo-haptics';
import { useStore } from '../store';
/** Haptics only on real changes of state (a tap that adds, saves or settles), never on every touch. */
const on = () => useStore.getState().settings.haptics;
export const tap = () => { if (on()) Haptics.selectionAsync().catch(() => {}); };
export const success = () => { if (on()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
export const warn = () => { if (on()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); };
export const thud = () => { if (on()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); };
