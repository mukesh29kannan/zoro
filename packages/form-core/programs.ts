import type { CustomExercise, Session } from './training.ts';
import { isCustomExercise } from './validation.ts';
import { validDay } from './health-import.ts';
import { exerciseNames } from './exercise-names.ts';
import { profileFacts, type Profile } from './profile.ts';
import { exerciseSeconds, exerciseVolume, isTimedExercise, setSeconds } from './exercise-metrics.ts';

export { exerciseNames } from './exercise-names.ts';

export type ProgramDay = { name: string; exercises: string[] };
export type Program = { id: string; name: string; description: string; days: (ProgramDay | null)[]; custom?: boolean };
export type ProgressionCycle = { startDate: string; weeks: 4 | 8 | 12; deloadWeek: boolean };
export type Answers = {
  experience: 'new' | 'some' | 'experienced';
  days: number;
  goal: 'strength' | 'muscle' | 'general';
  equipment: 'gym' | 'dumbbells' | 'bodyweight';
};
export type Preferences = {
  programId: string;
  customPrograms: Program[];
  answers?: Answers;
  cycle?: ProgressionCycle;
};

const upper = ['Bench press', 'Lat pulldown', 'Seated dumbbell press', 'Seated cable row', 'Dumbbell curl'];
const lower = ['Back squat', 'Romanian deadlift', 'Leg press', 'Standing calf raise', 'Cable crunch'];
const push = ['Incline dumbbell press', 'Shoulder press', 'Cable fly', 'Lateral raise', 'Triceps pushdown'];
const pull = ['Lat pulldown', 'Chest-supported row', 'Face pull', 'Dumbbell curl', 'Hammer curl'];
const legs = ['Back squat', 'Hip thrust', 'Leg curl', 'Leg extension', 'Seated calf raise'];
const fullA = ['Back squat', 'Bench press', 'Seated cable row', 'Romanian deadlift', 'Cable crunch'];
const fullB = ['Leg press', 'Incline dumbbell press', 'Lat pulldown', 'Hip thrust', 'Dumbbell curl'];
const day = (name: string, exercises: string[]): ProgramDay => ({ name, exercises });

