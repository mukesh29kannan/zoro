import { isHealthSnapshot, type HealthSnapshot } from './health-import.ts';
export type SetLog = { reps: number; weight: number; done: boolean };
export type ExerciseLog = { name: string; sets: SetLog[] };
export type WarmupLog = { name: string; dose: string; done: boolean; guideName: string; note: string };
export type Draft = { name: string; exercises: ExerciseLog[]; warmups?: WarmupLog[]; rotation?: 'A' | 'B'; activeIndex?: number };
export type Session = { id: string; date: string; name: string; exercises: ExerciseLog[]; warmups?: WarmupLog[]; rotation?: 'A' | 'B' };
export type Store = { version: 1; sessions: Session[]; steps: Record<string, number>; draft: Draft | null; health?: HealthSnapshot };
export const initialStore: Store = { version: 1, sessions: [], steps: {}, draft: null };
export const plans: Record<string, { focus: string; exercises: string[] }> = {
  Upper: { focus: 'Chest, back & shoulders', exercises: ['Bench press', 'Lat pulldown', 'Seated dumbbell press', 'Seated cable row', 'Dumbbell curl'] },
  Lower: { focus: 'Quads, hamstrings & core', exercises: ['Back squat', 'Romanian deadlift', 'Leg press', 'Standing calf raise', 'Cable crunch'] },
  Push: { focus: 'Chest, shoulders & triceps', exercises: ['Incline dumbbell press', 'Shoulder press', 'Cable fly', 'Lateral raise', 'Triceps pushdown'] },
  Pull: { focus: 'Back, rear delts & biceps', exercises: ['Lat pulldown', 'Chest-supported row', 'Face pull', 'Dumbbell curl', 'Hammer curl'] },
  Legs: { focus: 'Quads, glutes & hamstrings', exercises: ['Back squat', 'Hip thrust', 'Leg curl', 'Leg extension', 'Seated calf raise'] }
};
export const schedule = ['Upper', 'Lower', 'Rest', 'Push', 'Pull', 'Legs', 'Rest'];
export const alternatePlans: Record<string, string[]> = {
  Upper: ['Bench press', 'Close-grip lat pulldown', 'Seated dumbbell press', 'Seated cable row', 'Incline dumbbell curl'],
  Lower: ['Back squat', 'Romanian deadlift', 'Goblet squat', 'Seated calf raise', 'Cable crunch'],
  Push: ['Incline dumbbell press', 'Shoulder press', 'Dumbbell bench press', 'Seated lateral raise', 'Rope triceps pushdown'],
  Pull: ['Lat pulldown', 'One-arm dumbbell row', 'Face pull', 'Incline dumbbell curl', 'Hammer curl'],
  Legs: ['Back squat', 'Hip thrust', 'Seated leg curl', 'Leg extension', 'Standing calf raise'],
};
// Calendar-date arithmetic keeps the Monday boundary stable across DST and year changes.
export function rotationForDate(date = new Date()): 'A' | 'B' {
  const days = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(2026, 8, 7)) / 86400000);
  return ((Math.floor(days / 7) % 2) + 2) % 2 === 0 ? 'A' : 'B';
}
export function weeklyExercises(name: string, date = new Date()) { return [...(rotationForDate(date) === 'A' ? plans[name].exercises : alternatePlans[name])]; }
export function warmupsFor(name: string, firstExercise: string): WarmupLog[] {
  const lower = name === 'Lower' || name === 'Legs';
  return [
    { name: 'Easy stationary bike', guideName: 'Easy stationary bike', dose: '3–5 min · easy pace', done: false, note: 'Start with light resistance and gradually find a comfortable rhythm. You should still be able to talk easily.' },
    { name: lower ? 'Bodyweight squat' : 'Arm circles', guideName: lower ? 'Bodyweight squat' : 'Arm circles', dose: lower ? '1 × 8 controlled reps' : '20 sec each direction', done: false, note: lower ? 'Use a comfortable depth, keep your heels planted and move slowly. This is movement practice, not a hard set.' : 'Start with small, gentle circles and gradually make them larger. Keep the movement comfortable and avoid shrugging.' },
    { name: `${firstExercise} · warm-up`, guideName: firstExercise, dose: '2–3 gradually heavier light sets', done: false, note: 'Rehearse the first lift with a very light load. Add a little weight for the next set and keep every set easy. Warm-up sets are separate from your working sets and do not add to training volume.' },
  ];
}
export function dateKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function volume(session: { exercises: ExerciseLog[] }) { return session.exercises.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + (set.done ? set.reps * set.weight : 0), 0), 0); }
export function createDraft(name: string, sessions: Session[], date = new Date()): Draft { const exercises = weeklyExercises(name, date); return { name, rotation: rotationForDate(date), activeIndex: 0, warmups: warmupsFor(name, exercises[0]), exercises: exercises.map(name => { const previous = [...sessions].reverse().flatMap(s => s.exercises).find(e => e.name === name); return { name, sets: Array.from({ length: 3 }, (_, i) => ({ reps: previous?.sets[i]?.reps ?? 10, weight: previous?.sets[i]?.weight ?? 0, done: false })) }; }) }; }
export function isStore(value: unknown): value is Store {
  if (!value || typeof value !== 'object') return false;
  const v = value as Store;
  if (v.health !== undefined && !isHealthSnapshot(v.health)) return false;
  const exercisesValid = (es: ExerciseLog[]) => Array.isArray(es) && es.every(e => !!e && typeof e.name === 'string' && Array.isArray(e.sets) && e.sets.every(s => !!s && Number.isFinite(s.reps) && s.reps >= 0 && Number.isFinite(s.weight) && s.weight >= 0 && typeof s.done === 'boolean'));
  const extrasValid = (d: Draft | Session) => (d.rotation === undefined || d.rotation === 'A' || d.rotation === 'B') && (d.warmups === undefined || (Array.isArray(d.warmups) && d.warmups.every(w => !!w && typeof w.name === 'string' && typeof w.guideName === 'string' && typeof w.note === 'string' && typeof w.dose === 'string' && typeof w.done === 'boolean')));
  if (!Array.isArray(v.sessions) || !v.sessions.every(s => !!s && extrasValid(s))) return false;
  if (v.draft && (!extrasValid(v.draft) || (v.draft.activeIndex !== undefined && (!Number.isInteger(v.draft.activeIndex) || v.draft.activeIndex < 0)))) return false;
  return v.version === 1 && Array.isArray(v.sessions) && v.sessions.every(s => typeof s.id === 'string' && typeof s.date === 'string' && typeof s.name === 'string' && exercisesValid(s.exercises)) && !!v.steps && typeof v.steps === 'object' && Object.values(v.steps).every(n => Number.isFinite(n) && n >= 0) && (v.draft === null || (!!v.draft && !!plans[v.draft.name] && exercisesValid(v.draft.exercises)));
}
