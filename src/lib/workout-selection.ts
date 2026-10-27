import { createDraft, plans, warmupsFor, type Draft, type Session } from './training.ts';

// Substitutions stay within a movement group and use existing illustrated guides.
export const substitutionGroups = [
  ['Back squat', 'Goblet squat', 'Leg press', 'Leg extension'],
  ['Hip thrust', 'Romanian deadlift'],
  ['Leg curl', 'Seated leg curl'],
  ['Seated calf raise', 'Standing calf raise'],
  ['Bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Cable fly'],
  ['Shoulder press', 'Seated dumbbell press'],
  ['Lat pulldown', 'Close-grip lat pulldown'],
  ['Seated cable row', 'Chest-supported row', 'One-arm dumbbell row'],
  ['Dumbbell curl', 'Incline dumbbell curl', 'Hammer curl'],
  ['Lateral raise', 'Seated lateral raise', 'Face pull'],
  ['Triceps pushdown', 'Rope triceps pushdown'],
];
export function alternativesFor(name: string, selected: string[]) {
  return (substitutionGroups.find(group => group.includes(name)) ?? [name]).filter(option => option === name || !selected.includes(option));
}
export function createSelectedDraft(name: string, exercises: string[], sessions: Session[], date = new Date()): Draft {
  const allowed = new Set([...Object.values(plans).flatMap(p => p.exercises), ...substitutionGroups.flat()]);
  if (!plans[name] || exercises.length !== 5 || new Set(exercises).size !== 5 || exercises.some(e => !allowed.has(e))) throw new Error('Choose five different supported exercises.');
  const draft = createDraft(name, sessions, date);
  return { ...draft, warmups: warmupsFor(name, exercises[0]), exercises: exercises.map(exerciseName => {
    const previous = [...sessions].reverse().flatMap(s => s.exercises).find(e => e.name === exerciseName);
    return { name: exerciseName, sets: Array.from({ length: 3 }, (_, i) => ({ weight: previous?.sets[i]?.weight ?? 0, reps: previous?.sets[i]?.reps ?? 10, done: false })) };
  }) };
}
