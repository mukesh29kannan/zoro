import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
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
} from 'lucide-react-native';
import { isTimedExerciseName, suggestProgressiveOverload } from '../lib/coaching';
import { exerciseCatalog } from '../lib/exercise-catalog';
import { homeExerciseNames } from '../lib/exercise-names';
import { deepClone } from '../lib/id';
import { triggerHaptic } from '../lib/native-files';
import { estimated1RM, exerciseRecords } from '../lib/records';
import { volume, warmupsFor, type CustomExercise, type Draft, type Session, type SetLog, type SetTag } from '../lib/training';
import {
  displayToKg,
  formatVolume,
  formatWeight,
  kgToDisplay,
  type AppSettings,
  type WeightUnit,
} from '../lib/units';
import { alternativesFor } from '../lib/workout-selection';
import { ExerciseGallery } from './ExerciseLibrary';
import { ExercisePhotos } from './ExercisePhotos';
import PlateCalculatorModal from './PlateCalculatorModal';
import RestTimerBar from './RestTimerBar';
import SheetModal from './SheetModal';
import WorkoutEncouragement from './WorkoutEncouragement';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  draft: Draft;
  sessions: Session[];
  customExercises?: CustomExercise[];
  userName?: string;
  settings: AppSettings;
  exerciseNotes?: Record<string, string>;
  initialView: 'single' | 'all';
  onChange: (draft: Draft) => void;
  onClose: () => void;
  onFinish: () => void;
};

function KeepAwakeGuard() {
  useKeepAwake();
  return null;
}

const tagCycle: SetTag[] = ['normal', 'drop', 'failure'];

