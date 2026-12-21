import { validDay } from './health-import.ts';

export type Profile = { name: string; dob?: string; heightCm?: number; weightKg?: number };

function localToday(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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

export function profileFacts(profile: Profile, now = new Date()): string {
  const age = ageOnDate(profile.dob, now);
  return [
    age === null ? null : `${age} years`,
    profile.heightCm === undefined ? null : `${profile.heightCm} cm`,
    profile.weightKg === undefined ? null : `${profile.weightKg} kg`,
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
