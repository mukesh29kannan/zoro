import { dateKey, type ExerciseLog, type Session } from './training.ts';
import { isTimedExercise } from './exercise-metrics.ts';

export function estimated1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0 || !Number.isInteger(reps) || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export type ExercisePRSummary = {
  name: string;
  bestWeightKg: number;
  bestWeightReps: number;
  bestWeightDate: string;
  best1RMKg: number;
  best1RMDate: string;
  bestSetVolumeKg: number;
  bestSetVolumeDate: string;
  totalSessions: number;
};

export function exerciseRecords(name: string, sessions: Session[]): ExercisePRSummary | null {
  let bestWeightKg = 0;
  let bestWeightReps = 0;
  let bestWeightDate = '';
  let best1RMKg = 0;
  let best1RMDate = '';
  let bestSetVolumeKg = 0;
  let bestSetVolumeDate = '';
  let totalSessions = 0;

  for (const s of sessions) {
    const sets = s.exercises
      .filter(e => e.name === name && !isTimedExercise(e))
      .flatMap(e => e.sets)
      .filter(st => st.done);
    if (!sets.length) continue;
    totalSessions++;
    for (const st of sets) {
      if (st.weight > bestWeightKg || (st.weight === bestWeightKg && st.reps > bestWeightReps)) {
        bestWeightKg = st.weight;
        bestWeightReps = st.reps;
        bestWeightDate = s.date;
      }
      const orm = estimated1RM(st.weight, st.reps);
      if (orm > best1RMKg) {
        best1RMKg = orm;
        best1RMDate = s.date;
      }
      const vol = st.weight * st.reps;
      if (vol > bestSetVolumeKg) {
        bestSetVolumeKg = vol;
        bestSetVolumeDate = s.date;
      }
    }
  }

  if (totalSessions === 0) return null;
  return {
    name,
    bestWeightKg,
    bestWeightReps,
    bestWeightDate,
    best1RMKg,
    best1RMDate,
    bestSetVolumeKg,
    bestSetVolumeDate,
    totalSessions,
  };
}

export type SessionPRBadge = {
  exercise: string;
  kind: 'weight' | '1rm';
  valueKg: number;
  previousKg: number;
};

export function detectSessionPRs(
  session: { exercises: ExerciseLog[] },
  priorSessions: Session[]
): SessionPRBadge[] {
  const prs: SessionPRBadge[] = [];

  for (const ex of session.exercises) {
    if (isTimedExercise(ex)) continue;
    const doneSets = ex.sets.filter(s => s.done && s.weight > 0 && s.reps > 0);
    if (!doneSets.length) continue;

    const prior = exerciseRecords(ex.name, priorSessions);
    const maxWeight = Math.max(...doneSets.map(s => s.weight));
    const max1RM = Math.max(...doneSets.map(s => estimated1RM(s.weight, s.reps)));

    if (!prior) {
      prs.push({ exercise: ex.name, kind: 'weight', valueKg: maxWeight, previousKg: 0 });
      continue;
    }

    if (maxWeight > prior.bestWeightKg) {
      prs.push({ exercise: ex.name, kind: 'weight', valueKg: maxWeight, previousKg: prior.bestWeightKg });
    } else if (max1RM > prior.best1RMKg + 0.5) {
      prs.push({ exercise: ex.name, kind: '1rm', valueKg: max1RM, previousKg: prior.best1RMKg });
    }
  }

  return prs;
}

export function allPersonalRecords(sessions: Session[]): ExercisePRSummary[] {
  const names = [...new Set(sessions.flatMap(s => s.exercises.map(e => e.name)))];
  return names
    .map(name => exerciseRecords(name, sessions))
    .filter((r): r is ExercisePRSummary => r !== null && r.bestWeightKg > 0)
    .sort((a, b) => b.best1RMKg - a.best1RMKg || b.bestWeightKg - a.bestWeightKg);
}

export type HeatmapDay = {
  date: string;
  workouts: number;
  steps: number;
  level: 0 | 1 | 2 | 3;
  isToday: boolean;
  isFuture: boolean;
};

export function buildConsistencyHeatmap(
  sessions: Session[],
  stepsByDate: Record<string, number>,
  stepGoal = 10000,
  now = new Date(),
  weeks = 12
): HeatmapDay[][] {
  const todayKey = dateKey(now);
  const todayDayIdx = (now.getDay() + 6) % 7;
  const currentMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayDayIdx);
  const startMonday = new Date(
    currentMonday.getFullYear(),
    currentMonday.getMonth(),
    currentMonday.getDate() - (weeks - 1) * 7
  );

  const workoutsByDate: Record<string, number> = {};
  for (const s of sessions) {
    workoutsByDate[s.date] = (workoutsByDate[s.date] ?? 0) + 1;
  }

  const columns: HeatmapDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatmapDay[] = [];
    for (let d = 0; d < 7; d++) {
      const dateObj = new Date(startMonday.getFullYear(), startMonday.getMonth(), startMonday.getDate() + w * 7 + d);
      const key = dateKey(dateObj);
      const isFuture = key > todayKey;
      const workouts = isFuture ? 0 : (workoutsByDate[key] ?? 0);
      const steps = isFuture ? 0 : (stepsByDate[key] ?? 0);
      const hitSteps = steps >= stepGoal;
      const level: 0 | 1 | 2 | 3 =
        workouts > 0 && hitSteps ? 3 : workouts > 0 ? 2 : hitSteps ? 1 : 0;

      col.push({
        date: key,
        workouts,
        steps,
        level,
        isToday: key === todayKey,
        isFuture,
      });
    }
    columns.push(col);
  }

  return columns;
}
