'use client';

import DateInput from './date-input';

import { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { dateKey, type Session, type SetLog, type SetTag } from '@/lib/training';
import { displayToKg, kgToDisplay, type WeightUnit } from '@/lib/units';
import Sheet from './sheet';
import { isTimedExercise, setSeconds } from '../../packages/form-core/exercise-metrics';

type Props = {
  session: Session;
  unit: WeightUnit;
  onSave: (updated: Session) => void;
  onDelete: (sessionId: string) => void;
  onClose: () => void;
};

const tagOrder: (SetTag | undefined)[] = [undefined, 'drop', 'failure'];

export default function SessionEditorModal({ session, unit, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<Session>(() => structuredClone(session));
  const [confirmDelete, setConfirmDelete] = useState(false);

  function updateSet(exIdx: number, setIdx: number, field: 'weight' | 'reps', value: number) {
    setDraft(prev => {
      const next = structuredClone(prev);
      next.exercises[exIdx].sets[setIdx][field] = value;
      if (field === 'reps' && isTimedExercise(next.exercises[exIdx])) next.exercises[exIdx].sets[setIdx].durationSec = value;
      return next;
    });
  }

  function cycleTag(exIdx: number, setIdx: number) {
    setDraft(prev => {
      const next = structuredClone(prev);
      const cur = next.exercises[exIdx].sets[setIdx].tag;
      const idx = tagOrder.indexOf(cur === 'normal' ? undefined : cur);
      next.exercises[exIdx].sets[setIdx].tag = tagOrder[(idx + 1) % tagOrder.length];
      return next;
    });
  }

  function addSet(exIdx: number) {
    setDraft(prev => {
      const next = structuredClone(prev);
      const sets = next.exercises[exIdx].sets;
      const last = sets[sets.length - 1] ?? { weight: 0, reps: 10, done: true };
      sets.push({ ...last, tag: undefined, done: true });
      return next;
    });
  }

  function removeSet(exIdx: number, setIdx: number) {
    setDraft(prev => {
      const next = structuredClone(prev);
      if (next.exercises[exIdx].sets.length <= 1) return prev;
      next.exercises[exIdx].sets.splice(setIdx, 1);
      return next;
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned: Session = {
      ...draft,
      note: draft.note?.trim() || undefined,
      exercises: draft.exercises
        .map(ex => {
          const timed = isTimedExercise(ex);
          return {
            ...ex,
            note: ex.note?.trim() || undefined,
            sets: ex.sets
              .filter(s => (timed ? setSeconds(s) : s.reps) > 0)
              .map(s => timed
                ? { ...s, reps: setSeconds(s), durationSec: setSeconds(s), done: true }
                : { ...s, done: true }),
          };
        })
        .filter(ex => ex.sets.length > 0),
    };
    if (cleaned.exercises.length === 0) return;
    onSave(cleaned);
    onClose();
  }

  return (
    <Sheet title={`Edit ${session.name}`} wide onClose={onClose}>
      <form className="premium-stack" onSubmit={handleSave}>
        <div className="eyebrow">HISTORY EDITOR</div>
        <h2 className="premium-h2">{draft.name}</h2>

        <div className="editor-meta-grid">
          <label className="premium-field">
            <span>Session date</span>
            <DateInput
              required
              max={dateKey()}
              value={draft.date}
              onChange={e => setDraft(d => ({ ...d, date: e.target.value }))}
            />
          </label>
          <label className="premium-field">
            <span>Session note</span>
            <input
              type="text"
              maxLength={240}
              placeholder="How did the session feel?"
              value={draft.note ?? ''}
              onChange={e => setDraft(d => ({ ...d, note: e.target.value }))}
            />
          </label>
        </div>

        {draft.exercises.map((ex, exIdx) => (
          <div key={`${ex.name}-${exIdx}`} className="editor-exercise-box">
            <div className="editor-ex-head">
              <strong>{ex.name}</strong>
              <button type="button" className="rest-mini-btn" onClick={() => addSet(exIdx)}>
                <Plus size={12} /> Add set
              </button>
            </div>
            <input
              type="text"
              className="ex-note-input"
              maxLength={180}
              placeholder="Exercise note (e.g. pause reps, grip width)"
              value={ex.note ?? ''}
              onChange={e =>
                setDraft(prev => {
                  const next = structuredClone(prev);
                  next.exercises[exIdx].note = e.target.value;
                  return next;
                })
              }
            />
            {ex.sets.map((s, setIdx) => (
              <WebEditorSetRow
                key={`${ex.name}-${setIdx}-${unit}`}
                exerciseName={ex.name}
                index={setIdx}
                set={s}
                timed={isTimedExercise(ex)}
                unit={unit}
                canRemove={ex.sets.length > 1}
                onCycleTag={() => cycleTag(exIdx, setIdx)}
                onWeightKgChange={kg => updateSet(exIdx, setIdx, 'weight', kg)}
                onRepsChange={reps => updateSet(exIdx, setIdx, 'reps', reps)}
                onRemove={() => removeSet(exIdx, setIdx)}
              />
            ))}
          </div>
        ))}

        <div className="editor-footer-actions">
          {confirmDelete ? (
            <button
              type="button"
              className="danger-btn"
              onClick={() => {
                onDelete(session.id);
                onClose();
              }}
            >
              Confirm delete session
            </button>
          ) : (
            <button type="button" className="secondary" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} /> Delete session
            </button>
          )}
          <button type="submit" className="primary">
            Save changes <Check size={17} />
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function WebEditorSetRow({
  exerciseName,
  index,
  set,
  timed,
  unit,
  canRemove,
  onCycleTag,
  onWeightKgChange,
  onRepsChange,
  onRemove,
}: {
  exerciseName: string;
  index: number;
  set: SetLog;
  timed: boolean;
  unit: WeightUnit;
  canRemove: boolean;
  onCycleTag: () => void;
  onWeightKgChange: (kg: number) => void;
  onRepsChange: (reps: number) => void;
  onRemove: () => void;
}) {
  const [weightText, setWeightText] = useState(String(kgToDisplay(set.weight, unit)));
  const [repsText, setRepsText] = useState(String(timed ? setSeconds(set) : set.reps));
  const [wFocus, setWFocus] = useState(false);
  const [rFocus, setRFocus] = useState(false);

  useEffect(() => {
    if (!wFocus) setWeightText(String(kgToDisplay(set.weight, unit)));
  }, [set.weight, unit, wFocus]);

  useEffect(() => {
    if (!rFocus) setRepsText(String(timed ? setSeconds(set) : set.reps));
  }, [set.reps, set.durationSec, timed, rFocus]);

  return (
    <div className="editor-set-row">
      <button
        type="button"
        className={`set-tag-btn ${set.tag ?? ''}`}
        title="Click to cycle Normal / Drop / Failure tag"
        onClick={onCycleTag}
      >
        {set.tag === 'drop' ? 'D' : set.tag === 'failure' ? 'F' : index + 1}
      </button>
      <input
        type="number"
        step="any"
        min="0"
        max="2000"
        aria-label={`${exerciseName} set ${index + 1} weight (${unit})`}
        value={weightText}
        onFocus={e => {
          setWFocus(true);
          e.currentTarget.select();
        }}
        onChange={e => {
          const val = e.target.value;
          setWeightText(val);
          const parsed = Number(val);
          if (val.trim() === '') {
            onWeightKgChange(0);
          } else if (Number.isFinite(parsed)) {
            onWeightKgChange(Math.max(0, Math.min(2000, Number(displayToKg(parsed, unit).toFixed(2)))));
          }
        }}
        onBlur={() => {
          setWFocus(false);
          setWeightText(String(kgToDisplay(set.weight, unit)));
        }}
      />
      <input
        type="number"
        min="1"
        max={timed ? 3600 : 500}
        aria-label={`${exerciseName} set ${index + 1} ${timed ? 'seconds' : 'reps'}`}
        value={repsText}
        onFocus={e => {
          setRFocus(true);
          e.currentTarget.select();
        }}
        onChange={e => {
          const val = e.target.value;
          setRepsText(val);
          const parsed = Number(val);
          if (Number.isFinite(parsed) && parsed >= 1) {
            onRepsChange(Math.max(1, Math.min(timed ? 3600 : 500, Math.floor(parsed))));
          }
        }}
        onBlur={() => {
          setRFocus(false);
          setRepsText(String(timed ? setSeconds(set) : set.reps));
        }}
      />
      <button
        type="button"
        className="icon-btn-tiny"
        disabled={!canRemove}
        aria-label="Remove set"
        onClick={onRemove}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}
