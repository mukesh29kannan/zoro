import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

export type WidgetSnapshot = {
  workout: string;
  programName: string;
  steps: number;
  stepGoal: number;
  updatedAt: string;
};

/**
 * Persists a lightweight JSON snapshot in the app's files directory so the native Android
 * Home Screen Widget (`FormWidgetProvider.kt`) displays today's workout and live step count.
 */
export async function syncWidgetSnapshot(snapshot: Omit<WidgetSnapshot, 'updatedAt'>): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const dir = FileSystem.documentDirectory;
    if (!dir) return;
    const payload: WidgetSnapshot = {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    await FileSystem.writeAsStringAsync(`${dir}form-widget-state.json`, JSON.stringify(payload), {
      encoding: FileSystem.EncodingType.UTF8,
    });
  } catch {
    // Widget sync is best-effort and never interrupts app state.
  }
}
