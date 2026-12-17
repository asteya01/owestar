import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

export async function setupChannel() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
}
/** A friendly nudge a few days from now. Only schedules if the person already allowed notifications. */
export async function remindToSettle(who: string, days = 3): Promise<string | null> {
  const st = await Notifications.getPermissionsAsync();
  if (!st.granted) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Time to settle up?', body: `${who} is waiting on a payment. Open Owestar to pay in one tap.` },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: days * 86400 },
  });
}
export const cancelAllReminders = () => Notifications.cancelAllScheduledNotificationsAsync();
