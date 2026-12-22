'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { exerciseNames } from '@/lib/exercise-names';
import type { CustomExercise } from '@/lib/training';
import { isCustomExercise } from '../../packages/form-core/validation';
import Sheet from './sheet';

type Props = {
  existingCustom: CustomExercise[];
  onCreate: (exercise: CustomExercise) => void;
  onClose: () => void;
};

const muscleChoices = [
  'chest',
  'shoulders',
  'lats',
  'middle back',
  'lower back',
  'biceps',
  'triceps',
  'forearms',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'abdominals',
];

const equipmentChoices = ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebells', 'bands', 'bodyweight'];

export default function CustomExerciseModal({ existingCustom, onCreate, onClose }: Props) {
  const [name, setName] = useState('');
  const [muscles, setMuscles] = useState<string[]>(['chest']);
  const [equipment, setEquipment] = useState('dumbbell');
  const [homeFriendly, setHomeFriendly] = useState(true);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  function toggleMuscle(m: string) {
    setMuscles(prev => {
      if (prev.includes(m)) {
        return prev.length > 1 ? prev.filter(x => x !== m) : prev;
      }
      return prev.length < 3 ? [...prev, m] : prev;
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 80) {
      setError('Enter an exercise name (1–80 characters).');
      return;
    }
    const allNames = [...exerciseNames, ...existingCustom.map(c => c.name)].map(n => n.toLowerCase());
    if (allNames.includes(trimmed.toLowerCase())) {
      setError('An exercise with this name already exists.');
      return;
    }
    const lines = notes
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
    const exercise: CustomExercise = {
      name: trimmed,
      muscles,
      equipment,
      environments: homeFriendly ? ['home', 'gym'] : ['gym'],
      ...(lines.length > 0 ? { instructions: lines } : {}),
    };
    if (!isCustomExercise(exercise)) {
      setError('Choose another name and keep instructions to 30 lines of 500 characters each.');
      return;
    }
    onCreate(exercise);
    onClose();
  }

  return (
    <Sheet title="Create custom exercise" onClose={onClose}>
      <form className="premium-stack" onSubmit={submit}>
        <div className="eyebrow">CUSTOM MOVEMENT</div>
        <h2 className="premium-h2">New exercise</h2>
        {error && <p className="error">{error}</p>}

        <label className="premium-field">
          <span>Exercise name</span>
          <input
            autoFocus
            type="text"
            maxLength={80}
            placeholder="e.g. Landmine Press, Bulgarian Split Squat"
            value={name}
            onChange={e => {
              setName(e.target.value);
              setError('');
            }}
          />
        </label>

        <div className="premium-field">
          <span>Target muscles (up to 3)</span>
          <div className="chip-row">
            {muscleChoices.map(m => (
              <button
                type="button"
                key={m}
                className={`chip-btn small ${muscles.includes(m) ? 'active' : ''}`}
                onClick={() => toggleMuscle(m)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="premium-field">
          <span>Equipment</span>
          <div className="chip-row">
            {equipmentChoices.map(eq => (
              <button
                type="button"
                key={eq}
                className={`chip-btn small ${equipment === eq ? 'active' : ''}`}
                onClick={() => setEquipment(eq)}
              >
                {eq}
              </button>
            ))}
          </div>
        </div>

        <label className="toggle-row">
          <div>
            <b>Home-friendly</b>
            <small>Include this exercise when filtering for home workouts.</small>
          </div>
          <input
            type="checkbox"
            checked={homeFriendly}
            onChange={e => setHomeFriendly(e.target.checked)}
          />
        </label>

        <label className="premium-field">
          <span>Form cues / notes (optional, one per line)</span>
          <textarea
            rows={3}
            placeholder="Keep ribs stacked over hips..."
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
        </label>

        <button type="submit" className="primary full-width">
          Save custom exercise <Check size={17} />
        </button>
      </form>
    </Sheet>
  );
}
