import type { Profile } from './profile';
import { dateKey } from './training';

export type DayWindow = {
  key: string;
  start: Date;
  end: Date;
  isToday: boolean;
};

/**
 * Build the 7 local calendar day windows supported by iOS CoreMotion CMPedometer.
 * Past days span 00:00:00.000 to 23:59:59.999; today spans 00:00:00.000 to `now`.
 */
export function last7DayWindows(now = new Date()): DayWindow[] {
  const windows: DayWindow[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 0, 0, 0, 0);
    const isToday = offset === 0;
    const end = isToday
      ? new Date(now.getTime())
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 23, 59, 59, 999);
    windows.push({
      key: dateKey(start),
      start,
      end,
      isToday,
    });
  }
  return windows;
}

/**
 * Merge hardware pedometer counts into persisted daily step records.
 * Retains the higher count on each date so restored backups from another device are not zeroed out,
 * while live sensor counts always advance today's total cleanly.
 */
export function mergeSensorSteps(
  existing: Record<string, number>,
  incoming: Record<string, number>
): { steps: Record<string, number>; changed: boolean } {
  let changed = false;
  const next: Record<string, number> = { ...existing };

  for (const [day, raw] of Object.entries(incoming)) {
    const count = Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
    const prev = existing[day];
    const merged = prev === undefined ? count : Math.max(prev, count);
    if (merged !== prev && (merged > 0 || prev !== undefined)) {
      next[day] = merged;
      changed = true;
    }
  }

  return { steps: next, changed };
}

/**
 * Estimate walking distance (km) and active energy (kcal) from step count,
 * optionally refined with profile height/weight when available.
 */
export function estimateMovementMetrics(steps: number, profile?: Profile) {
  const safeSteps = Math.max(0, Math.floor(steps));
  const strideMeters = profile?.heightCm ? (profile.heightCm * 0.414) / 100 : 0.74;
  const distanceKm = (safeSteps * strideMeters) / 1000;
  const weightFactor = profile?.weightKg ? profile.weightKg / 70 : 1;
  const activeKcal = Math.round(safeSteps * 0.04 * weightFactor);
  return {
    distanceKm,
    activeKcal,
  };
}

/**
 * Count consecutive local calendar days meeting the daily step goal (ending today or yesterday).
 */
export function stepGoalStreak(stepsByDate: Record<string, number>, now = new Date(), goal = 10000): number {
  const todayKey = dateKey(now);
  const startOffset = (stepsByDate[todayKey] ?? 0) >= goal ? 0 : 1;
  let streak = 0;

  for (let offset = startOffset; offset < 365; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = dateKey(d);
    if ((stepsByDate[key] ?? 0) >= goal) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}
