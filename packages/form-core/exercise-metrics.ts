import type { ExerciseLog, Session, SetLog } from './training.ts';

export function isTimedExercise(exercise: Pick<ExerciseLog, 'kind' | 'sets'>): boolean {
  return exercise.kind === 'timed' || (exercise.kind === undefined && exercise.sets.some(set => set.durationSec !== undefined));
}
export function isTimedExerciseName(name: string): boolean {
  return /\b(plank|wall sit|dead hang|isometric|hold|carry)\b/i.test(name);
}
export function setSeconds(set: SetLog): number { return set.durationSec ?? set.reps; }
export function exerciseVolume(exercise: ExerciseLog): number {
  if (isTimedExercise(exercise)) return 0;
  return exercise.sets.reduce((sum, set) => sum + (set.done ? set.weight * set.reps : 0), 0);
}
export function exerciseSeconds(exercise: ExerciseLog): number {
  return isTimedExercise(exercise) ? exercise.sets.reduce((sum, set) => sum + (set.done ? setSeconds(set) : 0), 0) : 0;
}
/** Session dates, rather than array order, remain authoritative after history edits/imports. */
export function latestExercise(name: string, sessions: Session[]): ExerciseLog | undefined {
  let latest: { date: string; exercise: ExerciseLog } | undefined;
  for (const session of sessions) {
    const exercise = session.exercises.find(ex => ex.name === name && ex.sets.some(set => set.done));
    if (exercise && (!latest || session.date >= latest.date)) latest = { date: session.date, exercise };
  }
  return latest?.exercise;
}
export function formatDuration(seconds: number): string {
  const value = Math.max(0, Math.round(seconds));
  return value < 60 ? `${value}s` : `${Math.floor(value / 60)}m${value % 60 ? ` ${value % 60}s` : ''}`;
}
