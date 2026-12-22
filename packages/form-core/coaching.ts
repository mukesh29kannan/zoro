import { isTimedExercise, latestExercise } from './exercise-metrics.ts';
export { isTimedExerciseName } from './exercise-metrics.ts';
import { detectSessionPRs } from './records.ts';
import type { ProgressionCycle } from './programs.ts';
import { dateKey, volume, type Session } from './training.ts';

export type MuscleRegion =
  | 'chest'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'lats'
  | 'back'
  | 'traps'
  | 'lowerBack';

export const muscleRegionLabels: Record<MuscleRegion, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Core & Abs',
  quads: 'Quadriceps',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  lats: 'Lats',
  back: 'Upper & Mid Back',
  traps: 'Traps',
  lowerBack: 'Lower Back',
};

export function normalizeMuscleRegion(raw: string): MuscleRegion | null {
  const m = raw.trim().toLowerCase();
  if (m.includes('chest') || m.includes('pec')) return 'chest';
  if (m.includes('shoulder') || m.includes('delt')) return 'shoulders';
  if (m.includes('bicep')) return 'biceps';
  if (m.includes('tricep')) return 'triceps';
  if (m.includes('forearm')) return 'forearms';
  if (/\b(abs?|abdominals?)\b/.test(m) || m.includes('core') || m.includes('oblique')) return 'abs';
  if (m.includes('quad') || m.includes('adductor') || m.includes('abductor')) return 'quads';
  if (m.includes('hamstring')) return 'hamstrings';
  if (m.includes('glute')) return 'glutes';
  if (m.includes('calf') || m.includes('calves')) return 'calves';
  if (m.includes('lat')) return 'lats';
  if (m.includes('lower back')) return 'lowerBack';
  if (m.includes('trap')) return 'traps';
  if (m.includes('back') || m.includes('middle back')) return 'back';
  return null;
}

export type MuscleVolumeStat = {
  region: MuscleRegion;
  label: string;
  sets: number;
  exercises: string[];
};

export function computeMuscleHeatmap(
  sessions: Session[],
  muscleLookup: Record<string, string[]>,
  days = 7,
  now = new Date()
): Record<MuscleRegion, MuscleVolumeStat> {
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const cutoffKey = dateKey(cutoff);
  const todayKey = dateKey(now);

  const map = {} as Record<MuscleRegion, MuscleVolumeStat>;
  for (const region of Object.keys(muscleRegionLabels) as MuscleRegion[]) {
    map[region] = { region, label: muscleRegionLabels[region], sets: 0, exercises: [] };
  }

  for (const s of sessions) {
    if (s.date < cutoffKey || s.date > todayKey) continue;
    for (const ex of s.exercises) {
      const doneSets = ex.sets.filter(st => st.done).length;
      if (doneSets === 0) continue;
      const regions = new Set((muscleLookup[ex.name] ?? []).map(normalizeMuscleRegion).filter((region): region is MuscleRegion => region !== null));
      for (const region of regions) {
        map[region].sets += doneSets;
        if (!map[region].exercises.includes(ex.name)) {
          map[region].exercises.push(ex.name);
        }
      }
    }
  }

  return map;
}

export type OverloadSuggestion = {
  kind: 'weight' | 'reps';
  suggestedWeightKg: number;
  suggestedReps: number;
  lastWeightKg: number;
  lastReps: number;
  headline: string;
  detail: string;
};

/**
 * Computes a progressive overload coaching suggestion based on the most recent completed session
 * for an exercise. Suggests a conservative weight bump when all working sets hit >= 8 reps at
 * a consistent load, or +1 rep when still building reps or doing bodyweight work.
 */
