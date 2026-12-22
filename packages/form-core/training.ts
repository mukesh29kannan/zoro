import { isHealthSnapshot, validDay, type HealthSnapshot } from './health-import.ts';
import { isPreferences, type Preferences } from './programs.ts';
import { isProfile, type Profile } from './profile.ts';
import { isCustomExercise } from './validation.ts';
import { isAppSettings, type AppSettings } from './units.ts';
import { exerciseVolume, isTimedExercise, isTimedExerciseName, latestExercise, setSeconds } from './exercise-metrics.ts';

export type SetTag = 'normal' | 'drop' | 'failure';
export type SetLog = { reps: number; weight: number; done: boolean; tag?: SetTag; durationSec?: number };
export type ExerciseKind = 'reps' | 'timed';
export type ExerciseLog = {
  name: string;
  sets: SetLog[];
  note?: string;
  supersetGroup?: string;
  kind?: ExerciseKind;
};
export type WarmupLog = { name: string; dose: string; done: boolean; guideName: string; note: string };
export type BodyWeightEntry = { date: string; weightKg: number };
export type CustomExercise = {
  name: string;
  muscles: string[];
  equipment: string;
  environments?: string[];
  instructions?: string[];
};

export type Draft = {
  name: string;
  exercises: ExerciseLog[];
  warmups?: WarmupLog[];
  rotation?: 'A' | 'B';
  activeIndex?: number;
  note?: string;
  startedAt?: string;
};

export type Session = {
  id: string;
  date: string;
  name: string;
  exercises: ExerciseLog[];
  warmups?: WarmupLog[];
  rotation?: 'A' | 'B';
  note?: string;
  durationMinutes?: number;
};

export type Store = {
  version: 1;
  sessions: Session[];
  steps: Record<string, number>;
  draft: Draft | null;
  health?: HealthSnapshot;
  preferences?: Preferences;
  profile?: Profile;
  settings?: AppSettings;
  bodyWeightLog?: BodyWeightEntry[];
  exerciseNotes?: Record<string, string>;
  customExercises?: CustomExercise[];
  lastBackupAt?: string;
};

export const initialStore: Store = { version: 1, sessions: [], steps: {}, draft: null };

export const plans: Record<string, { focus: string; exercises: string[] }> = {
  Upper: { focus: 'Chest, back & shoulders', exercises: ['Bench press', 'Lat pulldown', 'Seated dumbbell press', 'Seated cable row', 'Dumbbell curl'] },
  Lower: { focus: 'Quads, hamstrings & core', exercises: ['Back squat', 'Romanian deadlift', 'Leg press', 'Standing calf raise', 'Cable crunch'] },
  Push: { focus: 'Chest, shoulders & triceps', exercises: ['Incline dumbbell press', 'Shoulder press', 'Cable fly', 'Lateral raise', 'Triceps pushdown'] },
  Pull: { focus: 'Back, rear delts & biceps', exercises: ['Lat pulldown', 'Chest-supported row', 'Face pull', 'Dumbbell curl', 'Hammer curl'] },
  Legs: { focus: 'Quads, glutes & hamstrings', exercises: ['Back squat', 'Hip thrust', 'Leg curl', 'Leg extension', 'Seated calf raise'] },
};

export const schedule = ['Upper', 'Lower', 'Rest', 'Push', 'Pull', 'Legs', 'Rest'];

export const alternatePlans: Record<string, string[]> = {
  Upper: ['Bench press', 'Close-grip lat pulldown', 'Seated dumbbell press', 'Seated cable row', 'Incline dumbbell curl'],
  Lower: ['Back squat', 'Romanian deadlift', 'Goblet squat', 'Seated calf raise', 'Cable crunch'],
  Push: ['Incline dumbbell press', 'Shoulder press', 'Dumbbell bench press', 'Seated lateral raise', 'Rope triceps pushdown'],
  Pull: ['Lat pulldown', 'One-arm dumbbell row', 'Face pull', 'Incline dumbbell curl', 'Hammer curl'],
  Legs: ['Back squat', 'Hip thrust', 'Seated leg curl', 'Leg extension', 'Standing calf raise'],
};

export function rotationForDate(date = new Date()): 'A' | 'B' {
  const days = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(2026, 8, 7)) / 86400000
  );
  return (((Math.floor(days / 7) % 2) + 2) % 2) === 0 ? 'A' : 'B';
}

