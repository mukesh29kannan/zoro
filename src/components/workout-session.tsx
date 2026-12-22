'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Dumbbell,
  Flame,
  Info,
  Link2,
  List,
  Pause,
  Play,
  Plus,
  Shuffle,
  SkipForward,
  Sparkles,
  StickyNote,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { isTimedExerciseName, suggestProgressiveOverload } from '@/lib/coaching';
import { homeExerciseNames } from '@/lib/exercise-names';
import { exerciseCatalog, ExercisePhotos, type Guide } from './exercise-media';
import dynamic from 'next/dynamic';
import { estimated1RM, exerciseRecords } from '@/lib/records';
import {
  volume,
  createExerciseLog,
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
import { isTimedExercise, latestExercise, setSeconds, formatDuration } from '../../packages/form-core/exercise-metrics';
import { useStopwatch } from './use-stopwatch';
import { alternativesFor } from '@/lib/workout-selection';
import { ExerciseGallery } from './exercise-library';
const PlateCalculatorModal = dynamic(() => import('./plate-calculator-modal'));
import RestTimerBar from './rest-timer-bar';
import Sheet from './sheet';
import WorkoutEncouragement from './workout-encouragement';

const tagCycle: (SetTag | undefined)[] = [undefined, 'drop', 'failure'];
export { exerciseCatalog, ExercisePhotos } from './exercise-media';
export type { Guide } from './exercise-media';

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
  const [overloadApplied, setOverloadApplied] = useState(false);
  const [restTrigger, setRestTrigger] = useState(0);
  const [plateWeightKg, setPlateWeightKg] = useState<number | null>(null);
  const [pickerMode, setPickerMode] = useState<'swap' | 'add' | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const hold = useStopwatch();
  const holdRunning = hold.running;
  const holdSec = hold.seconds;
  const [pendingSwap, setPendingSwap] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => { hold.reset(); }, [active, hold.reset]);

  useEffect(() => {
    const startMs = draft.startedAt ? Date.parse(draft.startedAt) : Date.now();
    const calc = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    calc();
    const id = window.setInterval(calc, 1000);
    return () => window.clearInterval(id);
  }, [draft.startedAt]);

  const elapsedLabel = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;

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

  const previous = exercise ? latestExercise(exercise.name, sessions) : undefined;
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
    setOverloadApplied(false);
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
    sets.push({ ...last, tag: undefined, done: false });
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
    setOverloadApplied(true);
    window.setTimeout(() => setOverloadApplied(false), 2200);
  }

  function stepPendingWeights(deltaDisplay: number) {
    if (!exercise) return;
    const next = structuredClone(draft);
    for (const s of next.exercises[exerciseIndex].sets) {
      if (!s.done) {
        const cur = kgToDisplay(s.weight, unit);
        const nxt = Math.max(0, Math.round((cur + deltaDisplay) * 10) / 10);
        s.weight = Math.min(2000, Number(displayToKg(nxt, unit).toFixed(2)));
      }
    }
    onChange(next);
  }

  function copyFirstSetToAll() {
    if (!exercise || exercise.sets.length < 2) return;
    const next = structuredClone(draft);
    const first = next.exercises[exerciseIndex].sets[0];
    for (let i = 1; i < next.exercises[exerciseIndex].sets.length; i++) {
      if (!next.exercises[exerciseIndex].sets[i].done) {
        next.exercises[exerciseIndex].sets[i].weight = first.weight;
        next.exercises[exerciseIndex].sets[i].reps = first.reps;
        if (isTimedMode) next.exercises[exerciseIndex].sets[i].durationSec = first.durationSec ?? first.reps;
      }
    }
    onChange(next);
  }

  const isTimedMode = !!exercise && (isTimedExercise(exercise) ||
    (exercise.kind === undefined && isTimedExerciseName(exercise.name)));

  function toggleExerciseKind() {
    if (!exercise || exercise.sets.some(set => set.done)) return;
    const next = structuredClone(draft);
    next.exercises[exerciseIndex].kind = isTimedMode ? 'reps' : 'timed';
    for (const set of next.exercises[exerciseIndex].sets) {
      if (isTimedMode) delete set.durationSec;
      else { set.durationSec = set.reps || 30; set.reps = set.durationSec; }
    }
    onChange(next);
  }

  function toggleSupersetWithNext() {
    if (!exercise) return;
    const next = structuredClone(draft);
    const cur = next.exercises[exerciseIndex];
    if (cur.supersetGroup) {
      const grp = cur.supersetGroup;
      for (const item of next.exercises) if (item.supersetGroup === grp) item.supersetGroup = undefined;
    } else if (exerciseIndex + 1 < next.exercises.length) {
      const oldGroup = next.exercises[exerciseIndex + 1].supersetGroup;
      if (oldGroup) for (const item of next.exercises) if (item.supersetGroup === oldGroup) item.supersetGroup = undefined;
      const used = new Set(next.exercises.map(e => e.supersetGroup).filter(Boolean));
      const letter = ['A', 'B', 'C', 'D', 'E', 'F'].find(l => !used.has(l)) ?? 'S';
      cur.supersetGroup = letter;
      next.exercises[exerciseIndex + 1].supersetGroup = letter;
    }
    onChange(next);
  }

  function logHoldToNextSet() {
    if (!exercise) return;
    const seconds = hold.secondsNow();
    const target = exercise.sets.findIndex(set => !set.done);
    if (seconds < 1 || target < 0) return;
    const next = structuredClone(draft);
    next.exercises[exerciseIndex].kind = 'timed';
    Object.assign(next.exercises[exerciseIndex].sets[target], { reps: seconds, durationSec: seconds, done: true });
    onChange(next); hold.reset(); setRestTrigger(n => n + 1);
  }

  function handlePickMidSession(chosenName: string, confirmed = false) {
    if (!pickerMode) return;
    if (draft.exercises.some(e => e.name === chosenName)) {
      setPickerMode(null);
      return;
    }
    if (pickerMode === 'swap' && exercise?.sets.some(set => set.done) && !confirmed) { setPendingSwap(chosenName); return; }
    setPendingSwap(null);
    const next = structuredClone(draft);
    if (pickerMode === 'swap' && exercise && exerciseIndex >= 0) {
      next.exercises[exerciseIndex] = {
        ...createExerciseLog(chosenName, sessions),
        supersetGroup: exercise.supersetGroup,
      };
      onChange(next);
      setPickerMode(null);
      setOverloadApplied(false);
    } else if (pickerMode === 'add' && next.exercises.length < 15) {
      next.exercises.push(createExerciseLog(chosenName, sessions));
      next.activeIndex = warmups.length + next.exercises.length - 1;
      onChange(next);
      setPickerMode(null);
      setView('single');
      setDetailTab('log');
    }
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
  const bestSet1RM = exercise && !isTimedMode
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
          <div className="eyebrow session-eyebrow-row">
            <span>{draft.rotation ? `WEEK ${draft.rotation}` : 'SAVED SESSION'}</span>
            <span className="elapsed-pill" aria-label={`Elapsed time ${elapsedLabel}`}>
              <Clock size={11} /> {elapsedLabel}
            </span>
          </div>
          <h2 id="logger-title">
            {draft.name}{' '}
            {draft.name === 'Upper' || draft.name === 'Lower' ? 'body' : 'day'}
          </h2>
        </div>
        <div className="session-head-actions">
          {!isWarmup && (
            <>
              <button
                type="button"
                className="icon-button"
                aria-label="Swap current exercise"
                title="Swap exercise"
                onClick={() => setPickerMode('swap')}
              >
                <Shuffle size={17} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Open barbell plate calculator"
                title="Barbell plate calculator"
                onClick={() => setPlateWeightKg(exercise?.sets[0]?.weight ?? 60)}
              >
                <Calculator size={18} />
              </button>
            </>
          )}
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close and save draft"
            title="Close & save draft"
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
                  <b>
                    {e.supersetGroup ? `[SS ${e.supersetGroup}] ` : ''}
                    {e.name}
                  </b>
                  <span>
                    {e.sets.length} sets · {e.sets.filter(s => s.done).length} completed
                    {e.kind === 'timed' ? ' · Timed' : ''}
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
            {draft.exercises.length < 15 && (
              <button
                type="button"
                className="add-mid-ex-btn"
                onClick={() => setPickerMode('add')}
              >
                <Plus size={15} /> Add exercise to this session
              </button>
            )}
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
              {!isWarmup && exercise?.supersetGroup && (
                <span className="tag-lime">
                  <Link2 size={12} /> Superset {exercise.supersetGroup}
                </span>
              )}
            </div>

            {!isWarmup && exercise && (
              <div className="mode-pills-row">
                <button
                  type="button"
                  className={`chip-btn small ${isTimedMode ? 'active' : ''}`}
                  onClick={toggleExerciseKind}
                  disabled={exercise.sets.some(set => set.done)}
                  title={exercise.sets.some(set => set.done) ? 'Uncheck completed sets before changing tracking mode' : 'Switch between repetitions and seconds'}
                >
                  <Timer size={12} /> {isTimedMode ? 'Timed (sec)' : 'Reps mode'}
                </button>
                {(exerciseIndex + 1 < draft.exercises.length || exercise.supersetGroup) && (
                  <button
                    type="button"
                    className={`chip-btn small ${exercise.supersetGroup ? 'active' : ''}`}
                    onClick={toggleSupersetWithNext}
                  >
                    <Link2 size={12} />{' '}
                    {exercise.supersetGroup ? `Unlink SS ${exercise.supersetGroup}` : 'Link Superset'}
                  </button>
                )}
              </div>
            )}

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
                  <button
                    type="button"
                    className="skip-warmup-link"
                    onClick={() => go(warmups.length)}
                  >
                    <SkipForward size={14} /> Skip warm-ups → Jump to Exercise 1
                  </button>
                </div>
              ) : (
                exercise && (
                  <div className="focused-sets">
                    <p className="previous">
                      {previous
                        ? `Previous: ${previous.sets.map(s => `${formatWeight(s.weight, unit)} × ${isTimedExercise(previous) ? formatDuration(setSeconds(s)) : s.reps}`).join(' · ')}`
                        : 'First time with this exercise · Choose your starting load'}
                      {exRecord ? ` · PR ${formatWeight(exRecord.bestWeightKg, unit)}` : ''}
                    </p>

                    {overload && !isTimedMode && (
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
                          {overloadApplied ? 'Applied ✓' : 'Apply'}
                        </button>
                      </div>
                    )}

                    {isTimedMode && (
                      <div className="hold-timer-card">
                        <div>
                          <span className="eyebrow">LIVE HOLD STOPWATCH</span>
                          <strong className="hold-timer-clock">
                            {Math.floor(holdSec / 60)}:{String(holdSec % 60).padStart(2, '0')}
                          </strong>
                        </div>
                        <div className="hold-timer-btns">
                          <button
                            type="button"
                            className="rest-mini-btn"
                            onClick={hold.toggle}
                          >
                            {holdRunning ? <Pause size={13} /> : <Play size={13} />}
                            {holdRunning ? 'Pause' : 'Start'}
                          </button>
                          <button
                            type="button"
                            className="overload-apply-btn"
                            disabled={holdSec < 1 || exercise.sets.every(set => set.done)}
                            onClick={logHoldToNextSet}
                          >
                            <Check size={13} /> Log {holdSec}s
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="set-row enhanced labels">
                      <span>SET</span>
                      <span>WEIGHT ({unit.toUpperCase()})</span>
                      <span>{isTimedMode ? 'SECONDS' : 'REPS'}</span>
                      <span>DONE</span>
                      <span />
                    </div>

                    {exercise.sets.map((s, si) => (
                      <WebSetRow
                        key={`${exercise.name}-${si}-${unit}`}
                        exerciseName={exercise.name}
                        index={si}
                        set={s}
                        timed={isTimedMode}
                        prevSet={previous?.sets[si]}
                        unit={unit}
                        canRemove={exercise.sets.length > 1}
                        onCycleTag={() => cycleSetTag(si)}
                        onWeightKgChange={kg => updateSet(si, 'weight', kg)}
                        onRepsChange={reps => {
                          const next = structuredClone(draft);
                          next.exercises[exerciseIndex].sets[si].reps = reps;
                          if (isTimedMode) { next.exercises[exerciseIndex].kind = 'timed'; next.exercises[exerciseIndex].sets[si].durationSec = reps; }
                          if (reps === 0) next.exercises[exerciseIndex].sets[si].done = false;
                          onChange(next);
                        }}
                        onToggleDone={() => {
                          const next = structuredClone(draft);
                          if (isTimedMode) { next.exercises[exerciseIndex].kind = 'timed'; next.exercises[exerciseIndex].sets[si].durationSec = setSeconds(s); }
                          next.exercises[exerciseIndex].sets[si].done = !s.done;
                          onChange(next); if (!s.done) setRestTrigger(n => n + 1);
                        }}
                        onRemove={() => removeSet(si)}
                      />
                    ))}

                    <div className="quick-steppers-row">
                      <button
                        type="button"
                        className="rest-mini-btn"
                        onClick={() => stepPendingWeights(unit === 'kg' ? -2.5 : -5)}
                      >
                        {unit === 'kg' ? '-2.5 kg' : '-5 lbs'}
                      </button>
                      <button
                        type="button"
                        className="rest-mini-btn"
                        onClick={() => stepPendingWeights(unit === 'kg' ? 2.5 : 5)}
                      >
                        {unit === 'kg' ? '+2.5 kg' : '+5 lbs'}
                      </button>
                      {exercise.sets.length >= 2 && (
                        <button
                          type="button"
                          className="rest-mini-btn lime"
                          onClick={copyFirstSetToAll}
                        >
                          <Copy size={12} /> Copy Set 1 → All
                        </button>
                      )}
                    </div>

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
          defaultBarWeightKg={settings.barbellWeightKg}
          initialWeightKg={plateWeightKg}
          unit={unit}
          onClose={() => setPlateWeightKg(null)}
        />
      )}

      {pickerMode && (
        <Sheet
          title={pickerMode === 'swap' ? `Swap ${exercise?.name ?? 'exercise'}` : 'Add exercise'}
          wide
          onClose={() => { setPickerMode(null); setPendingSwap(null); }}
        >
          <div className="premium-stack">
            <div className="eyebrow">
              {pickerMode === 'swap' ? 'BUSY GYM · QUICK SWAP' : 'MID-SESSION ADD'}
            </div>
            <h2 className="premium-h2">
              {pickerMode === 'swap' ? `Replace ${exercise?.name}` : 'Add an exercise'}
            </h2>
            {pickerMode === 'swap' && exercise && (() => {
              const quickAlts = alternativesFor(
                exercise.name,
                draft.exercises.map(e => e.name)
              ).filter(a => a !== exercise.name);
              return quickAlts.length > 0 ? (
                <div className="premium-field">
                  <span>Recommended alternatives</span>
                  <div className="chip-row">
                    {quickAlts.map(alt => (
                      <button
                        type="button"
                        key={alt}
                        className="chip-btn active"
                        onClick={() => handlePickMidSession(alt)}
                      >
                        {alt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null;
            })()}
            {pendingSwap && <div className="backup-preview" role="alert"><h3>Replace your logged exercise?</h3><p className="feature-muted">Replacing {exercise?.name} with {pendingSwap} removes its checked sets from this draft.</p><div className="transfer-actions"><button type="button" className="secondary" onClick={() => setPendingSwap(null)}>Keep logged exercise</button><button type="button" className="primary" onClick={() => handlePickMidSession(pendingSwap, true)}>Replace and remove sets</button></div></div>}
            <ExerciseGallery
              customExercises={customExercises}
              selected={draft.exercises.map(e => e.name)}
              onView={handlePickMidSession}
              onToggle={handlePickMidSession}
            />
          </div>
        </Sheet>
      )}
    </motion.section>
  );
}

function WebSetRow({
  exerciseName,
  index,
  set,
  prevSet,
  timed = false,
  unit,
  canRemove,
  onCycleTag,
  onWeightKgChange,
  onRepsChange,
  onToggleDone,
  onRemove,
}: {
  exerciseName: string;
  index: number;
  set: SetLog;
  prevSet?: SetLog;
  timed?: boolean;
  unit: 'kg' | 'lbs';
  canRemove: boolean;
  onCycleTag: () => void;
  onWeightKgChange: (kg: number) => void;
  onRepsChange: (reps: number) => void;
  onToggleDone: () => void;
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
    <div className="web-set-row-wrap">
      <div className={`set-row enhanced ${set.done ? 'set-done' : ''}`}>
      <button
        type="button"
        className={`set-tag-btn ${set.tag ?? ''}`}
        title="Click to cycle Normal / Drop (D) / Failure (F)"
        onClick={onCycleTag}
      >
        {set.tag === 'drop' ? 'D' : set.tag === 'failure' ? 'F' : index + 1}
      </button>
      <input
        aria-label={`${exerciseName} set ${index + 1} weight in ${unit}`}
        type="number"
        min="0"
        max="2000"
        step="0.5"
        inputMode="decimal"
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
        aria-label={`${exerciseName} set ${index + 1} ${timed ? 'seconds' : 'reps'}`}
        type="number"
        min="0"
        max={timed ? 3600 : 500}
        inputMode="numeric"
        value={repsText}
        onFocus={e => {
          setRFocus(true);
          e.currentTarget.select();
        }}
        onChange={e => {
          const val = e.target.value;
          setRepsText(val);
          const parsed = Number(val);
          if (val.trim() === '') {
            onRepsChange(0);
          } else if (Number.isFinite(parsed)) {
            onRepsChange(Math.max(0, Math.min(timed ? 3600 : 500, Math.floor(parsed))));
          }
        }}
        onBlur={() => {
          setRFocus(false);
          setRepsText(String(timed ? setSeconds(set) : set.reps));
        }}
      />
      <button
        type="button"
        className="check-set"
        aria-label={`Mark ${exerciseName} set ${index + 1} complete`}
        aria-pressed={set.done}
        disabled={set.reps < 1}
        onClick={onToggleDone}
      >
        <Check size={19} />
      </button>
      <button
        type="button"
        className="icon-btn-tiny"
        disabled={!canRemove}
        aria-label={`Remove set ${index + 1}`}
        onClick={onRemove}
      >
        <Trash2 size={14} />
      </button>
      </div>
      {prevSet && (
        <span className="web-prev-set-hint">
          Last: {formatWeight(prevSet.weight, unit)} × {timed ? formatDuration(setSeconds(prevSet)) : prevSet.reps}
        </span>
      )}
    </div>
  );
}