export function suggestProgressiveOverload(
  exerciseName: string,
  sessions: Session[],
  equipment = ''
): OverloadSuggestion | null {
  const lastExercise = latestExercise(exerciseName, sessions);
  if (!lastExercise || isTimedExercise(lastExercise)) return null;

  const doneSets = lastExercise.sets.filter(s => s.done && s.reps > 0);
  if (doneSets.length < 2) return null;

  const topWeight = Math.max(...doneSets.map(s => s.weight));
  const minReps = Math.min(...doneSets.map(s => s.reps));
  const avgReps = Math.round(doneSets.reduce((sum, s) => sum + s.reps, 0) / doneSets.length);

  if (topWeight <= 0) {
    return {
      kind: 'reps',
      suggestedWeightKg: 0,
      suggestedReps: Math.min(500, avgReps + 1),
      lastWeightKg: 0,
      lastReps: avgReps,
      headline: `Try ${avgReps + 1} reps per set`,
      detail: `You completed ${doneSets.length} sets averaging ${avgReps} reps last time.`,
    };
  }

  const allAtTop = doneSets.every(s => Math.abs(s.weight - topWeight) < 0.01);
  if (allAtTop && minReps >= 8) {
    const isHeavyCompound = /barbell|machine|cable/i.test(equipment) || /squat|deadlift|press|row|thrust|leg/i.test(exerciseName);
    const incrementKg = isHeavyCompound ? 2.5 : 1.25;
    const nextWeight = Math.round((topWeight + incrementKg) * 4) / 4;
    return {
      kind: 'weight',
      suggestedWeightKg: nextWeight,
      suggestedReps: Math.max(8, minReps),
      lastWeightKg: topWeight,
      lastReps: minReps,
      headline: `Ready for +${incrementKg} kg`,
      detail: `Hit ${doneSets.length}×${minReps} cleanly last session.`,
    };
  }

  return {
    kind: 'reps',
    suggestedWeightKg: topWeight,
    suggestedReps: Math.min(500, avgReps + 1),
    lastWeightKg: topWeight,
    lastReps: avgReps,
    headline: `Push for ${avgReps + 1} reps`,
    detail: `Keep weight steady and add 1 rep per set before increasing load.`,
  };
}

export type AchievementTierName = 'Locked' | 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export type TieredAchievement = {
  id: string;
  name: string;
  detail: string;
  current: number;
  nextTarget: number;
  tier: AchievementTierName;
  tierIndex: number; // 0..4
  progress: number; // 0..1
  unit: string;
};

const tierNames: AchievementTierName[] = ['Locked', 'Bronze', 'Silver', 'Gold', 'Platinum'];

function buildMilestone(
  id: string,
  name: string,
  detail: string,
  current: number,
  thresholds: [number, number, number, number],
  unit: string
): TieredAchievement {
  let tierIndex = 0;
  for (let i = 0; i < thresholds.length; i++) {
    if (current >= thresholds[i]) tierIndex = i + 1;
  }
  const nextTarget = thresholds[Math.min(tierIndex, thresholds.length - 1)];
  const prevTarget = tierIndex === 0 ? 0 : thresholds[tierIndex - 1];
  const progress =
    tierIndex >= thresholds.length
      ? 1
      : Math.max(0, Math.min(1, (current - prevTarget) / Math.max(1, nextTarget - prevTarget)));

  return {
    id,
    name,
    detail,
    current,
    nextTarget,
    tier: tierNames[tierIndex],
    tierIndex,
    progress,
    unit,
  };
}

