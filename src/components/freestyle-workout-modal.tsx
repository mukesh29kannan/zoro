'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CustomExercise } from '@/lib/training';
import { ExerciseGallery } from './exercise-library';
import Sheet from './sheet';

type Props = {
  customExercises: CustomExercise[];
  onViewExercise: (name: string) => void;
  onStart: (sessionName: string, exercises: string[]) => void;
  onClose: () => void;
};

export default function FreestyleWorkoutModal({
  customExercises,
  onViewExercise,
  onStart,
  onClose,
}: Props) {
  const [title, setTitle] = useState('Freestyle workout');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');

  function toggle(name: string) {
    setError('');
    setSelected(prev => {
      if (prev.includes(name)) return prev.filter(n => n !== name);
      if (prev.length >= 12) {
        setError('Keep freestyle sessions to 12 exercises or fewer.');
        return prev;
      }
      return [...prev, name];
    });
  }

  function handleStart() {
    if (!title.trim()) {
      setError('Give your workout a name.');
      return;
    }
    if (selected.length === 0) {
      setError('Pick at least one exercise to begin.');
      return;
    }
    onStart(title.trim(), selected);
    onClose();
  }

  return (
    <Sheet title="Freestyle workout" wide onClose={onClose}>
      <div className="premium-stack">
        <div className="eyebrow">TRAIN OFF-SCHEDULE</div>
        <h2 className="premium-h2">Freestyle workout</h2>
        {error && <p className="error">{error}</p>}

        <label className="premium-field">
          <span>Session name</span>
          <input
            type="text"
            maxLength={60}
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Arms & Core, Quick Pump"
          />
        </label>

        {selected.length > 0 && (
          <div className="freestyle-selected-bar">
            <span>{selected.length} exercise{selected.length === 1 ? '' : 's'} picked</span>
            <button type="button" className="primary" onClick={handleStart}>
              Start session <ArrowRight size={16} />
            </button>
          </div>
        )}

        <ExerciseGallery
          customExercises={customExercises}
          selected={selected}
          onToggle={toggle}
          onView={onViewExercise}
        />
      </div>
    </Sheet>
  );
}
