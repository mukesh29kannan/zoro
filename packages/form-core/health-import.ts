import { createUtf8StreamDecoder } from './utf8.ts';

export type HealthDay = { steps?: number; distanceKm?: number; activeEnergyKcal?: number };
export type HealthWorkout = { id: string; type: string; date: string; start: string; minutes: number };
export type HealthSnapshot = { importedAt: string; source: string; days: Record<string, HealthDay>; workouts: HealthWorkout[] };
export type HealthPreview = { sources: Record<string, { days: Record<string, HealthDay>; workouts: HealthWorkout[] }>; skipped: number };

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;

export function validDay(day: string): boolean {
  return (
    typeof day === 'string' &&
    dayPattern.test(day) &&
    !Number.isNaN(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}

function decodeXmlEntities(value: string): string {
  return value.replace(
    /&(?:amp|lt|gt|quot|apos);/g,
    entity => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }[entity]!)
  );
}

function parseAttrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const regex = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(tag)) !== null) {
    out[match[1]] = decodeXmlEntities(match[2] ?? match[3]);
  }
  return out;
}

const metrics: Record<string, keyof HealthDay> = {
  HKQuantityTypeIdentifierStepCount: 'steps',
  HKQuantityTypeIdentifierDistanceWalkingRunning: 'distanceKm',
  HKQuantityTypeIdentifierActiveEnergyBurned: 'activeEnergyKcal',
};

const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

