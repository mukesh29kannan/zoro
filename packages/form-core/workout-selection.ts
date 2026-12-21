import { createDraft, plans, warmupsFor, type Draft, type Session } from './training.ts';
import { exerciseNames, homeExerciseNames } from './exercise-names.ts';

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

export function alternativesFor(name: string, selected: string[]): string[] {
  return (substitutionGroups.find(group => group.includes(name)) ?? [name]).filter(
    option => option === name || !selected.includes(option)
  );
}

export function createSelectedDraft(
  name: string,
  exercises: string[],
  sessions: Session[],
  date = new Date(),
  custom = false,
  extraAllowedNames: string[] = []
): Draft {
  const allowed = new Set([
    ...Object.values(plans).flatMap(p => p.exercises),
    ...substitutionGroups.flat(),
    ...extraAllowedNames,
  ]);
  const allCustomAllowed = new Set([...exerciseNames, ...extraAllowedNames]);
  if (
    (!custom && (!Object.prototype.hasOwnProperty.call(plans, name) || exercises.length !== 5)) ||
    !name.trim() ||
    exercises.length < 1 ||
    exercises.length > 12 ||
    new Set(exercises).size !== exercises.length ||
    exercises.some(e => (custom ? !allCustomAllowed.has(e) : !allowed.has(e)))
  ) {
    throw new Error('Choose different supported exercises.');
  }
  const draft: Draft = custom
    ? { name, exercises: [], activeIndex: 0, startedAt: new Date().toISOString() }
    : createDraft(name, sessions, date);
  return {
    ...draft,
    warmups: warmupsFor(name, exercises[0], exercises.every(n => homeExerciseNames.includes(n))),
    exercises: exercises.map(exerciseName => {
      const previous = [...sessions]
        .reverse()
        .flatMap(s => s.exercises)
        .find(e => e.name === exerciseName);
      return {
        name: exerciseName,
        sets: Array.from({ length: 3 }, (_, i) => ({
          weight: previous?.sets[i]?.weight ?? 0,
          reps: previous?.sets[i]?.reps ?? 10,
          done: false,
        })),
      };
    }),
  };
}
