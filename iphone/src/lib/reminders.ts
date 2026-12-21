import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Program } from './programs';
import type { ReminderSettings } from './units';

const CHANNEL_ID = 'form-training-reminders';

// Configure foreground presentation for local notifications.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Training reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200, 150, 200],
    lightColor: '#c7fa65',
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

export async function cancelTrainingReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Best-effort cancel.
  }
}

/**
 * Schedules weekly repeating local reminders for every active training day in the user's split.
 * Program days use Mon=0..Sun=6; Expo WEEKLY trigger uses Sun=1, Mon=2..Sat=7.
 */
export async function syncTrainingReminders(
  program: Program,
  reminders: ReminderSettings,
  userName?: string
): Promise<{ scheduled: number; granted: boolean }> {
  if (Platform.OS === 'web') return { scheduled: 0, granted: false };

  await cancelTrainingReminders();
  if (!reminders.enabled) {
    return { scheduled: 0, granted: true };
  }

  const granted = await requestNotificationPermission();
  if (!granted) {
    return { scheduled: 0, granted: false };
  }

  await ensureChannel();

  let scheduled = 0;
  for (let i = 0; i < program.days.length; i++) {
    const day = program.days[i];
    if (!day) continue;
    const weekday = ((i + 1) % 7) + 1; // Mon(0)->2 ... Sat(5)->7, Sun(6)->1
    const greeting = userName ? `${userName}, time` : 'Time';
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `FORM · ${day.name}`,
        body: `${greeting} to train. ${day.exercises.length} exercises ready when you are.`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday,
        hour: reminders.hour,
        minute: reminders.minute,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    });
    scheduled++;
  }

  return { scheduled, granted: true };
}