export function weeklyExercises(name: string, date = new Date()): string[] {
  return [...(rotationForDate(date) === 'A' ? plans[name].exercises : alternatePlans[name])];
}

export function warmupsFor(name: string, firstExercise: string, homeMode = false): WarmupLog[] {
  const home = homeMode || /^(Dumbbells|Bodyweight)/.test(name);
  const lower = home || /lower|legs/i.test(name) || /squat|leg |hip thrust|deadlift|calf/i.test(firstExercise);
  return [
    ...(home
      ? [
          {
            name: 'Arm circles',
            guideName: 'Arm circles',
            dose: '20 sec each direction',
            done: false,
            note: 'Start with small, gentle circles and keep the movement comfortable. No bike or other gym equipment is needed.',
          },
        ]
      : [
          {
            name: 'Easy stationary bike',
            guideName: 'Easy stationary bike',
            dose: '3–5 min · easy pace',
            done: false,
            note: 'Start with light resistance and gradually find a comfortable rhythm. You should still be able to talk easily.',
          },
        ]),
    {
      name: lower ? 'Bodyweight squat' : 'Arm circles',
      guideName: lower ? 'Bodyweight squat' : 'Arm circles',
      dose: lower ? '1 × 8 controlled reps' : '20 sec each direction',
      done: false,
      note: lower
        ? 'Use a comfortable depth, keep your heels planted and move slowly. This is movement practice, not a hard set.'
        : 'Start with small, gentle circles and gradually make them larger. Keep the movement comfortable and avoid shrugging.',
    },
    {
      name: `${firstExercise} · warm-up`,
      guideName: firstExercise,
      dose: '2–3 gradually heavier light sets',
      done: false,
      note: 'Rehearse the first lift with a very light load. Add a little weight for the next set and keep every set easy. Warm-up sets are separate from your working sets and do not add to training volume.',
    },
  ];
}

export function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function volume(session: { exercises: ExerciseLog[] }): number {
  return session.exercises.reduce((sum, exercise) => sum + exerciseVolume(exercise), 0);
}

export function createExerciseLog(name: string, sessions: Session[]): ExerciseLog {
  const previous = latestExercise(name, sessions);
  const timed = previous ? isTimedExercise(previous) : isTimedExerciseName(name);
  const previousSets = previous?.sets.filter(set => set.done);
  return {
    name,
    ...(timed ? { kind: 'timed' as const } : previous?.kind ? { kind: previous.kind } : {}),
    sets: Array.from({ length: 3 }, (_, index) => {
      const set = previousSets?.[index];
      const amount = set ? (timed ? setSeconds(set) : set.reps) : timed ? 30 : 10;
      return { weight: set?.weight ?? 0, reps: amount, ...(timed ? { durationSec: amount } : {}), done: false };
    }),
  };
}

export function createDraft(name: string, sessions: Session[], date = new Date()): Draft {
  const exercises = weeklyExercises(name, date);
  return {
    name,
    rotation: rotationForDate(date),
    activeIndex: 0,
    startedAt: date.toISOString(),
    warmups: warmupsFor(name, exercises[0]),
    exercises: exercises.map(exerciseName => createExerciseLog(exerciseName, sessions)),
  };
}

export function upsertBodyWeight(log: BodyWeightEntry[] | undefined, date: string, weightKg: number): BodyWeightEntry[] {
  const filtered = (log ?? []).filter(entry => entry.date !== date);
  return [...filtered, { date, weightKg: Math.round(weightKg * 10) / 10 }].sort((a, b) => a.date.localeCompare(b.date));
}

