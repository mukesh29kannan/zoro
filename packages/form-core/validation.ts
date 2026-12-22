import { exerciseNames } from './exercise-names.ts';
import type { CustomExercise } from './training.ts';

export function isCustomExercise(value: unknown): value is CustomExercise {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const c = value as CustomExercise;
  const text = (value: unknown, limit: number) => typeof value === 'string' && !!value.trim() && value.length <= limit;
  return text(c.name, 80) && !Object.getOwnPropertyNames(Object.prototype).some(key => key.toLocaleLowerCase() === c.name.toLocaleLowerCase()) && c.name === c.name.trim() && !exerciseNames.some(name => name.toLocaleLowerCase() === c.name.toLocaleLowerCase()) &&
    Array.isArray(c.muscles) && c.muscles.length > 0 && c.muscles.length <= 5 && c.muscles.every(m => text(m, 40)) &&
    text(c.equipment, 50) && (c.environments === undefined || (Array.isArray(c.environments) && c.environments.length > 0 && c.environments.every(e => e === 'home' || e === 'gym'))) &&
    (c.instructions === undefined || (Array.isArray(c.instructions) && c.instructions.length <= 30 && c.instructions.every(line => text(line, 500))));
}
