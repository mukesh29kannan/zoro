export type WeightUnit = 'kg' | 'lbs';

export type ReminderSettings = {
  enabled: boolean;
  hour: number;
  minute: number;
};

export type AppSettings = {
  weightUnit: WeightUnit;
  stepGoal: number;
  defaultRestSeconds: number;
  autoStartRestTimer: boolean;
  restTimerSound?: boolean;
  skipWarmups?: boolean;
  biometricLock?: boolean;
  barbellWeightKg: number;
  reminders?: ReminderSettings;
};

export const defaultSettings: AppSettings = {
  weightUnit: 'kg',
  stepGoal: 10000,
  defaultRestSeconds: 90,
  autoStartRestTimer: true,
  restTimerSound: true,
  skipWarmups: false,
  biometricLock: false,
  barbellWeightKg: 20,
  reminders: {
    enabled: false,
    hour: 18,
    minute: 0,
  },
};

export function resolveSettings(settings?: Partial<AppSettings>): AppSettings {
  return {
    weightUnit: settings?.weightUnit === 'lbs' ? 'lbs' : 'kg',
    stepGoal:
      typeof settings?.stepGoal === 'number' &&
      Number.isInteger(settings.stepGoal) &&
      settings.stepGoal >= 1000 &&
      settings.stepGoal <= 100000
        ? settings.stepGoal
        : defaultSettings.stepGoal,
    defaultRestSeconds:
      typeof settings?.defaultRestSeconds === 'number' &&
      Number.isInteger(settings.defaultRestSeconds) &&
      settings.defaultRestSeconds >= 15 &&
      settings.defaultRestSeconds <= 600
        ? settings.defaultRestSeconds
        : defaultSettings.defaultRestSeconds,
    autoStartRestTimer: settings?.autoStartRestTimer ?? defaultSettings.autoStartRestTimer,
    restTimerSound: settings?.restTimerSound ?? true,
    skipWarmups: settings?.skipWarmups ?? false,
    biometricLock: settings?.biometricLock ?? false,
    barbellWeightKg:
      typeof settings?.barbellWeightKg === 'number' &&
      Number.isFinite(settings.barbellWeightKg) &&
      settings.barbellWeightKg >= 0 &&
      settings.barbellWeightKg <= 50
        ? settings.barbellWeightKg
        : defaultSettings.barbellWeightKg,
    reminders: {
      enabled: settings?.reminders?.enabled ?? false,
      hour:
        typeof settings?.reminders?.hour === 'number' &&
        Number.isInteger(settings.reminders.hour) &&
        settings.reminders.hour >= 0 &&
        settings.reminders.hour <= 23
          ? settings.reminders.hour
          : 18,
      minute:
        typeof settings?.reminders?.minute === 'number' &&
        Number.isInteger(settings.reminders.minute) &&
        settings.reminders.minute >= 0 &&
        settings.reminders.minute <= 59
          ? settings.reminders.minute
          : 0,
    },
  };
}

export function isAppSettings(value: unknown): value is AppSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const s = value as AppSettings;
  const rem = s.reminders;
  const remValid =
    rem === undefined ||
    (!!rem &&
      typeof rem === 'object' &&
      typeof rem.enabled === 'boolean' &&
      Number.isInteger(rem.hour) &&
      rem.hour >= 0 &&
      rem.hour <= 23 &&
      Number.isInteger(rem.minute) &&
      rem.minute >= 0 &&
      rem.minute <= 59);
  return (
    (s.weightUnit === 'kg' || s.weightUnit === 'lbs') &&
    Number.isInteger(s.stepGoal) &&
    s.stepGoal >= 1000 &&
    s.stepGoal <= 100000 &&
    Number.isInteger(s.defaultRestSeconds) &&
    s.defaultRestSeconds >= 15 &&
    s.defaultRestSeconds <= 600 &&
    typeof s.autoStartRestTimer === 'boolean' &&
    (s.restTimerSound === undefined || typeof s.restTimerSound === 'boolean') &&
    (s.skipWarmups === undefined || typeof s.skipWarmups === 'boolean') &&
    (s.biometricLock === undefined || typeof s.biometricLock === 'boolean') &&
    Number.isFinite(s.barbellWeightKg) &&
    s.barbellWeightKg >= 0 &&
    s.barbellWeightKg <= 50 &&
    remValid
  );
}

const KG_TO_LBS = 2.20462262185;

export function kgToDisplay(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg)) return 0;
  if (unit === 'kg') return Math.round(kg * 10) / 10;
  return Math.round(kg * KG_TO_LBS * 10) / 10;
}

export function displayToKg(val: number, unit: WeightUnit): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  if (unit === 'kg') return Math.round(val * 100) / 100;
  return Math.round((val / KG_TO_LBS) * 100) / 100;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  const n = kgToDisplay(kg, unit);
  return `${Number.isInteger(n) ? n : n.toFixed(1)} ${unit}`;
}

export function formatVolume(volumeKg: number, unit: WeightUnit): string {
  const n = Math.round(unit === 'kg' ? volumeKg : volumeKg * KG_TO_LBS);
  return `${n.toLocaleString()} ${unit}`;
}

export function formatVolumeNumber(volumeKg: number, unit: WeightUnit): string {
  const n = Math.round(unit === 'kg' ? volumeKg : volumeKg * KG_TO_LBS);
  return n.toLocaleString();
}

export type PlateBreakdown = {
  barWeight: number;
  perSide: number[];
  remainder: number;
  unit: WeightUnit;
  invalid?: boolean;
  belowBar?: boolean;
};

export function calculatePlates(targetKg: number, unit: WeightUnit, barKg = 20): PlateBreakdown {
  const bar = kgToDisplay(Number.isFinite(barKg) && barKg >= 0 && barKg <= 50 ? barKg : 20, unit);
  if (!Number.isFinite(targetKg) || targetKg < 0 || targetKg > 2000 || !Number.isFinite(barKg) || barKg < 0 || barKg > 50) return { barWeight: bar, perSide: [], remainder: 0, unit, invalid: true };
  const target = kgToDisplay(targetKg, unit);
  const available = unit === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];

  if (target <= bar) {
    return { barWeight: bar, perSide: [], remainder: 0, unit, belowBar: target < bar };
  }

  let sideRemaining = (target - bar) / 2;
  const perSide: number[] = [];

  for (const plate of available) {
    while (sideRemaining + 0.001 >= plate) {
      perSide.push(plate);
      sideRemaining = Math.round((sideRemaining - plate) * 100) / 100;
    }
  }

  return {
    barWeight: bar,
    perSide,
    remainder: Math.max(0, Math.round(sideRemaining * 2 * 10) / 10),
    unit,
  };
}
