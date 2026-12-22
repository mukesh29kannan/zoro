import { validDay } from './health-import.ts';

export type HeightUnit = 'cm' | 'ft';

export type Profile = {
  name: string;
  dob?: string;
  heightCm?: number;
  heightUnit?: HeightUnit;
  weightKg?: number;
};

function localToday(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  if (!Number.isFinite(cm) || cm <= 0) return { feet: 0, inches: 0 };
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  const safeFeet = Number.isFinite(feet) ? feet : 0;
  const safeInches = Number.isFinite(inches) ? inches : 0;
  return Math.round((safeFeet * 12 + safeInches) * 2.54 * 10) / 10;
}

export function formatHeight(heightCm: number, unit: HeightUnit = 'cm'): string {
  if (unit === 'ft') {
    const { feet, inches } = cmToFeetInches(heightCm);
    return `${feet}'${inches}"`;
  }
  return `${heightCm} cm`;
}

export function isProfile(value: unknown, now = new Date()): value is Profile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const p = value as Profile;
  return (
    typeof p.name === 'string' &&
    p.name === p.name.trim() &&
    p.name.length > 0 &&
    p.name.length <= 60 &&
    (p.dob === undefined || (validDay(p.dob) && p.dob >= '1900-01-01' && p.dob <= localToday(now))) &&
    (p.heightCm === undefined || (Number.isFinite(p.heightCm) && p.heightCm >= 30 && p.heightCm <= 275)) &&
    (p.heightUnit === undefined || p.heightUnit === 'cm' || p.heightUnit === 'ft') &&
    (p.weightKg === undefined || (Number.isFinite(p.weightKg) && p.weightKg >= 2 && p.weightKg <= 700))
  );
}

export function ageOnDate(dob: string | undefined, now = new Date()): number | null {
  if (!dob || !validDay(dob) || dob > localToday(now)) return null;
  const [year, month, day] = dob.split('-').map(Number);
  return (
    now.getFullYear() -
    year -
    (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day) ? 1 : 0)
  );
}

export function profileFacts(profile: Profile, now = new Date(), weightUnit: 'kg' | 'lbs' = 'kg'): string {
  const age = ageOnDate(profile.dob, now);
  const weightText =
    profile.weightKg === undefined
      ? null
      : weightUnit === 'lbs'
        ? `${Math.round(profile.weightKg * 2.20462262185 * 10) / 10} lbs`
        : `${profile.weightKg} kg`;
  return [
    age === null ? null : `${age} years`,
    profile.heightCm === undefined ? null : formatHeight(profile.heightCm, profile.heightUnit ?? 'cm'),
    weightText,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function profileInitials(name: string): string {
  return Array.from(
    name
      .trim()
      .split(/\s+/)
      .map(part => Array.from(part)[0])
      .slice(0, 2)
      .join('')
      .toLocaleUpperCase()
  )
    .slice(0, 2)
    .join('');
}