export function createHealthXmlParser(earliest: string, latest: string) {
  const result: HealthPreview = { sources: Object.create(null), skipped: 0 };
  const seen = new Set<string>();
  let buffer = '';
  let opened = false;
  let closed = false;
  const stack: string[] = [];
  let skipUntil: string | null = null;
  const invalid = () =>
    new Error('Choose a complete Apple Health export.xml file. The XML is incomplete or invalid.');

  function consume(kind: string, tag: string) {
    const a = parseAttrs(tag);
    const metric = Object.prototype.hasOwnProperty.call(metrics, a.type) ? metrics[a.type] : undefined;
    if (kind === 'Record' && !metric) return;
    const date = a.startDate?.slice(0, 10);
    if (!date || !validDay(date) || date < earliest || date > latest) return;
    const source = a.sourceName?.trim().slice(0, 150) || 'Unknown source';
    const id = JSON.stringify([kind, source, a.type ?? a.workoutActivityType, a.startDate, a.endDate, a.value, a.duration]);
    if (seen.has(id)) return;
    seen.add(id);

    if (kind === 'Workout') {
      const duration = Number(a.duration);
      const factor = a.durationUnit === 's' ? 1 / 60 : a.durationUnit === 'hr' ? 60 : a.durationUnit === 'min' ? 1 : NaN;
      if (!finite(duration) || !Number.isFinite(factor) || duration * factor > 1440) {
        result.skipped++;
        return;
      }
      const group = (result.sources[source] ??= { days: Object.create(null), workouts: [] });
      group.workouts.push({
        id,
        type: (a.workoutActivityType ?? 'Workout')
          .replace('HKWorkoutActivityType', '')
          .replace(/([a-z])([A-Z])/g, '$1 $2'),
        date,
        start: a.startDate,
        minutes: Math.round(duration * factor * 10) / 10,
      });
      return;
    }

    if (!metric) return;
    const value = Number(a.value);
    let converted = value;
    if (metric === 'steps' && (a.unit !== 'count' || !Number.isInteger(value))) converted = NaN;
    if (metric === 'distanceKm') {
      converted = a.unit === 'km' ? value : a.unit === 'mi' ? value * 1.609344 : a.unit === 'm' ? value / 1000 : NaN;
    }
    if (metric === 'activeEnergyKcal') {
      converted = a.unit === 'kcal' ? value : a.unit === 'kJ' ? value / 4.184 : NaN;
    }
    if (!finite(converted) || converted > 1000000000 || a.value?.trim() === '') {
      result.skipped++;
      return;
    }
    const group = (result.sources[source] ??= { days: Object.create(null), workouts: [] });
    const day = (group.days[date] ??= {});
    const total = (day[metric] ?? 0) + converted;
    if (!Number.isFinite(total)) {
      result.skipped++;
      return;
    }
    day[metric] = total;
  }

  function write(chunk: string) {
    buffer += chunk;
    let cursor = 0;
    while (cursor < buffer.length) {
      if (skipUntil) {
        const end = buffer.indexOf(skipUntil, cursor);
        if (end < 0) {
          buffer = buffer.slice(-2);
          return;
        }
        cursor = end + skipUntil.length;
        skipUntil = null;
        continue;
      }
      const start = buffer.indexOf('<', cursor);
      const text = buffer.slice(cursor, start < 0 ? undefined : start);
      if ((!opened || closed) && text.trim()) throw invalid();
      if (start < 0) {
        cursor = buffer.length;
        break;
      }
      if (buffer.startsWith('<!--', start)) {
        const end = buffer.indexOf('-->', start + 4);
        if (end < 0) {
          skipUntil = '-->';
          buffer = buffer.slice(-2);
          return;
        }
        cursor = end + 3;
        continue;
      }
      if (buffer.startsWith('<![CDATA[', start)) {
        if (!opened || closed) throw invalid();
        const end = buffer.indexOf(']]>', start + 9);
        if (end < 0) {
          skipUntil = ']]>';
          buffer = buffer.slice(-2);
          return;
        }
        cursor = end + 3;
        continue;
      }
      let quote = '';
      let brackets = 0;
      let end = start + 1;
      for (; end < buffer.length; end++) {
        const c = buffer[end];
        if (quote) {
          if (c === quote) quote = '';
          continue;
        }
        if (c === '"' || c === "'") {
          quote = c;
          continue;
        }
        if (c === '[') brackets++;
        else if (c === ']') brackets--;
        else if (c === '>' && brackets === 0) break;
      }
      if (end === buffer.length) {
        cursor = start;
        break;
      }
      const tag = buffer.slice(start, end + 1);
      if (/<!ENTITY/i.test(tag)) {
        throw new Error('Custom XML entities are not supported. Choose the original Apple Health export.');
      }
      if (/^<\?xml\s[\s\S]*\?>$/.test(tag) || /^<!DOCTYPE\s+HealthData(?:\s|>)/.test(tag)) {
        if (opened) throw invalid();
      } else if (/^<\//.test(tag)) {
        const close = /^<\/([\w:.-]+)\s*>$/.exec(tag);
        if (!close || stack.pop() !== close[1]) throw invalid();
        if (close[1] === 'HealthData') closed = true;
      } else {
        const element = /^<([A-Za-z_][\w:.-]*)([\s\S]*?)(\/?)>$/.exec(tag);
        if (!element || closed) throw invalid();
        const [, name, attributes, selfClosing] = element;
        const used = new Set<string>();
        let remaining = attributes;
        while (remaining.trim()) {
          const attr = /^\s+([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/.exec(remaining);
          if (!attr || used.has(attr[1])) throw invalid();
          used.add(attr[1]);
          if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/.test(attr[2] ?? attr[3])) throw invalid();
          remaining = remaining.slice(attr[0].length);
        }
        if (name === 'HealthData') {
          if (opened || stack.length) throw invalid();
          opened = true;
        } else if (!opened || !stack.length) {
          throw invalid();
        }
        if (!selfClosing) stack.push(name);
        else if (name === 'HealthData') closed = true;
        if ((name === 'Record' || name === 'Workout') && stack[0] === 'HealthData') {
          consume(name, tag);
        }
      }
      cursor = end + 1;
    }
    buffer = buffer.slice(cursor);
  }

  function finish(): HealthPreview {
    if (buffer.trim() || skipUntil || stack.length || !opened || !closed) throw invalid();
    if (!Object.keys(result.sources).length) {
      throw new Error('No supported activity was found in the selected date range. Try a larger range or a different export.');
    }
    return result;
  }

  return { write, finish };
}

export function parseHealthExport(text: string, earliest: string, latest: string): HealthPreview {
  const parser = createHealthXmlParser(earliest, latest);
  parser.write(text);
  return parser.finish();
}

export type ChunkReader = {
  size: number;
  readChunk: (offset: number, length: number) => Promise<Uint8Array>;
};

export async function parseHealthChunked(
  reader: ChunkReader,
  earliest: string,
  latest: string,
  options: { isCancelled?: () => boolean; onProgress?: (percent: number) => void } = {}
): Promise<HealthPreview> {
  const parser = createHealthXmlParser(earliest, latest);
  const decoder = createUtf8StreamDecoder();
  const chunkSize = 512 * 1024;
  const checkCancelled = () => {
    if (options.isCancelled?.()) {
      const err = new Error('Import cancelled.');
      err.name = 'AbortError';
      throw err;
    }
  };
  for (let offset = 0; offset < reader.size; offset += chunkSize) {
    checkCancelled();
    const len = Math.min(chunkSize, reader.size - offset);
    const bytes = await reader.readChunk(offset, len);
    checkCancelled();
    parser.write(decoder.decodeChunk(bytes));
    options.onProgress?.(Math.min(100, Math.round((Math.min(offset + len, reader.size) / Math.max(1, reader.size)) * 100)));
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  checkCancelled();
  parser.write(decoder.finish());
  return parser.finish();
}

export function parseHealthSummary(text: string, earliest: string, latest: string): HealthPreview {
  const raw: unknown = JSON.parse(text);
  if (!raw || typeof raw !== 'object' || !('days' in raw) || !Array.isArray((raw as { days: unknown }).days)) {
    throw new Error('JSON must contain a days array. See the sample format below.');
  }
  const days: Record<string, HealthDay> = Object.create(null);
  for (const item of (raw as { days: Record<string, unknown>[] }).days) {
    if (!item || typeof item !== 'object' || !validDay(item.date as string)) {
      throw new Error('Each daily summary needs a valid YYYY-MM-DD date.');
    }
    const date = item.date as string;
    if (date < earliest || date > latest) continue;
    if (days[date]) throw new Error(`Duplicate daily summary for ${date}. Use one total per day.`);
    const day: HealthDay = {};
    for (const key of ['steps', 'distanceKm', 'activeEnergyKcal'] as const) {
      if (item[key] === undefined) continue;
      if (!finite(item[key]) || (key === 'steps' && !Number.isInteger(item[key]))) {
        throw new Error(`Invalid ${key} on ${date}.`);
      }
      day[key] = item[key];
    }
    if (!Object.keys(day).length) throw new Error(`No supported activity values on ${date}.`);
    days[date] = day;
  }
  if (!Object.keys(days).length) throw new Error('No daily summaries were found in the selected date range.');
  return { sources: { 'Apple Health daily summary': { days, workouts: [] } }, skipped: 0 };
}

export function isHealthSnapshot(value: unknown): value is HealthSnapshot {
  if (!value || typeof value !== 'object') return false;
  const h = value as HealthSnapshot;
  return (
    typeof h.importedAt === 'string' &&
    Number.isFinite(Date.parse(h.importedAt)) &&
    typeof h.source === 'string' &&
    !!h.days &&
    typeof h.days === 'object' &&
    !Array.isArray(h.days) &&
    Object.entries(h.days).every(
      ([date, day]) =>
        validDay(date) &&
        !!day &&
        typeof day === 'object' &&
        !Array.isArray(day) &&
        Object.keys(day).length > 0 &&
        Object.entries(day).every(
          ([key, n]) =>
            ['steps', 'distanceKm', 'activeEnergyKcal'].includes(key) &&
            finite(n) &&
            (key !== 'steps' || Number.isSafeInteger(n))
        )
    ) &&
    Array.isArray(h.workouts) &&
    h.workouts.every(
      w =>
        !!w &&
        typeof w.id === 'string' &&
        typeof w.type === 'string' &&
        validDay(w.date) &&
        typeof w.start === 'string' &&
        finite(w.minutes)
    )
  );
}

export function mergeHealth(existing: HealthSnapshot | undefined, incoming: HealthSnapshot): HealthSnapshot {
  return {
    ...incoming,
    days: { ...existing?.days, ...incoming.days },
    workouts: [...new Map([...(existing?.workouts ?? []), ...incoming.workouts].map(w => [w.id, w])).values()]
      .sort((a, b) => b.start.localeCompare(a.start))
      .slice(0, 1000),
  };
}
