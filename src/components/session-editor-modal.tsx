'use client';

import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { dateKey, type Session, type SetTag } from '@/lib/training';
import { displayToKg, kgToDisplay, type WeightUnit } from '@/lib/units';
import Sheet from './sheet';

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
      sets.push({ weight: last.weight, reps: last.reps, done: true });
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
        .map(ex => ({
          ...ex,
          note: ex.note?.trim() || undefined,
          sets: ex.sets.filter(s => s.reps > 0).map(s => ({ ...s, done: true })),
        }))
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
            <input
              type="date"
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
              <div key={setIdx} className="editor-set-row">
                <button
                  type="button"
                  className={`set-tag-btn ${s.tag ?? ''}`}
                  title="Click to cycle Normal / Drop / Failure tag"
                  onClick={() => cycleTag(exIdx, setIdx)}
                >
                  {s.tag === 'drop' ? 'D' : s.tag === 'failure' ? 'F' : setIdx + 1}
                </button>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="2000"
                  aria-label={`${ex.name} set ${setIdx + 1} weight (${unit})`}
                  value={Number(kgToDisplay(s.weight, unit).toFixed(1))}
                  onChange={e =>
                    updateSet(
                      exIdx,
                      setIdx,
                      'weight',
                      Math.max(0, Math.min(2000, Number(displayToKg(Number(e.target.value) || 0, unit).toFixed(2))))
                    )
                  }
                />
                <input
                  type="number"
                  min="1"
                  max="500"
                  aria-label={`${ex.name} set ${setIdx + 1} reps`}
                  value={s.reps}
                  onChange={e =>
                    updateSet(exIdx, setIdx, 'reps', Math.max(1, Math.min(500, Math.floor(Number(e.target.value) || 1))))
                  }
                />
                <button
                  type="button"
                  className="icon-btn-tiny"
                  disabled={ex.sets.length <= 1}
                  aria-label="Remove set"
                  onClick={() => removeSet(exIdx, setIdx)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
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
