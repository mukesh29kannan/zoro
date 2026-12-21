'use client';

import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  Info,
  List,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { suggestProgressiveOverload } from '@/lib/coaching';
import { homeExerciseNames } from '@/lib/exercise-names';
import catalogData from '@/lib/exercise-catalog.json';
import { estimated1RM, exerciseRecords } from '@/lib/records';
import {
  volume,
  warmupsFor,
  type CustomExercise,
  type Draft,
  type Session,
  type SetLog,
  type SetTag,
} from '@/lib/training';
import {
  defaultSettings,
  displayToKg,
  formatVolume,
  formatWeight,
  kgToDisplay,
  type AppSettings,
} from '@/lib/units';
import PlateCalculatorModal from './plate-calculator-modal';
import RestTimerBar from './rest-timer-bar';
import WorkoutEncouragement from './workout-encouragement';

export type Guide = {
  id: string;
  muscles: string[];
  equipment: string;
  environments?: string[];
  instructions: string[];
  images: string[];
};
export const exerciseCatalog: Record<string, Guide> = catalogData;

const tagCycle: (SetTag | undefined)[] = [undefined, 'drop', 'failure'];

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

export default function WorkoutSession({
  draft: savedDraft,
  sessions,
  customExercises = [],
  settings = defaultSettings,
  exerciseNotes,
  initialView,
  onChange,
  onClose,
  onFinish,
  userName,
}: {
  draft: Draft;
  sessions: Session[];
  customExercises?: CustomExercise[];
  settings?: AppSettings;
  exerciseNotes?: Record<string, string>;
  userName?: string;
  initialView: 'single' | 'all';
  onChange: (draft: Draft) => void;
  onClose: () => void;
  onFinish: () => void;
}) {
  const unit = settings.weightUnit;
  const draft: Draft = {
    ...savedDraft,
    warmups:
      savedDraft.warmups ??
      warmupsFor(
        savedDraft.name,
        savedDraft.exercises[0]?.name ?? 'Bench press',
        savedDraft.exercises.every(e => homeExerciseNames.includes(e.name))
      ),
  };
  const warmups = draft.warmups!;
  const total = warmups.length + draft.exercises.length;
  const active = Math.max(0, Math.min(savedDraft.activeIndex ?? 0, total - 1));
  const [view, setView] = useState(initialView);
  const [detailTab, setDetailTab] = useState<'log' | 'guide'>('log');
  const [reviewFinish, setReviewFinish] = useState(false);
  const [restTrigger, setRestTrigger] = useState(0);
  const [plateWeightKg, setPlateWeightKg] = useState<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const isWarmup = active < warmups.length;
  const warmup = isWarmup ? warmups[active] : null;
  const exerciseIndex = active - warmups.length;
  const exercise = isWarmup ? null : draft.exercises[exerciseIndex];
  const guideName = warmup?.guideName ?? exercise?.name ?? '';
  const name = warmup?.name ?? exercise?.name ?? '';

  const customMatch = customExercises.find(c => c.name === guideName);
  const guide: Guide | undefined =
    exerciseCatalog[guideName] ??
    (customMatch
      ? {
          id: `custom-${customMatch.name}`,
          muscles: customMatch.muscles,
          equipment: customMatch.equipment,
          environments: customMatch.environments ?? ['gym'],
          instructions: customMatch.instructions?.length
            ? customMatch.instructions
            : ['Custom exercise added by you.'],
          images: [],
        }
      : undefined);

  const previous = [...sessions]
    .reverse()
    .flatMap(s => s.exercises)
    .find(e => e.name === exercise?.name);
  const exRecord = useMemo(
    () => (exercise ? exerciseRecords(exercise.name, sessions) : null),
    [exercise, sessions]
  );
  const overload = useMemo(
    () =>
      exercise
        ? suggestProgressiveOverload(exercise.name, sessions, guide?.equipment ?? '')
        : null,
    [exercise, sessions, guide?.equipment]
  );

  const completedSets = draft.exercises.flatMap(e => e.sets).filter(s => s.done).length;
  const totalSets = draft.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const warmupsDone = warmups.filter(w => w.done).length;

  function go(index: number, info = false) {
    onChange({ ...draft, activeIndex: Math.max(0, Math.min(index, total - 1)) });
    setView('single');
    setDetailTab(info ? 'guide' : 'log');
    setReviewFinish(false);
    contentRef.current?.scrollTo({ top: 0 });
  }

  function updateSet(setIndex: number, field: keyof SetLog, value: number | boolean | SetTag | undefined) {
    const next = structuredClone(draft);
    Object.assign(next.exercises[exerciseIndex].sets[setIndex], { [field]: value });
    onChange(next);
    if (field === 'done' && value === true) {
      setRestTrigger(n => n + 1);
    }
  }

  function addSet() {
    const next = structuredClone(draft);
    const sets = next.exercises[exerciseIndex].sets;
    const last = sets[sets.length - 1] ?? { weight: 0, reps: 10, done: false };
    sets.push({ weight: last.weight, reps: last.reps, done: false });
    onChange(next);
  }

  function removeSet(setIndex: number) {
    const next = structuredClone(draft);
    if (next.exercises[exerciseIndex].sets.length <= 1) return;
    next.exercises[exerciseIndex].sets.splice(setIndex, 1);
    onChange(next);
  }

  function cycleSetTag(setIndex: number) {
    const next = structuredClone(draft);
    const cur = next.exercises[exerciseIndex].sets[setIndex].tag;
    const idx = tagCycle.indexOf(cur === 'normal' ? undefined : cur);
    next.exercises[exerciseIndex].sets[setIndex].tag = tagCycle[(idx + 1) % tagCycle.length];
    onChange(next);
  }

  function applyOverload() {
    if (!overload) return;
    const next = structuredClone(draft);
    for (const s of next.exercises[exerciseIndex].sets) {
      if (!s.done) {
        s.weight = overload.suggestedWeightKg;
        s.reps = overload.suggestedReps;
      }
    }
    onChange(next);
  }

  function updateExerciseNote(note: string) {
    const next = structuredClone(draft);
    next.exercises[exerciseIndex].note = note;
    onChange(next);
  }

  function updateSessionNote(note: string) {
    onChange({ ...draft, note });
  }

  function completeWarmup() {
    const next = structuredClone(draft);
    next.warmups![active].done = !warmup!.done;
    onChange(next);
  }

  function attemptFinish() {
    if (completedSets < totalSets) {
      setReviewFinish(true);
      setView('all');
    } else {
      onFinish();
    }
  }

  const savedCueNote = exercise ? exerciseNotes?.[exercise.name] : undefined;
  const bestSet1RM = exercise
    ? Math.max(0, ...exercise.sets.map(s => estimated1RM(s.weight, s.reps)))
    : 0;

  return (
    <motion.section
      initial={{ y: 36, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 330, damping: 32 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="logger-title"
      className="modal workout-session"
    >
      <header className="session-heading">
        <div>
          <div className="eyebrow">
            {draft.rotation ? `WEEK ${draft.rotation}` : 'SAVED SESSION'} · YOUR TRAINING SESSION
          </div>
          <h2 id="logger-title">
            {draft.name}{' '}
            {draft.name === 'Upper' || draft.name === 'Lower' ? 'body' : 'day'}
          </h2>
        </div>
        <div className="session-head-actions">
          {!isWarmup && (
            <button
              type="button"
              className="icon-button"
              aria-label="Open barbell plate calculator"
              title="Barbell plate calculator"
              onClick={() => setPlateWeightKg(exercise?.sets[0]?.weight ?? 60)}
            >
              <Calculator size={18} />
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close and save draft"
          >
            <X size={20} />
          </button>
        </div>
      </header>

      <div className="session-view-switch" aria-label="Exercise view">
        <button
          type="button"
          aria-pressed={view === 'single'}
          onClick={() => {
            setView('single');
            setReviewFinish(false);
          }}
        >
          <Dumbbell size={16} />
          One at a time
        </button>
        <button type="button" aria-pressed={view === 'all'} onClick={() => setView('all')}>
          <List size={17} />
          All exercises <span>{draft.exercises.length}</span>
        </button>
      </div>

      <div className="session-timer-wrap">
        <RestTimerBar
          defaultSeconds={settings.defaultRestSeconds}
          triggerKey={restTrigger}
          autoStart={settings.autoStartRestTimer}
          soundEnabled={settings.restTimerSound !== false}
          exerciseName={exercise?.name}
        />
      </div>

      <WorkoutEncouragement name={userName} completedSets={completedSets} activeIndex={active} />

      <motion.div
        key={`${active}-${view}`}
        className="session-scroll"
        ref={contentRef}
        initial={{ opacity: 0, x: 10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22 }}
      >
        {view === 'all' ? (
          <div className="all-exercises">
            <div className="session-overview">
              <h3>Your complete session</h3>
              <p>
                {warmups.length} warm-ups · {draft.exercises.length} exercises · {totalSets} working sets
              </p>
            </div>
            <label className="session-note-box">
              <span>
                <StickyNote size={13} /> Session note
              </span>
              <input
                type="text"
                maxLength={240}
                placeholder="Energy level, sleep, gym cues..."
                value={draft.note ?? ''}
                onChange={e => updateSessionNote(e.target.value)}
              />
            </label>
            <div className="list-section-title">
              <Flame size={16} />
              <span>01 / WARM UP</span>
              <small>
                {warmupsDone}/{warmups.length} done
              </small>
            </div>
            {warmups.map((w, i) => (
              <div className="exercise-list-row" key={w.name}>
                <ExercisePhotos name={w.guideName} compact />
                <button type="button" className="exercise-row-main" onClick={() => go(i)}>
                  <b>{w.name}</b>
                  <span>{w.dose}</span>
                </button>
                <button
                  type="button"
                  className="row-details"
                  onClick={() => go(i, true)}
                  aria-label={`Details for ${w.name}`}
                >
                  {w.done ? <Check size={19} /> : <Info size={19} />}
                </button>
              </div>
            ))}
            <div className="list-section-title">
              <Dumbbell size={16} />
              <span>02 / WORKING SETS</span>
              <small>
                {completedSets}/{totalSets} sets
              </small>
            </div>
            {draft.exercises.map((e, i) => (
              <div className="exercise-list-row" key={e.name}>
                <ExercisePhotos name={e.name} compact />
                <button
                  type="button"
                  className="exercise-row-main"
                  onClick={() => go(i + warmups.length)}
                >
                  <b>{e.name}</b>
                  <span>
                    {e.sets.length} sets · {e.sets.filter(s => s.done).length} completed
                  </span>
                </button>
                <button
                  type="button"
                  className="row-details"
                  onClick={() => go(i + warmups.length, true)}
                  aria-label={`Details for ${e.name}`}
                >
                  <Info size={19} />
                </button>
              </div>
            ))}
            <p className="session-footnote">
              Tap an exercise to log it, or tap ⓘ to see how it’s done. Your place and completed sets save
              automatically.
            </p>
          </div>
        ) : (
          <>
            <div className="exercise-position">
              <span>{isWarmup ? 'PREPARE YOUR BODY' : 'MAKE THIS SET COUNT'}</span>
              <span>
                {isWarmup
                  ? `Warm-up ${active + 1} / ${warmups.length}`
                  : `Exercise ${exerciseIndex + 1} / ${draft.exercises.length}`}
              </span>
            </div>
            <div className="session-progress" aria-label={`Step ${active + 1} of ${total}`}>
              {Array.from({ length: total }, (_, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={`Go to ${i < warmups.length ? warmups[i].name : draft.exercises[i - warmups.length].name}`}
                  aria-current={i === active ? 'step' : undefined}
                  className={
                    i === active
                      ? 'current'
                      : (i < warmups.length
                            ? warmups[i].done
                            : draft.exercises[i - warmups.length].sets.every(s => s.done))
                        ? 'complete'
                        : ''
                  }
                  onClick={() => go(i)}
                />
              ))}
            </div>
            <h3 className="focused-exercise-title">{name}</h3>
            <div className="exercise-tags">
              <span>
                {isWarmup ? <Flame size={13} /> : <Dumbbell size={13} />}
                {isWarmup ? 'Warm-up' : `${exercise?.sets.length} working sets`}
              </span>
              <span>{guide?.equipment ?? 'Exercise'}</span>
              {guide && <span>{guide.muscles.join(' · ')}</span>}
              {!isWarmup && bestSet1RM > 0 && (
                <span className="tag-lime">
                  <Trophy size={12} /> Est. 1RM {formatWeight(bestSet1RM, unit)}
                </span>
              )}
            </div>

            {guide && guide.images.length > 0 && <ExercisePhotos name={guideName} />}

            <div className="exercise-detail-tabs" role="tablist" aria-label="Exercise details">
              <button
                type="button"
                id="log-tab"
                role="tab"
                aria-selected={detailTab === 'log'}
                aria-controls="exercise-panel"
                onClick={() => setDetailTab('log')}
              >
                {isWarmup ? 'Warm-up' : 'Log sets'}
              </button>
              <button
                type="button"
                id="guide-tab"
                role="tab"
                aria-selected={detailTab === 'guide'}
                aria-controls="exercise-panel"
                onClick={() => setDetailTab('guide')}
              >
                <Info size={15} />
                How to do it
              </button>
            </div>

            <div
              id="exercise-panel"
              role="tabpanel"
              aria-labelledby={detailTab === 'guide' ? 'guide-tab' : 'log-tab'}
            >
              {detailTab === 'guide' ? (
                <div className="technique-guide">
                  <h4>Move with intention.</h4>
                  {warmup && <p className="warmup-tip">{warmup.note}</p>}
                  <ol>
                    {guide?.instructions.map((instruction, i) => <li key={i}>{instruction}</li>) ?? (
                      <li>No guide is available for this saved exercise.</li>
                    )}
                  </ol>
                  <p className="technique-note">
                    Use a load you can control through a comfortable range. The weights in the photos are
                    demonstration props, not your target load.
                  </p>
                  {guide && !guide.id.startsWith('custom-') && (
                    <a
                      href={`https://github.com/yuhonas/free-exercise-db/blob/main/exercises/${guide.id}.json`}
                      target="_blank"
                      rel="noreferrer"
                      className="source-link"
                    >
                      Photo & technique source · Free Exercise DB ↗
                    </a>
                  )}
                </div>
              ) : warmup ? (
                <div className="warmup-instructions">
                  <div className="warmup-dose">
                    <Flame size={22} />
                    <strong>{warmup.dose}</strong>
                  </div>
                  <p>{warmup.note}</p>
                  <button
                    type="button"
                    className={`warmup-check ${warmup.done ? 'checked' : ''}`}
                    aria-pressed={warmup.done}
                    onClick={completeWarmup}
                  >
                    <Check size={19} />
                    {warmup.done ? 'Warm-up completed' : 'Mark warm-up complete'}
                  </button>
                </div>
              ) : (
                exercise && (
                  <div className="focused-sets">
                    <p className="previous">
                      {previous
                        ? `Previous: ${previous.sets.map(s => `${formatWeight(s.weight, unit)} × ${s.reps}`).join(' · ')}`
                        : 'First time with this exercise · Choose your starting load'}
                      {exRecord ? ` · PR ${formatWeight(exRecord.bestWeightKg, unit)}` : ''}
                    </p>

                    {overload && (
                      <div className="overload-banner">
                        <div className="overload-info">
                          <span className="overload-kicker">
                            <Sparkles size={13} /> PROGRESSIVE OVERLOAD COACH
                          </span>
                          <strong>
                            {overload.kind === 'weight'
                              ? `Try ${formatWeight(overload.suggestedWeightKg, unit)} × ${overload.suggestedReps}`
                              : overload.headline}
                          </strong>
                          <small>{overload.detail}</small>
                        </div>
                        <button type="button" className="overload-apply-btn" onClick={applyOverload}>
                          Apply
                        </button>
                      </div>
                    )}

                    <div className="set-row enhanced labels">
                      <span>SET</span>
                      <span>WEIGHT ({unit.toUpperCase()})</span>
                      <span>REPS</span>
                      <span>DONE</span>
                      <span />
                    </div>

                    {exercise.sets.map((s, si) => (
                      <div className={`set-row enhanced ${s.done ? 'set-done' : ''}`} key={si}>
                        <button
                          type="button"
                          className={`set-tag-btn ${s.tag ?? ''}`}
                          title="Click to cycle Normal / Drop (D) / Failure (F)"
                          onClick={() => cycleSetTag(si)}
                        >
                          {s.tag === 'drop' ? 'D' : s.tag === 'failure' ? 'F' : si + 1}
                        </button>
                        <input
                          aria-label={`${exercise.name} set ${si + 1} weight in ${unit}`}
                          type="number"
                          min="0"
                          max="2000"
                          step="0.5"
                          inputMode="decimal"
                          value={Number(kgToDisplay(s.weight, unit).toFixed(1))}
                          onChange={e =>
                            updateSet(
                              si,
                              'weight',
                              Math.max(
                                0,
                                Math.min(2000, Number(displayToKg(Number(e.target.value) || 0, unit).toFixed(2)))
                              )
                            )
                          }
                        />
                        <input
                          aria-label={`${exercise.name} set ${si + 1} reps`}
                          type="number"
                          min="0"
                          max="500"
                          inputMode="numeric"
                          value={s.reps}
                          onChange={e => {
                            const reps = Math.max(0, Math.min(500, Math.floor(Number(e.target.value))));
                            const next = structuredClone(draft);
                            next.exercises[exerciseIndex].sets[si].reps = reps;
                            if (reps === 0) next.exercises[exerciseIndex].sets[si].done = false;
                            onChange(next);
                          }}
                        />
                        <button
                          type="button"
                          className="check-set"
                          aria-label={`Mark ${exercise.name} set ${si + 1} complete`}
                          aria-pressed={s.done}
                          disabled={s.reps < 1}
                          onClick={() => updateSet(si, 'done', !s.done)}
                        >
                          <Check size={19} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn-tiny"
                          disabled={exercise.sets.length <= 1}
                          aria-label={`Remove set ${si + 1}`}
                          onClick={() => removeSet(si)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}

                    <div className="set-actions-row">
                      <button type="button" className="secondary" onClick={addSet}>
                        <Plus size={14} /> Add set
                      </button>
                      <span className="set-tag-hint">Tap set # for Drop (D) / Failure (F)</span>
                    </div>

                    <label className="exercise-note-box">
                      <span>
                        <StickyNote size={13} /> Exercise cue / note
                        {savedCueNote && !exercise.note ? ` · Last: “${savedCueNote}”` : ''}
                      </span>
                      <input
                        type="text"
                        maxLength={180}
                        placeholder="Seat pin, tempo, grip width..."
                        value={exercise.note ?? ''}
                        onChange={e => updateExerciseNote(e.target.value)}
                      />
                    </label>

                    <p className="session-footnote">
                      Check a set only after you finish it. 0 {unit} is available for bodyweight work.
                    </p>
                  </div>
                )
              )}
            </div>
          </>
        )}
      </motion.div>

      <div className="session-controls">
        {reviewFinish ? (
          <div className="finish-review" role="status">
            <b>Save this partial session?</b>
            <p>
              {completedSets} of {totalSets} sets will be saved. Unchecked sets are excluded.
            </p>
            <div>
              <button type="button" className="secondary" onClick={() => setReviewFinish(false)}>
                Keep training
              </button>
              <button type="button" className="primary" onClick={onFinish}>
                Save {completedSets} {completedSets === 1 ? 'set' : 'sets'} <Check size={17} />
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="session-totals">
              <span>
                {completedSets}/{totalSets} sets <span>·</span> {warmupsDone}/{warmups.length} warm-ups
              </span>
              <b>{formatVolume(volume(draft), unit)}</b>
            </div>
            {view === 'single' && (
              <div className="exercise-navigation">
                <button
                  type="button"
                  className="secondary"
                  disabled={active === 0}
                  onClick={() => go(active - 1)}
                >
                  <ArrowLeft size={17} />
                  Previous
                </button>
                {active < total - 1 ? (
                  <button type="button" className="primary" onClick={() => go(active + 1)}>
                    {active === warmups.length - 1
                      ? 'Start working sets'
                      : isWarmup
                        ? 'Next warm-up'
                        : 'Next exercise'}
                    <ArrowRight size={17} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary"
                    disabled={!completedSets}
                    onClick={attemptFinish}
                  >
                    Finish workout <Check size={17} />
                  </button>
                )}
              </div>
            )}
            {view === 'all' && (
              <button type="button" className="primary all-finish" onClick={() => go(active)}>
                Continue one at a time <ChevronRight size={18} />
              </button>
            )}
            {(view === 'all' || active < total - 1) && (
              <button
                type="button"
                className="finish-early"
                disabled={!completedSets}
                onClick={attemptFinish}
              >
                Finish & save workout
              </button>
            )}
          </>
        )}
      </div>

      {plateWeightKg !== null && (
        <PlateCalculatorModal
          initialWeightKg={plateWeightKg}
          unit={unit}
          onClose={() => setPlateWeightKg(null)}
        />
      )}
    </motion.section>
  );
}