export const programs: Program[] = [
  {
    id: 'full-2',
    name: 'Full body · 2 days',
    description: 'Two balanced sessions with plenty of recovery.',
    days: [day('Full body A', fullA), null, null, day('Full body B', fullB), null, null, null],
  },
  {
    id: 'full-3',
    name: 'Full body · 3 days',
    description: 'Practice the main movements across three balanced sessions.',
    days: [
      day('Full body A', fullA),
      null,
      day('Full body B', fullB),
      null,
      day('Full body C', ['Goblet squat', 'Dumbbell bench press', 'One-arm dumbbell row', 'Seated leg curl', 'Lateral raise']),
      null,
      null,
    ],
  },
  {
    id: 'upper-lower',
    name: 'Upper / Lower · 4 days',
    description: 'Train upper and lower body twice each week.',
    days: [
      day('Upper A', upper),
      day('Lower A', lower),
      null,
      day('Upper B', ['Dumbbell bench press', 'Close-grip lat pulldown', 'Seated dumbbell press', 'One-arm dumbbell row', 'Incline dumbbell curl']),
      day('Lower B', legs),
      null,
      null,
    ],
  },
  {
    id: 'ppl-3',
    name: 'Push / Pull / Legs · 3 days',
    description: 'One focused session for each movement group.',
    days: [day('Push', push), null, day('Pull', pull), null, day('Legs', legs), null, null],
  },
  {
    id: 'hybrid',
    name: 'Upper / Lower × PPL · 5 days',
    description: 'The original FORM split, with alternating accessories.',
    days: [day('Upper', upper), day('Lower', lower), null, day('Push', push), day('Pull', pull), day('Legs', legs), null],
  },
  {
    id: 'ppl-6',
    name: 'Push / Pull / Legs · 6 days',
    description: 'Repeat the three-way split twice. A demanding weekly schedule.',
    days: [day('Push A', push), day('Pull A', pull), day('Legs A', legs), day('Push B', push), day('Pull B', pull), day('Legs B', lower), null],
  },
  {
    id: 'body-part',
    name: 'Body-part split · 5 days',
    description: 'Dedicated chest, back, legs, shoulders and arms days.',
    days: [
      day('Chest', ['Bench press', 'Incline dumbbell press', 'Cable fly', 'Dumbbell bench press']),
      day('Back', ['Lat pulldown', 'Seated cable row', 'Chest-supported row', 'Face pull']),
      day('Legs', legs),
      day('Shoulders', ['Shoulder press', 'Seated dumbbell press', 'Lateral raise', 'Face pull']),
      day('Arms', ['Dumbbell curl', 'Hammer curl', 'Triceps pushdown', 'Rope triceps pushdown']),
      null,
      null,
    ],
  },
  {
    id: 'arnold',
    name: 'Arnold split · 6 days',
    description: 'Chest/back, shoulders/arms and legs, repeated twice.',
    days: [
      day('Chest & back A', [...upper.slice(0, 2), 'Dumbbell bench press', 'Seated cable row']),
      day('Shoulders & arms A', ['Shoulder press', 'Lateral raise', 'Dumbbell curl', 'Triceps pushdown']),
      day('Legs A', legs),
      day('Chest & back B', ['Incline dumbbell press', 'Close-grip lat pulldown', 'Cable fly', 'One-arm dumbbell row']),
      day('Shoulders & arms B', ['Seated dumbbell press', 'Seated lateral raise', 'Incline dumbbell curl', 'Rope triceps pushdown']),
      day('Legs B', lower),
      null,
    ],
  },
  {
    id: 'dumbbells',
    name: 'Dumbbell full body · 3 days',
    description: 'A dumbbell-focused routine without cable machines or barbells.',
    days: [
      day('Dumbbells A', ['Goblet squat', 'Dumbbell bench press', 'One-arm dumbbell row', 'Dumbbell curl']),
      null,
      day('Dumbbells B', ['Goblet squat', 'Seated dumbbell press', 'Chest-supported row', 'Hammer curl']),
      null,
      day('Dumbbells C', ['Goblet squat', 'Dumbbell bench press', 'One-arm dumbbell row', 'Lateral raise']),
      null,
      null,
    ],
  },
  {
    id: 'bodyweight',
    name: 'Bodyweight basics · 3 days',
    description: 'Home-friendly sessions using floor space, with an optional sturdy surface for incline push-ups.',
    days: [
      day('Bodyweight A', ['Bodyweight squat', 'Incline push-up', 'Glute bridge', 'Crunch', 'Superman']),
      null,
      day('Bodyweight B', ['Walking lunge', 'Push-up', 'Single-leg glute bridge', 'Reverse crunch', 'Superman']),
      null,
      day('Bodyweight C', ['Bodyweight squat', 'Incline push-up', 'Glute bridge', 'Bicycle crunch', 'Mountain climber']),
      null,
      null,
    ],
  },
];

for (const id of ['dumbbells', 'bodyweight']) {
  const base = programs.find(p => p.id === id)!;
  programs.push({
    ...base,
    id: `${id}-2`,
    name: base.name.replace('3 days', '2 days'),
    days: [base.days[0], null, null, base.days[2], null, null, null],
  });
}

export function activeProgram(preferences?: Preferences): Program {
  return (
    [...programs, ...(preferences?.customPrograms ?? [])].find(p => p.id === preferences?.programId) ??
    programs.find(p => p.id === 'hybrid')!
  );
}

export function recommendProgram(a: Answers, profile?: Profile): { id: string; reason: string; context?: string } {
  const suggestion = recommendRoutine(a);
  return profile ? { ...suggestion, context: [profile.name, profileFacts(profile)].filter(Boolean).join(' · ') } : suggestion;
}