export function computeTieredAchievements(
  sessions: Session[],
  stepsByDate: Record<string, number>,
  stepGoal: number,
  muscleLookup: Record<string, string[]>,
  now = new Date()
): TieredAchievement[] {
  const totalSessions = sessions.length;
  const totalVolume = sessions.reduce((n, s) => n + volume(s), 0);
  const stepGoalDays = Object.values(stepsByDate).filter(s => s >= stepGoal).length;
  const totalSteps = Object.values(stepsByDate).reduce((n, s) => n + s, 0);
  const uniqueExercises = new Set(sessions.flatMap(s => s.exercises.map(e => e.name))).size;
  const weightedExercisesWithPR = new Set(
    sessions.flatMap(s =>
      s.exercises.filter(e => e.sets.some(st => st.done && st.weight > 0)).map(e => e.name)
    )
  ).size;

  const weekMap = computeMuscleHeatmap(sessions, muscleLookup, 7, now);
  const activeMusclesThisWeek = Object.values(weekMap).filter(m => m.sets > 0).length;

  // Best workouts in any single Monday-aligned week
  const sessionsPerWeek: Record<string, number> = {};
  for (const s of sessions) {
    if (s.date > dateKey(now)) continue;
    const [y, m, d] = s.date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const mon = new Date(y, m - 1, d - ((dt.getDay() + 6) % 7));
    const wk = dateKey(mon);
    sessionsPerWeek[wk] = (sessionsPerWeek[wk] ?? 0) + 1;
  }
  const peakWeekSessions = Math.max(0, ...Object.values(sessionsPerWeek));

  return [
    buildMilestone('iron-habit', 'Iron habit', 'Complete workouts over time', totalSessions, [1, 10, 30, 100], 'workouts'),
    buildMilestone('tonnage-club', 'Tonnage club', 'Total lifted volume', Math.round(totalVolume), [5000, 25000, 100000, 500000], 'kg'),
    buildMilestone('daily-stride', 'Daily stride', `Hit ${stepGoal.toLocaleString()} steps in a day`, stepGoalDays, [1, 7, 30, 100], 'days'),
    buildMilestone('pr-hunter', 'PR hunter', 'Track weighted personal records', weightedExercisesWithPR, [1, 5, 15, 35], 'lifts'),
    buildMilestone('explorer', 'Movement explorer', 'Train distinct exercises', uniqueExercises, [5, 15, 35, 60], 'moves'),
    buildMilestone('weekly-warrior', 'Weekly warrior', 'Most sessions in one week', peakWeekSessions, [2, 3, 5, 6], 'in 1 wk'),
    buildMilestone('consistent-mover', 'Lifetime stride', 'Cumulative steps recorded', totalSteps, [25000, 100000, 350000, 1000000], 'steps'),
    buildMilestone('complete-athlete', 'Complete athlete', 'Muscle groups hit this week', activeMusclesThisWeek, [2, 4, 6, 8], 'muscles'),
  ];
}

export type WeeklyRecapSummary = {
  rangeLabel: string;
  workoutsCount: number;
  totalSets: number;
  volumeKg: number;
  volumeDeltaKg: number;
  totalSteps: number;
  stepGoalDays: number;
  topMuscle: string | null;
  topMuscleSets: number;
  prsCount: number;
  consistencyPct: number;
};

export function computeWeeklyRecap(
  sessions: Session[],
  stepsByDate: Record<string, number>,
  stepGoal: number,
  plannedTrainingDays: number,
  muscleLookup: Record<string, string[]>,
  now = new Date()
): WeeklyRecapSummary {
  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const prevEndDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
  const prevStartDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);

  const startKey = dateKey(startDate);
  const endKey = dateKey(endDate);
  const prevStartKey = dateKey(prevStartDate);
  const prevEndKey = dateKey(prevEndDate);

  const thisWeek = sessions.filter(s => s.date >= startKey && s.date <= endKey);
  const prevWeek = sessions.filter(s => s.date >= prevStartKey && s.date <= prevEndKey);
  const beforeThisWeek = sessions.filter(s => s.date < startKey);

  const volumeKg = thisWeek.reduce((n, s) => n + volume(s), 0);
  const prevVolumeKg = prevWeek.reduce((n, s) => n + volume(s), 0);
  const totalSets = thisWeek.reduce(
    (n, s) => n + s.exercises.reduce((es, e) => es + e.sets.filter(st => st.done).length, 0),
    0
  );

  let totalSteps = 0;
  let stepGoalDays = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const st = stepsByDate[dateKey(d)] ?? 0;
    totalSteps += st;
    if (st >= stepGoal) stepGoalDays++;
  }

  const heatmap = computeMuscleHeatmap(sessions, muscleLookup, 7, now);
  const sortedMuscles = Object.values(heatmap).sort((a, b) => b.sets - a.sets);
  const top = sortedMuscles[0]?.sets > 0 ? sortedMuscles[0] : null;

  let prsCount = 0;
  const rollingPrior = [...beforeThisWeek];
  for (const s of [...thisWeek].sort((a, b) => a.date.localeCompare(b.date))) {
    prsCount += detectSessionPRs(s, rollingPrior).length;
    rollingPrior.push(s);
  }

  const targetDays = Math.max(1, plannedTrainingDays);
  const consistencyPct = Math.min(100, Math.round((thisWeek.length / targetDays) * 100));

  const fmt = (d: Date) => d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
  return {
    rangeLabel: `${fmt(startDate)} – ${fmt(endDate)}`,
    workoutsCount: thisWeek.length,
    totalSets,
    volumeKg,
    volumeDeltaKg: volumeKg - prevVolumeKg,
    totalSteps,
    stepGoalDays,
    topMuscle: top?.label ?? null,
    topMuscleSets: top?.sets ?? 0,
    prsCount,
    consistencyPct,
  };
}

