import type { Session } from './training.ts';
import { exerciseNames } from './exercise-names.ts';
import { profileFacts, type Profile } from './profile.ts';

export { exerciseNames } from './exercise-names.ts';

export type ProgramDay = { name: string; exercises: string[] };
export type Program = { id: string; name: string; description: string; days: (ProgramDay | null)[]; custom?: boolean };
export type Answers = {
  experience: 'new' | 'some' | 'experienced';
  days: number;
  goal: 'strength' | 'muscle' | 'general';
  equipment: 'gym' | 'dumbbells' | 'bodyweight';
};
export type Preferences = { programId: string; customPrograms: Program[]; answers?: Answers };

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

export function isProgram(value: unknown): value is Program {
  if (!value || typeof value !== 'object') return false;
  const p = value as Program;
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
          d.exercises.every(n => exerciseNames.includes(n)))
    )
  );
}

export function isPreferences(value: unknown): value is Preferences {
  if (!value || typeof value !== 'object') return false;
  const p = value as Preferences;
  const a = p.answers;
  return (
    Array.isArray(p.customPrograms) &&
    p.customPrograms.every(isProgram) &&
    new Set(p.customPrograms.map(c => c.id)).size === p.customPrograms.length &&
    [...programs, ...p.customPrograms].some(c => c.id === p.programId) &&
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

export function exerciseInsights(name: string, sessions: Session[]) {
  const history = sessions
    .map((s, index) => {
      const sets = s.exercises
        .filter(e => e.name === name)
        .flatMap(e => e.sets)
        .filter(st => st.done);
      return {
        id: s.id,
        index,
        date: s.date,
        sets: sets.length,
        volume: sets.reduce((n, st) => n + st.weight * st.reps, 0),
        best: Math.max(0, ...sets.map(st => st.weight)),
        reps: sets.reduce((n, st) => n + st.reps, 0),
      };
    })
    .filter(s => s.sets > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index);

  return {
    history,
    sessions: history.length,
    sets: history.reduce((n, s) => n + s.sets, 0),
    volume: history.reduce((n, s) => n + s.volume, 0),
    best: Math.max(0, ...history.map(s => s.best)),
    change: history.length > 1 ? history[history.length - 1].best - history[0].best : null,
  };
}