export function isStore(value: unknown): value is Store {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Store;
  if (v.profile !== undefined && !isProfile(v.profile)) return false;
  if (v.health !== undefined && !isHealthSnapshot(v.health)) return false;
  if (v.settings !== undefined && !isAppSettings(v.settings)) return false;
  if (v.lastBackupAt !== undefined && !validDay(v.lastBackupAt)) return false;

  if (
    v.customExercises !== undefined &&
    (!Array.isArray(v.customExercises) ||
      v.customExercises.length > 100 ||
      !v.customExercises.every(isCustomExercise) ||
      new Set(v.customExercises.map(c => c.name.toLocaleLowerCase())).size !== v.customExercises.length)
  ) {
    return false;
  }

  const customExerciseNames = (v.customExercises ?? []).map(c => c.name);
  if (v.preferences !== undefined && !isPreferences(v.preferences, customExerciseNames)) return false;

  if (
    v.bodyWeightLog !== undefined &&
    (!Array.isArray(v.bodyWeightLog) ||
      new Set(v.bodyWeightLog.map(e => e?.date)).size !== v.bodyWeightLog.length ||
      !v.bodyWeightLog.every(
        e =>
          !!e &&
          typeof e === 'object' &&
          validDay(e.date) &&
          Number.isFinite(e.weightKg) &&
          e.weightKg >= 2 &&
          e.weightKg <= 700
      ))
  ) {
    return false;
  }

  if (
    v.exerciseNotes !== undefined &&
    (!v.exerciseNotes ||
      typeof v.exerciseNotes !== 'object' ||
      Array.isArray(v.exerciseNotes) ||
      !Object.entries(v.exerciseNotes).every(
        ([k, note]) => typeof k === 'string' && k.length <= 150 && typeof note === 'string' && note.length <= 1000
      ))
  ) {
    return false;
  }

  const named = (n: unknown) => typeof n === 'string' && !!n.trim() && n.length <= 150;
  const noteValid = (n: unknown) => n === undefined || (typeof n === 'string' && n.length <= 1000);
  const tagValid = (t: unknown) => t === undefined || t === 'normal' || t === 'drop' || t === 'failure';
  const supersetValid = (g: unknown) => g === undefined || (typeof g === 'string' && g.length > 0 && g.length <= 8);
  const kindValid = (k: unknown) => k === undefined || k === 'reps' || k === 'timed';
  const durationValid = (d: unknown) =>
    d === undefined || (Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 3600);

  const exercisesValid = (es: ExerciseLog[]) =>
    Array.isArray(es) &&
    es.length > 0 &&
    es.every(
      e =>
        !!e &&
        named(e.name) &&
        noteValid(e.note) &&
        supersetValid(e.supersetGroup) &&
        kindValid(e.kind) &&
        Array.isArray(e.sets) &&
        e.sets.length > 0 &&
        e.sets.every(
          s =>
            !!s &&
            Number.isSafeInteger(s.reps) &&
            s.reps >= 0 && s.reps <= 1000000 &&
            Number.isFinite(s.weight) &&
            s.weight >= 0 && s.weight <= 1000000 &&
            typeof s.done === 'boolean' &&
            tagValid(s.tag) &&
            durationValid(s.durationSec)
        )
    );

  const extrasValid = (d: Draft | Session) =>
    (d.rotation === undefined || d.rotation === 'A' || d.rotation === 'B') &&
    noteValid(d.note) &&
    (d.warmups === undefined ||
      (Array.isArray(d.warmups) &&
        d.warmups.every(
          w =>
            !!w &&
            typeof w.name === 'string' &&
            typeof w.guideName === 'string' &&
            typeof w.note === 'string' &&
            typeof w.dose === 'string' &&
            typeof w.done === 'boolean'
        )));

  if (!Array.isArray(v.sessions) || !v.sessions.every(s => !!s && extrasValid(s))) return false;
  if (
    v.draft &&
    (!extrasValid(v.draft) ||
      (v.draft.startedAt !== undefined && (typeof v.draft.startedAt !== 'string' || !Number.isFinite(Date.parse(v.draft.startedAt)))) ||
      (v.draft.activeIndex !== undefined &&
        (!Number.isInteger(v.draft.activeIndex) ||
          v.draft.activeIndex < 0 ||
          v.draft.activeIndex >= (v.draft.exercises?.length ?? 0) + (v.draft.warmups?.length ?? 3))))
  ) {
    return false;
  }

  return (
    v.version === 1 &&
    v.sessions.every(
      s =>
        named(s.id) &&
        validDay(s.date) &&
        named(s.name) &&
        exercisesValid(s.exercises) &&
        (s.durationMinutes === undefined ||
          (Number.isFinite(s.durationMinutes) && s.durationMinutes >= 0 && s.durationMinutes <= 1440))
    ) &&
    new Set(v.sessions.map(s => s.id)).size === v.sessions.length &&
    !!v.steps &&
    typeof v.steps === 'object' &&
    !Array.isArray(v.steps) &&
    Object.entries(v.steps).every(([date, n]) => validDay(date) && Number.isSafeInteger(n) && n >= 0) &&
    (v.draft === null || (!!v.draft && named(v.draft.name) && exercisesValid(v.draft.exercises)))
  );
}