/**
 * Counts consecutive Monday-aligned weeks where the user completed at least
 * `plannedDaysPerWeek` sessions (protects scheduled rest days from breaking streaks).
 */
export function computeWeeklyConsistencyStreak(
  sessions: Session[],
  plannedDaysPerWeek: number,
  now = new Date()
): number {
  const target = Math.max(1, plannedDaysPerWeek);
  const countsByMonday: Record<string, number> = {};
  for (const s of sessions) {
    if (s.date > dateKey(now)) continue;
    const [y, m, d] = s.date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const mon = new Date(y, m - 1, d - ((dt.getDay() + 6) % 7));
    const wk = dateKey(mon);
    countsByMonday[wk] = (countsByMonday[wk] ?? 0) + 1;
  }

  const todayDayIdx = (now.getDay() + 6) % 7;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayDayIdx);
  let streak = 0;

  // If the current week has already hit target, count it; otherwise start checking from last week.
  const curKey = dateKey(cursor);
  if ((countsByMonday[curKey] ?? 0) >= target) {
    streak = 1;
  }
  cursor.setDate(cursor.getDate() - 7);

  for (let i = 0; i < 260; i++) {
    const wk = dateKey(cursor);
    if ((countsByMonday[wk] ?? 0) >= target) {
      streak++;
      cursor.setDate(cursor.getDate() - 7);
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Suggests a gentle backup reminder when the user has logged >= 3 sessions and
 * either never exported a backup or last exported >= 14 days ago.
 */
export function needsBackupReminder(
  sessionsCount: number,
  lastBackupAt: string | undefined,
  now = new Date()
): boolean {
  if (sessionsCount < 3) return false;
  if (!lastBackupAt) return true;
  const [y, m, d] = lastBackupAt.split('-').map(Number);
  const lastMs = new Date(y, m - 1, d).getTime();
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (!Number.isFinite(lastMs)) return true;
  const diffDays = Math.floor((todayMs - lastMs) / 86400000);
  return diffDays >= 14;
}

export type CycleStatus = {
  currentWeek: number;
  totalWeeks: 4 | 8 | 12;
  phase: 'Build' | 'Peak' | 'Deload' | 'Complete';
  isDeload: boolean;
  guidance: string;
};

/**
 * Evaluates where the user is in a 4-, 8-, or 12-week progression & deload block.
 */
export function getCycleStatus(cycle: ProgressionCycle | undefined, now = new Date()): CycleStatus | null {
  if (!cycle) return null;
  const [y, m, d] = cycle.startDate.split('-').map(Number);
  const startMs = new Date(y, m - 1, d).getTime();
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (!Number.isFinite(startMs)) return null;
  const elapsedDays = Math.max(0, Math.floor((todayMs - startMs) / 86400000));
  const rawWeek = Math.floor(elapsedDays / 7) + 1;

  if (rawWeek > cycle.weeks) {
    return {
      currentWeek: cycle.weeks,
      totalWeeks: cycle.weeks,
      phase: 'Complete',
      isDeload: false,
      guidance: 'Block complete! Start a fresh progression cycle or keep cruising.',
    };
  }

  if (cycle.deloadWeek && rawWeek === cycle.weeks) {
    return {
      currentWeek: rawWeek,
      totalWeeks: cycle.weeks,
      phase: 'Deload',
      isDeload: true,
      guidance: 'Deload week: use ~65% normal weight or 2 crisp sets per move to recover stronger.',
    };
  }

  const peakWeek = cycle.deloadWeek ? cycle.weeks - 1 : cycle.weeks;
  if (rawWeek === peakWeek) {
    return {
      currentWeek: rawWeek,
      totalWeeks: cycle.weeks,
      phase: 'Peak',
      isDeload: false,
      guidance: 'Peak week: push for clean PRs or top-end reps before recovery.',
    };
  }

  return {
    currentWeek: rawWeek,
    totalWeeks: cycle.weeks,
    phase: 'Build',
    isDeload: false,
    guidance: 'Build phase: focus on steady form and small weekly weight or rep bumps.',
  };
}
