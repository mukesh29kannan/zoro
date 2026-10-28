export type HealthDay = { steps?: number; distanceKm?: number; activeEnergyKcal?: number };
export type HealthWorkout = { id: string; type: string; date: string; start: string; minutes: number };
export type HealthSnapshot = { importedAt: string; source: string; days: Record<string, HealthDay>; workouts: HealthWorkout[] };
export type HealthPreview = { sources: Record<string, { days: Record<string, HealthDay>; workouts: HealthWorkout[] }>; skipped: number };

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
export function validDay(day: string) { return dayPattern.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day; }
function decode(value: string) { return value.replace(/&(?:amp|lt|gt|quot|apos);/g, entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }[entity]!)); }
function attrs(tag: string) { return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1], decode(m[2] ?? m[3])])); }
const metrics: Record<string, keyof HealthDay> = { HKQuantityTypeIdentifierStepCount: 'steps', HKQuantityTypeIdentifierDistanceWalkingRunning: 'distanceKm', HKQuantityTypeIdentifierActiveEnergyBurned: 'activeEnergyKcal' };
const finite = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0;

export function parseHealthExport(text: string, earliest: string, latest: string): HealthPreview {
  if (text.length > 40 * 1024 * 1024) throw new Error('This XML file is over 40 MB. Use a smaller Shortcuts JSON export instead.');
  if (!/<HealthData(?:\s|>)/.test(text) || !/<\/HealthData>\s*$/.test(text) || /<!ENTITY/i.test(text)) throw new Error('Choose Apple Health’s export.xml file, or a supported daily-summary JSON file.');
  const result: HealthPreview = { sources: Object.create(null), skipped: 0 };
  const seen = new Set<string>();
  for (const match of text.matchAll(/<(Record|Workout)\b(?:"[^"]*"|'[^']*'|[^'">])*>/g)) {
    const a = attrs(match[0]); const metric = Object.hasOwn(metrics, a.type) ? metrics[a.type] : undefined;
    if (match[1] === 'Record' && !metric) continue;
    const date = a.startDate?.slice(0, 10);
    if (!date || !validDay(date) || date < earliest || date > latest) continue;
    const source = a.sourceName?.trim().slice(0, 150) || 'Unknown source';
    const id = JSON.stringify([match[1], source, a.type ?? a.workoutActivityType, a.startDate, a.endDate, a.value, a.duration]);
    if (seen.has(id)) continue;
    seen.add(id);
    if (seen.size > 300000) throw new Error('This export contains too many activity records. Import a smaller daily-summary JSON file.');
    if (match[1] === 'Workout') {
      const duration = Number(a.duration); const factor = a.durationUnit === 's' ? 1 / 60 : a.durationUnit === 'hr' ? 60 : a.durationUnit === 'min' ? 1 : NaN;
      if (!finite(duration) || !Number.isFinite(factor) || duration * factor > 1440) { result.skipped++; continue; }
      const group = result.sources[source] ??= { days: Object.create(null), workouts: [] };
      group.workouts.push({ id, type: (a.workoutActivityType ?? 'Workout').replace('HKWorkoutActivityType', '').replace(/([a-z])([A-Z])/g, '$1 $2'), date, start: a.startDate, minutes: Math.round(duration * factor * 10) / 10 });
      continue;
    }
    if (!metric) continue;
    const value = Number(a.value);
    let converted = value;
    if (metric === 'steps' && (a.unit !== 'count' || !Number.isInteger(value))) converted = NaN;
    if (metric === 'distanceKm') converted = a.unit === 'km' ? value : a.unit === 'mi' ? value * 1.609344 : a.unit === 'm' ? value / 1000 : NaN;
    if (metric === 'activeEnergyKcal') converted = a.unit === 'kcal' ? value : a.unit === 'kJ' ? value / 4.184 : NaN;
    if (!finite(converted) || converted > 1000000000 || a.value?.trim() === '') { result.skipped++; continue; }
    const group = result.sources[source] ??= { days: Object.create(null), workouts: [] };
    const day = group.days[date] ??= {};
    const total = (day[metric] ?? 0) + converted;
    if (!Number.isFinite(total)) { result.skipped++; continue; }
    day[metric] = total;
  }
  if (!Object.keys(result.sources).length) throw new Error('No supported activity was found in the selected date range. Try a larger range or a different export.');
  return result;
}

export function parseHealthSummary(text: string, earliest: string, latest: string): HealthPreview {
  const raw: unknown = JSON.parse(text);
  if (!raw || typeof raw !== 'object' || !('days' in raw) || !Array.isArray(raw.days) || raw.days.length > 3660) throw new Error('JSON must contain a days array. See the sample format below.');
  const days: Record<string, HealthDay> = Object.create(null);
  for (const item of raw.days) {
    if (!item || typeof item !== 'object' || !validDay(item.date)) throw new Error('Each daily summary needs a valid YYYY-MM-DD date.');
    if (item.date < earliest || item.date > latest) continue;
    if (days[item.date]) throw new Error(`Duplicate daily summary for ${item.date}. Use one total per day.`);
    const day: HealthDay = {};
    for (const key of ['steps', 'distanceKm', 'activeEnergyKcal'] as const) {
      if (item[key] === undefined) continue;
      if (!finite(item[key]) || (key === 'steps' && !Number.isInteger(item[key]))) throw new Error(`Invalid ${key} on ${item.date}.`);
      day[key] = item[key];
    }
    if (!Object.keys(day).length) throw new Error(`No supported activity values on ${item.date}.`);
    days[item.date] = day;
  }
  if (!Object.keys(days).length) throw new Error('No daily summaries were found in the selected date range.');
  return { sources: { 'Apple Health daily summary': { days, workouts: [] } }, skipped: 0 };
}

export function isHealthSnapshot(value: unknown): value is HealthSnapshot {
  if (!value || typeof value !== 'object') return false;
  const h = value as HealthSnapshot;
  return typeof h.importedAt === 'string' && typeof h.source === 'string' && !!h.days && typeof h.days === 'object' && Object.entries(h.days).every(([date, day]) => validDay(date) && !!day && typeof day === 'object' && Object.entries(day).every(([key, n]) => ['steps', 'distanceKm', 'activeEnergyKcal'].includes(key) && finite(n) && (key !== 'steps' || Number.isInteger(n)))) && Array.isArray(h.workouts) && h.workouts.every(w => !!w && typeof w.id === 'string' && typeof w.type === 'string' && validDay(w.date) && typeof w.start === 'string' && finite(w.minutes));
}

export function mergeHealth(existing: HealthSnapshot | undefined, incoming: HealthSnapshot): HealthSnapshot {
  // Replace imported dates rather than adding their totals again on subsequent imports.
  return { ...incoming, days: { ...existing?.days, ...incoming.days }, workouts: [...new Map([...(existing?.workouts ?? []), ...incoming.workouts].map(w => [w.id, w])).values()].sort((a, b) => b.start.localeCompare(a.start)).slice(0, 1000) };
}
