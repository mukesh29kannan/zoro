import catalogData from './exercise-catalog.json';

export type ExerciseGuide = {
  id: string;
  muscles: string[];
  equipment: string;
  environments?: string[];
  instructions: string[];
  images: string[];
};

export const exerciseCatalog: Record<string, ExerciseGuide> = catalogData as Record<string, ExerciseGuide>;