function recommendRoutine(a: Answers): { id: string; reason: string } {
  if (a.equipment === 'bodyweight') {
    return {
      id: a.days <= 2 ? 'bodyweight-2' : 'bodyweight',
      reason:
        'Home sessions fit your available days and equipment, combining upper-body, lower-body and core movements. Pick an incline push-up variation if it suits you better.',
    };
  }
  if (a.equipment === 'dumbbells') {
    return {
      id: a.days <= 2 ? 'dumbbells-2' : 'dumbbells',
      reason: 'A dumbbell routine matches your equipment. You can move sessions or remove a day in the custom builder.',
    };
  }
  if (a.days <= 2) {
    return {
      id: 'full-2',
      reason: 'Two full-body sessions fit your available days and leave space for recovery.',
    };
  }
  if (a.days === 3 || a.experience === 'new') {
    return {
      id: 'full-3',
      reason: 'Three full-body sessions keep the routine simple and repeat the main movements. You do not need to use every available day.',
    };
  }
  if (a.days === 4 || a.goal === 'strength') {
    return {
      id: 'upper-lower',
      reason: 'Four upper/lower sessions offer repeated practice with a manageable weekly schedule.',
    };
  }
  return a.days === 5
    ? { id: 'hybrid', reason: 'Five available days fit the upper/lower and push/pull/legs combination.' }
    : {
        id: 'ppl-6',
        reason: 'Your experience and six available days fit a higher-frequency push/pull/legs schedule. Adjust it if recovery is difficult.',
      };
}

export function isProgram(value: unknown, extraExerciseNames: string[] = []): value is Program {
  if (!value || typeof value !== 'object') return false;
  const p = value as Program;
  const allowed = extraExerciseNames.length > 0 ? new Set([...exerciseNames, ...extraExerciseNames]) : null;
  return (
    typeof p.id === 'string' &&
    p.id.startsWith('custom-') &&
    p.id.length < 100 &&
    typeof p.name === 'string' &&
    !!p.name.trim() &&
    p.name.length <= 80 &&
    typeof p.description === 'string' &&
    p.description.length <= 500 &&
    p.custom === true &&
    Array.isArray(p.days) &&
    p.days.length === 7 &&
    p.days.some(Boolean) &&
    p.days.every(
      d =>
        d === null ||
        (!!d &&
          typeof d.name === 'string' &&
          !!d.name.trim() &&
          d.name.length <= 60 &&
          Array.isArray(d.exercises) &&
          d.exercises.length > 0 &&
          d.exercises.length <= 12 &&
          new Set(d.exercises).size === d.exercises.length &&
          d.exercises.every(n => (allowed ? allowed.has(n) : exerciseNames.includes(n))))
    )
  );
}

export function isProgressionCycle(value: unknown): value is ProgressionCycle {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const c = value as ProgressionCycle;
  return (
    validDay(c.startDate) &&
    (c.weeks === 4 || c.weeks === 8 || c.weeks === 12) &&
    typeof c.deloadWeek === 'boolean'
  );
}

export function isPreferences(value: unknown, extraExerciseNames: string[] = []): value is Preferences {
  if (!value || typeof value !== 'object') return false;
  const p = value as Preferences;
  const a = p.answers;
  return (
    Array.isArray(p.customPrograms) &&
    p.customPrograms.every(cp => isProgram(cp, extraExerciseNames)) &&
    new Set(p.customPrograms.map(c => c.id)).size === p.customPrograms.length &&
    [...programs, ...p.customPrograms].some(c => c.id === p.programId) &&
    (p.cycle === undefined || isProgressionCycle(p.cycle)) &&
    (a === undefined ||
      (!!a &&
        ['new', 'some', 'experienced'].includes(a.experience) &&
        Number.isInteger(a.days) &&
        a.days >= 2 &&
        a.days <= 6 &&
        ['strength', 'muscle', 'general'].includes(a.goal) &&
        ['gym', 'dumbbells', 'bodyweight'].includes(a.equipment)))
  );
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64_CHARS[(n >> 18) & 63];
    out += B64_CHARS[(n >> 12) & 63];
    if (i + 1 < bytes.length) out += B64_CHARS[(n >> 6) & 63];
    if (i + 2 < bytes.length) out += B64_CHARS[n & 63];
  }
  return out;
}

function base64UrlToBytes(input: string): Uint8Array | null {
  const clean = input.trim().replace(/=+$/, '');
  if (!clean || /[^A-Za-z0-9\-_]/.test(clean)) return null;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]);
    const c1 = i + 1 < clean.length ? B64_CHARS.indexOf(clean[i + 1]) : 0;
    const c2 = i + 2 < clean.length ? B64_CHARS.indexOf(clean[i + 2]) : 0;
    const c3 = i + 3 < clean.length ? B64_CHARS.indexOf(clean[i + 3]) : 0;
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    bytes.push((n >> 16) & 255);
    if (i + 2 < clean.length) bytes.push((n >> 8) & 255);
    if (i + 3 < clean.length) bytes.push(n & 255);
  }
  return new Uint8Array(bytes);
}

