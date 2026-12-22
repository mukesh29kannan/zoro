'use client';
import catalogData from '@/lib/exercise-catalog.json';

export type Guide = {
  id: string;
  muscles: string[];
  equipment: string;
  environments?: string[];
  instructions: string[];
  images: string[];
};
export const exerciseCatalog: Record<string, Guide> = catalogData;


export function ExercisePhotos({ name, compact = false }: { name: string; compact?: boolean }) {
  const guide = exerciseCatalog[name];
  if (!guide || guide.images.length === 0) {
    return (
      <div className="photo-unavailable">
        Technique photos are not available for this saved exercise.
      </div>
    );
  }
  return (
    <div className={compact ? 'exercise-thumbnail' : 'exercise-photos'}>
      {(compact ? guide.images.slice(0, 1) : guide.images).map((src, i) => (
        <figure key={src}>
          {/* Local, licensed photography: preserve the full frame so limbs and equipment stay visible. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={`${name} demonstration, position ${i + 1}`}
            width="850"
            height="567"
            loading="lazy"
          />
          {!compact && (
            <figcaption>
              <span>0{i + 1}</span> {i === 0 ? 'Set up' : 'Movement position'}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );
}