export default function WorkoutSession({
  visible,
  draft: savedDraft,
  sessions,
  customExercises = [],
  userName,
  settings,
  exerciseNotes,
  initialView,
  onChange,
  onClose,
  onFinish,
}: Props) {
  const insets = useSafeAreaInsets();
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

  const [view, setView] = useState<'single' | 'all'>(initialView);
  const [detailTab, setDetailTab] = useState<'log' | 'guide'>('log');
  const [reviewFinish, setReviewFinish] = useState(false);
  const [overloadApplied, setOverloadApplied] = useState(false);
  const [restTriggerKey, setRestTriggerKey] = useState(0);
  const [plateWeightKg, setPlateWeightKg] = useState<number | null>(null);
  const [pickerMode, setPickerMode] = useState<'swap' | 'add' | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [holdRunning, setHoldRunning] = useState(false);
  const [holdSec, setHoldSec] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!holdRunning) return;
    const id = setInterval(() => setHoldSec(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [holdRunning]);

  useEffect(() => {
    setHoldRunning(false);
    setHoldSec(0);
  }, [active]);

  useEffect(() => {
    if (!visible) return;
    const startMs = draft.startedAt ? Date.parse(draft.startedAt) : Date.now();
    const calc = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [visible, draft.startedAt]);

  const elapsedLabel = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;

  const isWarmup = active < warmups.length;
  const warmup = isWarmup ? warmups[active] : null;
  const exerciseIndex = active - warmups.length;
  const exercise = isWarmup ? null : draft.exercises[exerciseIndex];
  const guideName = warmup?.guideName ?? exercise?.name ?? '';
  const name = warmup?.name ?? exercise?.name ?? '';
  const customMatch = customExercises.find(c => c.name === guideName);
  const guide =
    exerciseCatalog[guideName] ??
    (customMatch
      ? {
          id: `custom-${customMatch.name}`,
          muscles: customMatch.muscles,
          equipment: customMatch.equipment,
          environments: customMatch.environments,
          instructions: customMatch.instructions ?? ['Custom exercise added by you.'],
          images: [],
        }
      : undefined);

  const overload = useMemo(
    () => (exercise ? suggestProgressiveOverload(exercise.name, sessions, guide?.equipment ?? '') : null),
    [exercise, sessions, guide?.equipment]
  );

  const previous = useMemo(
    () =>
      exercise
        ? [...sessions]
            .reverse()
            .flatMap(s => s.exercises)
            .find(e => e.name === exercise.name)
        : undefined,
    [exercise, sessions]
  );

  const priorRecord = useMemo(
    () => (exercise ? exerciseRecords(exercise.name, sessions) : null),
    [exercise, sessions]
  );

  const carryForwardNote = exercise ? exerciseNotes?.[exercise.name] : undefined;

  const completedSets = draft.exercises.flatMap(e => e.sets).filter(s => s.done).length;
  const totalSets = draft.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const warmupsDone = warmups.filter(w => w.done).length;

  function go(index: number, info = false) {
    onChange({ ...draft, activeIndex: Math.max(0, Math.min(index, total - 1)) });
    setView('single');
    setDetailTab(info ? 'guide' : 'log');
    setReviewFinish(false);
    setOverloadApplied(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function updateSet(setIndex: number, field: keyof SetLog, value: number | boolean | SetTag) {
    const next = deepClone(draft);
    Object.assign(next.exercises[exerciseIndex].sets[setIndex], { [field]: value });
    if (field === 'done' && value === true) {
      triggerHaptic('medium');
      setRestTriggerKey(k => k + 1);
    }
    onChange(next);
  }

  function addSet() {
    if (!exercise || exercise.sets.length >= 12) return;
    triggerHaptic('light');
    const next = deepClone(draft);
    const sets = next.exercises[exerciseIndex].sets;
    const lastSet = sets[sets.length - 1];
    sets.push({
      weight: lastSet?.weight ?? 0,
      reps: lastSet?.reps ?? 10,
      done: false,
    });
    onChange(next);
  }

  function removeSet(setIndex: number) {
    if (!exercise || exercise.sets.length <= 1) return;
    triggerHaptic('light');
    const next = deepClone(draft);
    next.exercises[exerciseIndex].sets.splice(setIndex, 1);
    onChange(next);
  }

  function cycleSetTag(setIndex: number) {
    if (!exercise) return;
    const currentTag = exercise.sets[setIndex]?.tag ?? 'normal';
    const nextTag = tagCycle[(tagCycle.indexOf(currentTag) + 1) % tagCycle.length];
    triggerHaptic('light');
    updateSet(setIndex, 'tag', nextTag);
  }

  function updateExerciseNote(note: string) {
    if (!exercise) return;
    const next = deepClone(draft);
    next.exercises[exerciseIndex].note = note.slice(0, 500);
    onChange(next);
  }

  function updateSessionNote(note: string) {
    onChange({ ...draft, note: note.slice(0, 500) });
  }

  function applyOverloadSuggestion() {
    if (!exercise || !overload) return;
    triggerHaptic('medium');
    const next = deepClone(draft);
    for (const s of next.exercises[exerciseIndex].sets) {
      if (!s.done) {
        s.weight = overload.suggestedWeightKg;
        s.reps = overload.suggestedReps;
      }
    }
    onChange(next);
    setOverloadApplied(true);
    setTimeout(() => setOverloadApplied(false), 2200);
  }

  function stepAllPendingWeights(deltaDisplay: number) {
    if (!exercise) return;
    triggerHaptic('light');
    const next = deepClone(draft);
    for (const s of next.exercises[exerciseIndex].sets) {
      if (!s.done) {
        const curDisplay = kgToDisplay(s.weight, unit);
        const nextDisplay = Math.max(0, Math.round((curDisplay + deltaDisplay) * 10) / 10);
        s.weight = Math.min(2000, displayToKg(nextDisplay, unit));
      }
    }
    onChange(next);
  }

  function copyFirstSetToAll() {
    if (!exercise || exercise.sets.length < 2) return;
    triggerHaptic('light');
    const next = deepClone(draft);
    const first = next.exercises[exerciseIndex].sets[0];
    for (let i = 1; i < next.exercises[exerciseIndex].sets.length; i++) {
      if (!next.exercises[exerciseIndex].sets[i].done) {
        next.exercises[exerciseIndex].sets[i].weight = first.weight;
        next.exercises[exerciseIndex].sets[i].reps = first.reps;
      }
    }
    onChange(next);
  }

  const isTimedMode = exercise
    ? exercise.kind
      ? exercise.kind === 'timed'
      : isTimedExerciseName(exercise.name)
    : false;

  function toggleExerciseKind() {
    if (!exercise) return;
    triggerHaptic('light');
    const next = deepClone(draft);
    next.exercises[exerciseIndex].kind = isTimedMode ? 'reps' : 'timed';
    onChange(next);
  }

  function toggleSupersetWithNext() {
    if (!exercise) return;
    triggerHaptic('light');
    const next = deepClone(draft);
    const cur = next.exercises[exerciseIndex];
    if (cur.supersetGroup) {
      const grp = cur.supersetGroup;
      cur.supersetGroup = undefined;
      const partner = next.exercises[exerciseIndex + 1];
      if (partner?.supersetGroup === grp) partner.supersetGroup = undefined;
    } else if (exerciseIndex + 1 < next.exercises.length) {
      const used = new Set(next.exercises.map(e => e.supersetGroup).filter(Boolean));
      const letter = ['A', 'B', 'C', 'D', 'E', 'F'].find(l => !used.has(l)) ?? 'S';
      cur.supersetGroup = letter;
      next.exercises[exerciseIndex + 1].supersetGroup = letter;
    }
    onChange(next);
  }

  function logHoldToNextSet() {
    if (!exercise || holdSec < 1) return;
    triggerHaptic('medium');
    const next = deepClone(draft);
    const targetIdx = next.exercises[exerciseIndex].sets.findIndex(s => !s.done);
    const idx = targetIdx >= 0 ? targetIdx : next.exercises[exerciseIndex].sets.length - 1;
    next.exercises[exerciseIndex].kind = 'timed';
    next.exercises[exerciseIndex].sets[idx].reps = holdSec;
    next.exercises[exerciseIndex].sets[idx].durationSec = holdSec;
    next.exercises[exerciseIndex].sets[idx].done = true;
    onChange(next);
    setHoldRunning(false);
    setHoldSec(0);
    setRestTriggerKey(k => k + 1);
  }

  function buildSetsForExercise(exerciseName: string): SetLog[] {
    const prev = [...sessions]
      .reverse()
      .flatMap(s => s.exercises)
      .find(e => e.name === exerciseName);
    return Array.from({ length: 3 }, (_, i) => ({
      weight: prev?.sets[i]?.weight ?? prev?.sets[0]?.weight ?? 0,
      reps: prev?.sets[i]?.reps ?? 10,
      done: false,
    }));
  }

  function handlePickMidSessionExercise(chosenName: string) {
    if (!pickerMode) return;
    if (draft.exercises.some(e => e.name === chosenName)) {
      setPickerMode(null);
      return;
    }
    triggerHaptic('medium');
    const next = deepClone(draft);
    if (pickerMode === 'swap' && exercise && exerciseIndex >= 0) {
      next.exercises[exerciseIndex] = {
        name: chosenName,
        sets: buildSetsForExercise(chosenName),
      };
      onChange(next);
      setPickerMode(null);
      setOverloadApplied(false);
    } else if (pickerMode === 'add' && next.exercises.length < 15) {
      next.exercises.push({
        name: chosenName,
        sets: buildSetsForExercise(chosenName),
      });
      next.activeIndex = warmups.length + next.exercises.length - 1;
      onChange(next);
      setPickerMode(null);
      setView('single');
      setDetailTab('log');
    }
  }

  function completeWarmup() {
    const next = deepClone(draft);
    const toggled = !warmup!.done;
    next.warmups![active].done = toggled;
    if (toggled) triggerHaptic('medium');
    onChange(next);
  }

  function attemptFinish() {
    if (completedSets < totalSets) {
      setReviewFinish(true);
      setView('all');
    } else {
      triggerHaptic('success');
      onFinish();
    }
  }

  const maxActiveWeightKg = exercise
    ? Math.max(settings.barbellWeightKg, ...exercise.sets.map(s => s.weight))
    : settings.barbellWeightKg;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {visible ? <KeepAwakeGuard /> : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}
      >
        <View style={styles.heading}>
          <View style={styles.flex1}>
            <View style={styles.eyebrowRow}>
              <Text style={styles.eyebrow}>
                {draft.rotation ? `WEEK ${draft.rotation}` : 'SAVED SESSION'}
              </Text>
              <View style={styles.elapsedPill}>
                <Clock size={11} color={colors.lime} />
                <Text style={styles.elapsedText}>{elapsedLabel}</Text>
              </View>
            </View>
            <Text style={styles.title} numberOfLines={1}>
              {draft.name} {draft.name === 'Upper' || draft.name === 'Lower' ? 'body' : 'day'}
            </Text>
          </View>
          <Pressable style={styles.closeBtn} accessibilityLabel="Close and save draft" onPress={onClose}>
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.viewSwitch}>
          <Pressable
            style={[styles.switchBtn, view === 'single' && styles.switchBtnActive]}
            onPress={() => {
              setView('single');
              setReviewFinish(false);
            }}
          >
            <Dumbbell size={15} color={view === 'single' ? colors.lime : '#9daa8f'} />
            <Text style={[styles.switchText, view === 'single' && styles.switchTextActive]}>One at a time</Text>
          </Pressable>
          <Pressable
            style={[styles.switchBtn, view === 'all' && styles.switchBtnActive]}
            onPress={() => setView('all')}
          >
            <List size={16} color={view === 'all' ? colors.lime : '#9daa8f'} />
            <Text style={[styles.switchText, view === 'all' && styles.switchTextActive]}>All exercises</Text>
            <Text style={styles.switchCount}>{draft.exercises.length}</Text>
          </Pressable>
        </View>

        <RestTimerBar
          triggerKey={restTriggerKey}
          defaultSeconds={settings.defaultRestSeconds}
          autoStart={settings.autoStartRestTimer}
          soundEnabled={settings.restTimerSound ?? true}
          exerciseName={exercise?.name}
        />

        <WorkoutEncouragement name={userName} completedSets={completedSets} activeIndex={active} />

        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {view === 'all' ? (
            <View style={styles.allWrap}>
              <Text style={styles.overviewTitle}>Your complete session</Text>
              <Text style={styles.overviewSub}>
                {warmups.length} warm-ups · {draft.exercises.length} exercises · {totalSets} working sets
              </Text>

              <View style={styles.noteCard}>
                <View style={styles.noteHead}>
                  <StickyNote size={14} color={colors.lime} />
                  <Text style={styles.noteTitle}>Session note</Text>
                </View>
                <TextInput
                  style={styles.noteInput}
                  placeholder="Energy, sleep, pump, or cues for next time…"
                  placeholderTextColor="#6e736b"
                  value={draft.note ?? ''}
                  onChangeText={updateSessionNote}
                  multiline
                />
              </View>

              <View style={styles.listHeader}>
                <Flame size={15} color={colors.lime} />
                <Text style={styles.listHeaderTitle}>01 / WARM UP</Text>
                <Text style={styles.listHeaderMeta}>
                  {warmupsDone}/{warmups.length} done
                </Text>
              </View>

              {warmups.map((w, i) => (
                <View key={w.name} style={styles.listRow}>
                  <ExercisePhotos name={w.guideName} compact />
                  <Pressable style={styles.rowMain} onPress={() => go(i)}>
                    <Text style={styles.rowName}>{w.name}</Text>
                    <Text style={styles.rowSub}>{w.dose}</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.rowDetailsBtn, w.done && styles.rowDetailsDone]}
                    onPress={() => go(i, true)}
                  >
                    {w.done ? <Check size={18} color={colors.limeInk} /> : <Info size={18} color={colors.lime} />}
                  </Pressable>
                </View>
              ))}

              <View style={styles.listHeader}>
                <Dumbbell size={15} color={colors.lime} />
                <Text style={styles.listHeaderTitle}>02 / WORKING SETS</Text>
                <Text style={styles.listHeaderMeta}>
                  {completedSets}/{totalSets} sets
                </Text>
              </View>

              {draft.exercises.map((e, i) => (
                <View key={e.name} style={styles.listRow}>
                  <ExercisePhotos name={e.name} compact />
                  <Pressable style={styles.rowMain} onPress={() => go(i + warmups.length)}>
                    <Text style={styles.rowName}>
                      {e.supersetGroup ? `[SS ${e.supersetGroup}] ` : ''}
                      {e.name}
                    </Text>
                    <Text style={styles.rowSub}>
                      {e.sets.length} sets · {e.sets.filter(s => s.done).length} completed
                      {e.kind === 'timed' ? ' · Timed' : ''}
                      {e.note ? ' · Has note' : ''}
                    </Text>
                  </Pressable>
                  <Pressable style={styles.rowDetailsBtn} onPress={() => go(i + warmups.length, true)}>
                    <Info size={18} color={colors.lime} />
                  </Pressable>
                </View>
              ))}

              {draft.exercises.length < 15 ? (
                <Pressable style={styles.addExerciseBtn} onPress={() => setPickerMode('add')}>
                  <Plus size={16} color={colors.lime} />
                  <Text style={styles.addExerciseBtnText}>Add exercise to this session</Text>
                </Pressable>
              ) : null}

              <Text style={styles.footnote}>
                Tap an exercise to log it, or tap ⓘ to see how it’s done. Your place and completed sets save
                automatically.
              </Text>
            </View>
          ) : (
            <View style={styles.singleWrap}>
              <View style={styles.posRow}>
                <Text style={styles.posLeft}>{isWarmup ? 'PREPARE YOUR BODY' : 'MAKE THIS SET COUNT'}</Text>
                <Text style={styles.posRight}>
                  {isWarmup
                    ? `Warm-up ${active + 1} / ${warmups.length}`
                    : `Exercise ${exerciseIndex + 1} / ${draft.exercises.length}`}
                </Text>
              </View>

              <View style={styles.progressRow}>
                {Array.from({ length: total }, (_, i) => {
                  const isCurrent = i === active;
                  const isComplete =
                    i < warmups.length ? warmups[i].done : draft.exercises[i - warmups.length].sets.every(s => s.done);
                  return (
                    <Pressable key={i} style={styles.progressHit} onPress={() => go(i)}>
                      <View
                        style={[
                          styles.progressSegment,
                          isComplete && styles.progressComplete,
                          isCurrent && styles.progressCurrent,
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.focusedTitle}>{name}</Text>

              <View style={styles.tagsRow}>
                <View style={styles.tagChip}>
                  {isWarmup ? <Flame size={12} color={colors.lime} /> : <Dumbbell size={12} color={colors.lime} />}
                  <Text style={styles.tagText}>
                    {isWarmup ? 'Warm-up' : `${exercise?.sets.length ?? 0} working sets`}
                  </Text>
                </View>
                <View style={styles.tagChip}>
                  <Text style={styles.tagText}>{guide?.equipment ?? 'Exercise'}</Text>
                </View>
                {guide ? (
                  <View style={styles.tagChip}>
                    <Text style={styles.tagText}>{guide.muscles.join(' · ')}</Text>
                  </View>
                ) : null}
                {!isWarmup && exercise?.supersetGroup ? (
                  <View style={[styles.tagChip, styles.supersetChip]}>
                    <Link2 size={11} color={colors.lime} />
                    <Text style={[styles.tagText, { color: colors.lime }]}>
                      Superset {exercise.supersetGroup}
                    </Text>
                  </View>
                ) : null}
              </View>

              {!isWarmup && exercise ? (
                <View style={styles.modePillsRow}>
                  <Pressable
                    style={[styles.modePill, isTimedMode && styles.modePillActive]}
                    onPress={toggleExerciseKind}
                  >
                    <Timer size={12} color={isTimedMode ? colors.lime : colors.muted} />
                    <Text style={[styles.modePillText, isTimedMode && { color: colors.lime }]}>
                      {isTimedMode ? 'Timed (sec)' : 'Reps mode'}
                    </Text>
                  </Pressable>
                  {exerciseIndex + 1 < draft.exercises.length || exercise.supersetGroup ? (
                    <Pressable
                      style={[styles.modePill, !!exercise.supersetGroup && styles.modePillActive]}
                      onPress={toggleSupersetWithNext}
                    >
                      <Link2 size={12} color={exercise.supersetGroup ? colors.lime : colors.muted} />
                      <Text style={[styles.modePillText, !!exercise.supersetGroup && { color: colors.lime }]}>
                        {exercise.supersetGroup ? `Unlink SS ${exercise.supersetGroup}` : 'Link Superset'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              <ExercisePhotos name={guideName} />

              <View style={styles.detailTabs}>
                <Pressable
                  style={[styles.detailTab, detailTab === 'log' && styles.detailTabActive]}
                  onPress={() => setDetailTab('log')}
                >
                  <Text style={[styles.detailTabText, detailTab === 'log' && styles.detailTabTextActive]}>
                    {isWarmup ? 'Warm-up' : 'Log sets'}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.detailTab, detailTab === 'guide' && styles.detailTabActive]}
                  onPress={() => setDetailTab('guide')}
                >
                  <Info size={14} color={detailTab === 'guide' ? colors.lime : '#a3ae96'} />
                  <Text style={[styles.detailTabText, detailTab === 'guide' && styles.detailTabTextActive]}>
                    How to do it
                  </Text>
                </Pressable>
                {!isWarmup ? (
                  <View style={styles.toolChipsRow}>
                    <Pressable style={styles.plateBtn} onPress={() => setPickerMode('swap')}>
                      <Shuffle size={13} color={colors.lime} />
                      <Text style={styles.plateBtnText}>Swap</Text>
                    </Pressable>
                    <Pressable
                      style={styles.plateBtn}
                      onPress={() => setPlateWeightKg(maxActiveWeightKg)}
                    >
                      <Calculator size={13} color={colors.lime} />
                      <Text style={styles.plateBtnText}>Plates</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {detailTab === 'guide' ? (
                <View style={styles.guideWrap}>
                  <Text style={styles.guideHeading}>Move with intention.</Text>
                  {warmup ? (
                    <View style={styles.tipBox}>
                      <Text style={styles.tipText}>{warmup.note}</Text>
                    </View>
                  ) : null}
                  <View style={styles.guideList}>
                    {(guide?.instructions ?? ['No guide is available for this saved exercise.']).map((inst, i) => (
                      <View key={i} style={styles.guideItem}>
                        <Text style={styles.guideIdx}>{String(i + 1).padStart(2, '0')}</Text>
                        <Text style={styles.guideBody}>{inst}</Text>
                      </View>
                    ))}
                  </View>
                  <View style={styles.tipBox}>
                    <Text style={styles.tipText}>
                      Use a load you can control through a comfortable range. The weights in the photos are
                      demonstration props, not your target load.
                    </Text>
                  </View>
                  {guide ? (
                    <Pressable
                      style={styles.sourceLink}
                      onPress={() =>
                        void Linking.openURL(
                          `https://github.com/yuhonas/free-exercise-db/blob/main/exercises/${guide.id}.json`
                        )
                      }
                    >
                      <Text style={styles.sourceText}>Photo & technique source · Free Exercise DB ↗</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : warmup ? (
                <View style={styles.warmupPanel}>
                  <View style={styles.warmupDoseRow}>
                    <Flame size={22} color={colors.lime} />
                    <Text style={styles.warmupDoseText}>{warmup.dose}</Text>
                  </View>
                  <Text style={styles.warmupNote}>{warmup.note}</Text>
                  <Pressable
                    style={[styles.warmupCheckBtn, warmup.done && styles.warmupCheckDone]}
                    onPress={completeWarmup}
                  >
                    <Check size={19} color={warmup.done ? colors.limeInk : '#d0e8b6'} />
                    <Text style={[styles.warmupCheckText, warmup.done && styles.warmupCheckTextDone]}>
                      {warmup.done ? 'Warm-up completed' : 'Mark warm-up complete'}
                    </Text>
                  </Pressable>
                  <Pressable style={styles.skipWarmupBtn} onPress={() => go(warmups.length)}>
                    <SkipForward size={15} color={colors.muted} />
                    <Text style={styles.skipWarmupText}>Skip warm-ups → Jump to Exercise 1</Text>
                  </Pressable>
                </View>
              ) : exercise ? (
                <View style={styles.setsWrap}>
                  <Text style={styles.previousText}>
                    {previous
                      ? `Previous: ${previous.sets.map(s => `${formatWeight(s.weight, unit)} × ${s.reps}`).join(' · ')}`
                      : 'First time with this exercise · Choose your starting load'}
                  </Text>

                  {priorRecord && priorRecord.bestWeightKg > 0 ? (
                    <View style={styles.prBanner}>
                      <Trophy size={13} color={colors.lime} />
                      <Text style={styles.prBannerText}>
                        PR: {formatWeight(priorRecord.bestWeightKg, unit)} × {priorRecord.bestWeightReps} · Est. 1RM:{' '}
                        {formatWeight(priorRecord.best1RMKg, unit)}
                      </Text>
                    </View>
                  ) : null}

                  {overload ? (
                    <View style={styles.coachCard}>
                      <View style={styles.coachLeft}>
                        <View style={styles.coachHead}>
                          <Sparkles size={13} color={colors.lime} />
                          <Text style={styles.coachTitle}>
                            Coach ·{' '}
                            {overload.kind === 'weight'
                              ? `Try ${formatWeight(overload.suggestedWeightKg, unit)} × ${overload.suggestedReps}`
                              : overload.headline}
                          </Text>
                        </View>
                        <Text style={styles.coachSub}>{overload.detail}</Text>
                      </View>
                      <Pressable style={styles.coachApplyBtn} onPress={applyOverloadSuggestion}>
                        <Text style={styles.coachApplyText}>{overloadApplied ? 'Applied ✓' : 'Apply'}</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {carryForwardNote && !exercise.note ? (
                    <View style={styles.carryNoteBox}>
                      <StickyNote size={13} color={colors.lime} />
                      <Text style={styles.carryNoteText}>Last cue: {carryForwardNote}</Text>
                    </View>
                  ) : null}

                  {isTimedMode ? (
                    <View style={styles.holdTimerCard}>
                      <View>
                        <Text style={styles.eyebrow}>LIVE HOLD STOPWATCH</Text>
                        <Text style={styles.holdTimerClock}>
                          {Math.floor(holdSec / 60)}:{String(holdSec % 60).padStart(2, '0')}
                        </Text>
                      </View>
                      <View style={styles.holdTimerBtns}>
                        <Pressable
                          style={styles.holdActionBtn}
                          onPress={() => {
                            triggerHaptic('light');
                            setHoldRunning(r => !r);
                          }}
                        >
                          {holdRunning ? (
                            <Pause size={15} color={colors.lime} />
                          ) : (
                            <Play size={15} color={colors.lime} />
                          )}
                          <Text style={styles.holdActionText}>{holdRunning ? 'Pause' : 'Start'}</Text>
                        </Pressable>
                        <Pressable
                          style={[styles.holdLogBtn, holdSec < 1 && styles.disabled]}
                          disabled={holdSec < 1}
                          onPress={logHoldToNextSet}
                        >
                          <Check size={15} color={colors.limeInk} />
                          <Text style={styles.holdLogText}>Log {holdSec}s</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.setHeaderRow}>
                    <Text style={[styles.setHeaderLabel, { width: 38 }]}>SET</Text>
                    <Text style={[styles.setHeaderLabel, { flex: 1 }]}>WEIGHT ({unit.toUpperCase()})</Text>
                    <Text style={[styles.setHeaderLabel, { flex: 1 }]}>
                      {isTimedMode ? 'SECONDS' : 'REPS'}
                    </Text>
                    <Text style={[styles.setHeaderLabel, { width: 48 }]}>DONE</Text>
                    {exercise.sets.length > 1 ? <View style={{ width: 28 }} /> : null}
                  </View>

                  {exercise.sets.map((s, si) => {
                    const set1RM = estimated1RM(s.weight, s.reps);
                    const isNewPR =
                      s.done &&
                      s.weight > 0 &&
                      s.reps > 0 &&
                      (!priorRecord ||
                        s.weight > priorRecord.bestWeightKg ||
                        set1RM > priorRecord.best1RMKg + 0.5);

                    return (
                      <SetRowItem
                        key={`${exercise.name}-${si}-${unit}`}
                        index={si}
                        set={s}
                        prevSet={previous?.sets[si]}
                        unit={unit}
                        isNewPR={isNewPR}
                        canRemove={exercise.sets.length > 1}
                        onCycleTag={() => cycleSetTag(si)}
                        onWeightChangeKg={valKg => updateSet(si, 'weight', valKg)}
                        onRepsChange={reps => {
                          const next = deepClone(draft);
                          next.exercises[exerciseIndex].sets[si].reps = reps;
                          if (reps === 0) next.exercises[exerciseIndex].sets[si].done = false;
                          onChange(next);
                        }}
                        onToggleDone={() => updateSet(si, 'done', !s.done)}
                        onRemove={() => removeSet(si)}
                      />
                    );
                  })}

                  <View style={styles.quickSteppersRow}>
                    <Pressable
                      style={styles.stepperChip}
                      onPress={() => stepAllPendingWeights(unit === 'kg' ? -2.5 : -5)}
                    >
                      <Text style={styles.stepperChipText}>
                        {unit === 'kg' ? '-2.5 kg' : '-5 lbs'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.stepperChip}
                      onPress={() => stepAllPendingWeights(unit === 'kg' ? 2.5 : 5)}
                    >
                      <Text style={styles.stepperChipText}>
                        {unit === 'kg' ? '+2.5 kg' : '+5 lbs'}
                      </Text>
                    </Pressable>
                    {exercise.sets.length >= 2 ? (
                      <Pressable style={styles.stepperChip} onPress={copyFirstSetToAll}>
                        <Copy size={12} color={colors.lime} />
                        <Text style={styles.stepperChipText}>Copy Set 1 → All</Text>
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.setActionsRow}>
                    <Pressable
                      style={[styles.addSetBtn, exercise.sets.length >= 12 && styles.disabled]}
                      disabled={exercise.sets.length >= 12}
                      onPress={addSet}
                    >
                      <Plus size={15} color={colors.lime} />
                      <Text style={styles.addSetText}>Add set</Text>
                    </Pressable>
                    <Text style={styles.tagHint}>Tap set # for Drop (D) / Failure (F)</Text>
                  </View>

                  <View style={styles.noteCard}>
                    <View style={styles.noteHead}>
                      <StickyNote size={13} color={colors.lime} />
                      <Text style={styles.noteTitle}>Exercise note</Text>
                    </View>
                    <TextInput
                      style={styles.noteInput}
                      placeholder={carryForwardNote || 'Add seat setting, form cue, or next-session target…'}
                      placeholderTextColor="#6e736b"
                      value={exercise.note ?? ''}
                      onChangeText={updateExerciseNote}
                    />
                  </View>

                  <Text style={styles.footnote}>
                    Check a set after you finish it to start your rest timer. 0 {unit} is available for bodyweight work.
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>

        <View style={[styles.controls, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {reviewFinish ? (
            <View style={styles.reviewBox}>
              <Text style={styles.reviewTitle}>Save this partial session?</Text>
              <Text style={styles.reviewText}>
                {completedSets} of {totalSets} sets will be saved. Unchecked sets are excluded.
              </Text>
              <View style={styles.navRow}>
                <Pressable style={styles.navSecondary} onPress={() => setReviewFinish(false)}>
                  <Text style={styles.navSecondaryText}>Keep training</Text>
                </Pressable>
                <Pressable
                  style={styles.navPrimary}
                  onPress={() => {
                    triggerHaptic('success');
                    onFinish();
                  }}
                >
                  <Text style={styles.navPrimaryText}>
                    Save {completedSets} {completedSets === 1 ? 'set' : 'sets'}
                  </Text>
                  <Check size={17} color={colors.limeInk} />
                </Pressable>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.totalsRow}>
                <Text style={styles.totalsLeft}>
                  {completedSets}/{totalSets} sets · {warmupsDone}/{warmups.length} warm-ups
                </Text>
                <Text style={styles.totalsVolume}>{formatVolume(volume(draft), unit)}</Text>
              </View>

              {view === 'single' ? (
                <View style={styles.navRow}>
                  <Pressable
                    style={[styles.navSecondary, active === 0 && styles.disabled]}
                    disabled={active === 0}
                    onPress={() => go(active - 1)}
                  >
                    <ArrowLeft size={16} color={colors.textSoft} />
                    <Text style={styles.navSecondaryText}>Previous</Text>
                  </Pressable>

                  {active < total - 1 ? (
                    <Pressable style={styles.navPrimary} onPress={() => go(active + 1)}>
                      <Text style={styles.navPrimaryText}>
                        {active === warmups.length - 1
                          ? 'Start working sets'
                          : isWarmup
                            ? 'Next warm-up'
                            : 'Next exercise'}
                      </Text>
                      <ArrowRight size={16} color={colors.limeInk} />
                    </Pressable>
                  ) : (
                    <Pressable
                      style={[styles.navPrimary, !completedSets && styles.disabled]}
                      disabled={!completedSets}
                      onPress={attemptFinish}
                    >
                      <Text style={styles.navPrimaryText}>Finish workout</Text>
                      <Check size={17} color={colors.limeInk} />
                    </Pressable>
                  )}
                </View>
              ) : (
                <Pressable style={styles.navPrimaryFull} onPress={() => go(active)}>
                  <Text style={styles.navPrimaryText}>Continue one at a time</Text>
                  <ChevronRight size={18} color={colors.limeInk} />
                </Pressable>
              )}

              {view === 'all' || active < total - 1 ? (
                <Pressable
                  style={[styles.finishEarlyBtn, !completedSets && styles.disabled]}
                  disabled={!completedSets}
                  onPress={attemptFinish}
                >
                  <Text style={styles.finishEarlyText}>Finish & save workout</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      <PlateCalculatorModal
        visible={plateWeightKg !== null}
        initialWeightKg={plateWeightKg ?? settings.barbellWeightKg}
        unit={unit}
        barWeightKg={settings.barbellWeightKg}
        onClose={() => setPlateWeightKg(null)}
      />

      <SheetModal
        visible={pickerMode !== null}
        title={pickerMode === 'swap' ? `Swap ${exercise?.name ?? 'exercise'}` : 'Add exercise'}
        eyebrow={pickerMode === 'swap' ? 'BUSY GYM · QUICK SWAP' : 'MID-SESSION ADD'}
        onClose={() => setPickerMode(null)}
      >
        <View style={{ gap: 14 }}>
          {pickerMode === 'swap' && exercise ? (
            (() => {
              const quickAlts = alternativesFor(
                exercise.name,
                draft.exercises.map(e => e.name)
              ).filter(a => a !== exercise.name);
              return quickAlts.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <Text style={styles.eyebrow}>RECOMMENDED ALTERNATIVES</Text>
                  <View style={styles.altChipGrid}>
                    {quickAlts.map(alt => (
                      <Pressable
                        key={alt}
                        style={styles.altChip}
                        onPress={() => handlePickMidSessionExercise(alt)}
                      >
                        <Text style={styles.altChipText}>{alt}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null;
            })()
          ) : null}
          <ExerciseGallery
            customExercises={customExercises}
            selected={draft.exercises.map(e => e.name)}
            onView={handlePickMidSessionExercise}
            onToggle={handlePickMidSessionExercise}
          />
        </View>
      </SheetModal>
    </Modal>
  );
}

function SetRowItem({
  index,
  set,
  prevSet,
  unit,
  isNewPR,
  canRemove,
  onCycleTag,
  onWeightChangeKg,
  onRepsChange,
  onToggleDone,
  onRemove,
}: {
  index: number;
  set: SetLog;
  prevSet?: SetLog;
  unit: WeightUnit;
  isNewPR: boolean;
  canRemove: boolean;
  onCycleTag: () => void;
  onWeightChangeKg: (valKg: number) => void;
  onRepsChange: (val: number) => void;
  onToggleDone: () => void;
  onRemove: () => void;
}) {
  const [weightText, setWeightText] = useState(String(kgToDisplay(set.weight, unit)));
  const [repsText, setRepsText] = useState(String(set.reps));
  const [weightFocused, setWeightFocused] = useState(false);
  const [repsFocused, setRepsFocused] = useState(false);

  useEffect(() => {
    if (!weightFocused) {
      setWeightText(String(kgToDisplay(set.weight, unit)));
    }
  }, [set.weight, unit, weightFocused]);

  useEffect(() => {
    if (!repsFocused) {
      setRepsText(String(set.reps));
    }
  }, [set.reps, repsFocused]);

  const tag = set.tag ?? 'normal';
  const tagText = tag === 'drop' ? 'D' : tag === 'failure' ? 'F' : String(index + 1);

  return (
    <View style={styles.setItemWrap}>
      <View style={styles.setRow}>
        <Pressable
          style={[
            styles.setNumBadge,
            tag === 'drop' && styles.tagDrop,
            tag === 'failure' && styles.tagFailure,
          ]}
          onPress={onCycleTag}
        >
          <Text
            style={[
              styles.setNumText,
              tag === 'drop' && { color: '#ffd166' },
              tag === 'failure' && { color: '#ff7b7b' },
            ]}
          >
            {tagText}
          </Text>
        </Pressable>

        <TextInput
          style={[styles.setInput, set.done && styles.setInputDone]}
          keyboardType="decimal-pad"
          selectTextOnFocus
          value={weightText}
          onFocus={() => setWeightFocused(true)}
          onChangeText={t => {
            const clean = t.replace(',', '.');
            setWeightText(clean);
            const parsed = Number(clean);
            if (clean.trim() === '') {
              onWeightChangeKg(0);
            } else if (Number.isFinite(parsed)) {
              onWeightChangeKg(Math.max(0, Math.min(2000, displayToKg(parsed, unit))));
            }
          }}
          onBlur={() => {
            setWeightFocused(false);
            setWeightText(String(kgToDisplay(set.weight, unit)));
          }}
        />

        <TextInput
          style={[styles.setInput, set.done && styles.setInputDone]}
          keyboardType="number-pad"
          selectTextOnFocus
          value={repsText}
          onFocus={() => setRepsFocused(true)}
          onChangeText={t => {
            setRepsText(t);
            const parsed = Number(t);
            if (t.trim() === '') {
              onRepsChange(0);
            } else if (Number.isFinite(parsed)) {
              onRepsChange(Math.max(0, Math.min(500, Math.floor(parsed))));
            }
          }}
          onBlur={() => {
            setRepsFocused(false);
            setRepsText(String(set.reps));
          }}
        />

        <Pressable
          style={[styles.checkBtn, set.done && styles.checkBtnDone, set.reps < 1 && styles.disabled]}
          disabled={set.reps < 1}
          onPress={onToggleDone}
        >
          <Check size={19} color={set.done ? colors.limeInk : '#839474'} />
        </Pressable>

        {canRemove ? (
          <Pressable style={styles.removeSetBtn} onPress={onRemove} accessibilityLabel={`Remove set ${index + 1}`}>
            <Trash2 size={14} color="#8f8f96" />
          </Pressable>
        ) : null}
      </View>

      {prevSet && !isNewPR ? (
        <Text style={styles.prevSetHint}>
          Last: {formatWeight(prevSet.weight, unit)} × {prevSet.reps}
        </Text>
      ) : null}

      {isNewPR ? (
        <View style={styles.inlinePR}>
          <Trophy size={11} color={colors.lime} />
          <Text style={styles.inlinePRText}>
            NEW PR · Est. 1RM {formatWeight(estimated1RM(set.weight, set.reps), unit)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#a4aa9d',
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  elapsedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  elapsedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.lime,
    fontVariant: ['tabular-nums'],
  },
  toolChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
  },
  addExerciseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.limeBorder,
    backgroundColor: 'rgba(199,250,101,0.06)',
    marginTop: 10,
  },
  addExerciseBtnText: {
    color: colors.lime,
    fontSize: 13,
    fontWeight: '700',
  },
  skipWarmupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  skipWarmupText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  quickSteppersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 4,
  },
  stepperChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  stepperChipText: {
    color: colors.textSoft,
    fontSize: 11.5,
    fontWeight: '700',
  },
  prevSetHint: {
    fontSize: 10.5,
    color: '#8f9c82',
    paddingLeft: 44,
  },
  altChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  altChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  altChipText: {
    color: colors.lime,
    fontSize: 12.5,
    fontWeight: '700',
  },
  supersetChip: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  modePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  modePillActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  modePillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.muted,
  },
  holdTimerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 13,
    borderRadius: 16,
    backgroundColor: colors.cyanSoft,
    borderWidth: 1,
    borderColor: colors.cyanBorder,
  },
  holdTimerClock: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.cyan,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  holdTimerBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  holdActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  holdActionText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  holdLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: colors.lime,
  },
  holdLogText: {
    color: colors.limeInk,
    fontSize: 12,
    fontWeight: '800',
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.text,
    marginTop: 3,
    letterSpacing: -0.7,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewSwitch: {
    flexDirection: 'row',
    backgroundColor: '#303033',
    borderRadius: 13,
    padding: 4,
    marginHorizontal: 18,
    marginBottom: 8,
    gap: 4,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 10,
  },
  switchBtnActive: {
    backgroundColor: '#5a5c55',
  },
  switchText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#b4baa8',
  },
  switchTextActive: {
    color: colors.text,
  },
  switchCount: {
    fontSize: 10,
    color: colors.lime,
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.35)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  allWrap: {
    gap: 8,
  },
  overviewTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginTop: 4,
  },
  overviewSub: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 4,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 12,
    marginBottom: 4,
  },
  listHeaderTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.lime,
  },
  listHeaderMeta: {
    marginLeft: 'auto',
    fontSize: 11,
    color: '#a2af95',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  rowSub: {
    fontSize: 11,
    color: '#a0ad91',
    marginTop: 3,
  },
  rowDetailsBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowDetailsDone: {
    backgroundColor: colors.lime,
    borderColor: colors.lime,
  },
  singleWrap: {
    gap: 10,
  },
  posRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  posLeft: {
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '700',
    color: '#a2b48e',
  },
  posRight: {
    fontSize: 11,
    color: '#becfa9',
    fontWeight: '600',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
  },
  progressHit: {
    flex: 1,
    paddingVertical: 8,
  },
  progressSegment: {
    height: 3.5,
    borderRadius: 3,
    backgroundColor: '#39432e',
  },
  progressComplete: {
    backgroundColor: '#749c46',
  },
  progressCurrent: {
    backgroundColor: colors.lime,
  },
  focusedTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.7,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  tagText: {
    fontSize: 10,
    color: '#b4c2a4',
    textTransform: 'capitalize',
  },
  detailTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderStrong,
    marginTop: 4,
  },
  detailTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  detailTabActive: {
    borderBottomColor: colors.lime,
  },
  detailTabText: {
    fontSize: 14,
    color: '#a3ae96',
    fontWeight: '600',
  },
  detailTabTextActive: {
    color: colors.lime,
  },
  plateBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  plateBtnText: {
    fontSize: 11,
    color: colors.lime,
    fontWeight: '700',
  },
  guideWrap: {
    paddingTop: 12,
    gap: 14,
  },
  guideHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  guideList: {
    gap: 12,
  },
  guideItem: {
    flexDirection: 'row',
    gap: 10,
  },
  guideIdx: {
    color: colors.lime,
    fontSize: 12,
    fontWeight: '700',
    width: 22,
    fontVariant: ['tabular-nums'],
  },
  guideBody: {
    flex: 1,
    color: '#c8c8cd',
    fontSize: 14,
    lineHeight: 22,
  },
  tipBox: {
    backgroundColor: '#27331f',
    borderRadius: 12,
    padding: 13,
  },
  tipText: {
    color: '#b4c8a0',
    fontSize: 12,
    lineHeight: 19,
  },
  sourceLink: {
    paddingVertical: 8,
  },
  sourceText: {
    color: '#98af82',
    fontSize: 11,
  },
  warmupPanel: {
    paddingTop: 12,
    gap: 12,
  },
  warmupDoseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  warmupDoseText: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.lime,
  },
  warmupNote: {
    fontSize: 14,
    lineHeight: 22,
    color: '#adbba0',
  },
  warmupCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#536d39',
    backgroundColor: '#2a3921',
    marginTop: 6,
  },
  warmupCheckDone: {
    backgroundColor: colors.lime,
    borderColor: colors.lime,
  },
  warmupCheckText: {
    color: '#d0e8b6',
    fontSize: 14,
    fontWeight: '700',
  },
  warmupCheckTextDone: {
    color: colors.limeInk,
  },
  setsWrap: {
    paddingTop: 10,
    gap: 10,
  },
  previousText: {
    fontSize: 12,
    color: '#9cae86',
    lineHeight: 18,
  },
  prBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  prBannerText: {
    fontSize: 11,
    color: colors.lime,
    fontWeight: '700',
  },
  coachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(199,250,101,0.08)',
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  coachLeft: {
    flex: 1,
    gap: 3,
  },
  coachHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  coachTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.lime,
  },
  coachSub: {
    fontSize: 11,
    color: '#c2cfb3',
  },
  coachApplyBtn: {
    paddingHorizontal: 12,
    minHeight: 34,
    borderRadius: 9,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coachApplyText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.limeInk,
  },
  carryNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  carryNoteText: {
    flex: 1,
    fontSize: 12,
    color: '#d0d8c5',
  },
  setHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  setHeaderLabel: {
    fontSize: 9,
    letterSpacing: 1,
    color: '#a6b198',
    textAlign: 'center',
    fontWeight: '700',
  },
  setItemWrap: {
    gap: 4,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setNumBadge: {
    width: 38,
    height: 46,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagDrop: {
    backgroundColor: 'rgba(255,209,102,0.14)',
    borderColor: 'rgba(255,209,102,0.45)',
  },
  tagFailure: {
    backgroundColor: 'rgba(255,123,123,0.14)',
    borderColor: 'rgba(255,123,123,0.45)',
  },
  setNumText: {
    color: '#a6b198',
    fontWeight: '800',
    fontSize: 13,
  },
  setInput: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 10,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  setInputDone: {
    borderColor: '#668b3d',
  },
  checkBtn: {
    width: 48,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#30342b',
    borderWidth: 1,
    borderColor: '#455338',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDone: {
    backgroundColor: colors.lime,
    borderColor: colors.lime,
  },
  removeSetBtn: {
    width: 28,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlinePR: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 46,
  },
  inlinePRText: {
    fontSize: 10,
    color: colors.lime,
    fontWeight: '700',
  },
  setActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    minHeight: 38,
    borderRadius: 11,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  addSetText: {
    fontSize: 12,
    color: colors.lime,
    fontWeight: '700',
  },
  tagHint: {
    fontSize: 10,
    color: colors.muted,
    flex: 1,
    textAlign: 'right',
  },
  noteCard: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  noteHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noteTitle: {
    fontSize: 11,
    color: '#b4c2a4',
    fontWeight: '700',
  },
  noteInput: {
    color: colors.text,
    fontSize: 13,
    minHeight: 36,
    paddingVertical: 4,
  },
  footnote: {
    fontSize: 11,
    color: '#94a186',
    lineHeight: 18,
    marginTop: 4,
  },
  controls: {
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
    backgroundColor: '#202022',
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 10,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalsLeft: {
    fontSize: 12,
    color: '#adbc9c',
  },
  totalsVolume: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.lime,
    fontVariant: ['tabular-nums'],
  },
  navRow: {
    flexDirection: 'row',
    gap: 10,
  },
  navSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    minWidth: 102,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  navSecondaryText: {
    color: colors.textSoft,
    fontSize: 13,
    fontWeight: '600',
  },
  navPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: colors.lime,
  },
  navPrimaryFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: colors.lime,
  },
  navPrimaryText: {
    color: colors.limeInk,
    fontSize: 13,
    fontWeight: '700',
  },
  finishEarlyBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
  },
  finishEarlyText: {
    color: '#adbc9c',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  reviewBox: {
    gap: 10,
  },
  reviewTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  reviewText: {
    fontSize: 12,
    color: '#a7b899',
    lineHeight: 18,
  },
  flex1: {
    flex: 1,
  },
  disabled: {
    opacity: 0.4,
  },
});