/**
 * Encodes a training split (plus any custom exercises it references) into a compact,
 * URL-safe token for zero-backend sharing via `#split=<token>` or `FORM-SPLIT:<token>`.
 */
export function encodeSharedSplit(program: Program, customExercises: CustomExercise[] = []): string {
  const used = new Set(program.days.flatMap(d => d?.exercises ?? []));
  const includedCustom = customExercises.filter(c => used.has(c.name));
  const payload = {
    v: 1,
    n: program.name.slice(0, 80),
    d: program.description.slice(0, 500),
    w: program.days.map(day => (day ? [day.name.slice(0, 60), day.exercises.slice(0, 12)] : null)),
    ...(includedCustom.length > 0 ? { c: includedCustom } : {}),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return bytesToBase64Url(bytes);
}

export function decodeSharedSplit(
  rawInput: string,
  newId = `custom-shared-${Date.now().toString(36)}`
): { program: Program; customExercises: CustomExercise[] } | null {
  try {
    let token = rawInput.trim();
    const hashMatch = token.match(/#split=([A-Za-z0-9\-_]+)/);
    if (hashMatch) token = hashMatch[1];
    else if (token.startsWith('FORM-SPLIT:')) token = token.slice('FORM-SPLIT:'.length).trim();

    if (token.length < 8 || token.length > 12000) return null;
    const bytes = base64UrlToBytes(token);
    if (!bytes) return null;
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      v?: number;
      n?: string;
      d?: string;
      w?: ([string, string[]] | null)[];
      c?: CustomExercise[];
    };
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.w) || parsed.w.length !== 7) return null;

    if (parsed.c !== undefined && (!Array.isArray(parsed.c) || parsed.c.length > 100 || !parsed.c.every(isCustomExercise))) return null;
    const customExercises: CustomExercise[] = parsed.c ?? [];
    if (new Set(customExercises.map(c => c.name.toLocaleLowerCase())).size !== customExercises.length) return null;

    const program: Program = {
      id: newId.startsWith('custom-') ? newId : `custom-${newId}`,
      name: String(parsed.n ?? 'Shared split').trim(),
      description: String(parsed.d ?? 'Shared FORM training split.').trim(),
      custom: true,
      days: parsed.w.map(item =>
        item && Array.isArray(item) && typeof item[0] === 'string' && Array.isArray(item[1])
          ? { name: item[0].trim(), exercises: item[1].map(String) }
          : null
      ),
    };

    if (!isProgram(program, customExercises.map(c => c.name))) return null;
    return { program, customExercises };
  } catch {
    return null;
  }
}

export function exerciseInsights(name: string, sessions: Session[]) {
  const history = sessions
    .map((s, index) => {
      const exercises = s.exercises.filter(e => e.name === name);
      const sets = exercises
        .flatMap(e => e.sets)
        .filter(st => st.done);
      return {
        id: s.id,
        index,
        date: s.date,
        sets: sets.length,
        volume: exercises.reduce((sum, exercise) => sum + exerciseVolume(exercise), 0),
        seconds: exercises.reduce((sum, exercise) => sum + exerciseSeconds(exercise), 0),
        timed: exercises.some(isTimedExercise),
        bestSeconds: Math.max(0, ...exercises.filter(isTimedExercise).flatMap(e => e.sets.filter(st => st.done).map(setSeconds))),
        best: Math.max(0, ...sets.map(st => st.weight)),
        reps: exercises.filter(e => !isTimedExercise(e)).reduce((sum, e) => sum + e.sets.reduce((n, st) => n + (st.done ? st.reps : 0), 0), 0),
      };
    })
    .filter(s => s.sets > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index);

  return {
    history,
    seconds: history.reduce((sum, entry) => sum + entry.seconds, 0),
    bestSeconds: Math.max(0, ...history.map(entry => entry.bestSeconds)),
    timed: history.some(entry => entry.timed),
    sessions: history.length,
    sets: history.reduce((n, s) => n + s.sets, 0),
    volume: history.reduce((n, s) => n + s.volume, 0),
    best: Math.max(0, ...history.map(s => s.best)),
    change: history.length > 1 ? history[history.length - 1].best - history[0].best : null,
  };
}
