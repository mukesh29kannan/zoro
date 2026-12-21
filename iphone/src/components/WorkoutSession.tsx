import React, { useRef, useState } from 'react';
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
import { ArrowLeft, ArrowRight, Check, ChevronRight, Dumbbell, Flame, Info, List, X } from 'lucide-react-native';
import { exerciseCatalog } from '../lib/exercise-catalog';
import { homeExerciseNames } from '../lib/exercise-names';
import { deepClone } from '../lib/id';
import { triggerHaptic } from '../lib/native-files';
import { volume, warmupsFor, type Draft, type Session, type SetLog } from '../lib/training';
import { ExercisePhotos } from './ExercisePhotos';
import WorkoutEncouragement from './WorkoutEncouragement';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  draft: Draft;
  sessions: Session[];
  userName?: string;
  initialView: 'single' | 'all';
  onChange: (draft: Draft) => void;
  onClose: () => void;
  onFinish: () => void;
};

export default function WorkoutSession({
  visible,
  draft: savedDraft,
  sessions,
  userName,
  initialView,
  onChange,
  onClose,
  onFinish,
}: Props) {
  const insets = useSafeAreaInsets();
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
  const scrollRef = useRef<ScrollView>(null);

  const isWarmup = active < warmups.length;
  const warmup = isWarmup ? warmups[active] : null;
  const exerciseIndex = active - warmups.length;
  const exercise = isWarmup ? null : draft.exercises[exerciseIndex];
  const guideName = warmup?.guideName ?? exercise?.name ?? '';
  const name = warmup?.name ?? exercise?.name ?? '';
  const guide = exerciseCatalog[guideName];
  const previous = [...sessions]
    .reverse()
    .flatMap(s => s.exercises)
    .find(e => e.name === exercise?.name);
  const completedSets = draft.exercises.flatMap(e => e.sets).filter(s => s.done).length;
  const totalSets = draft.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const warmupsDone = warmups.filter(w => w.done).length;

  function go(index: number, info = false) {
    onChange({ ...draft, activeIndex: Math.max(0, Math.min(index, total - 1)) });
    setView('single');
    setDetailTab(info ? 'guide' : 'log');
    setReviewFinish(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function updateSet(setIndex: number, field: keyof SetLog, value: number | boolean) {
    const next = deepClone(draft);
    Object.assign(next.exercises[exerciseIndex].sets[setIndex], { [field]: value });
    if (field === 'done' && value === true) triggerHaptic('medium');
    onChange(next);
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

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}
      >
        <View style={styles.heading}>
          <View style={styles.flex1}>
            <Text style={styles.eyebrow}>
              {draft.rotation ? `WEEK ${draft.rotation}` : 'SAVED SESSION'} · YOUR TRAINING SESSION
            </Text>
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
                    <Text style={styles.rowName}>{e.name}</Text>
                    <Text style={styles.rowSub}>
                      {e.sets.length} sets · {e.sets.filter(s => s.done).length} completed
                    </Text>
                  </Pressable>
                  <Pressable style={styles.rowDetailsBtn} onPress={() => go(i + warmups.length, true)}>
                    <Info size={18} color={colors.lime} />
                  </Pressable>
                </View>
              ))}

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
              </View>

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
                </View>
              ) : exercise ? (
                <View style={styles.setsWrap}>
                  <Text style={styles.previousText}>
                    {previous
                      ? `Previous: ${previous.sets.map(s => `${s.weight} kg × ${s.reps}`).join(' · ')}`
                      : 'First time with this exercise · Choose your starting load'}
                  </Text>

                  <View style={styles.setHeaderRow}>
                    <Text style={[styles.setHeaderLabel, { width: 32 }]}>SET</Text>
                    <Text style={[styles.setHeaderLabel, { flex: 1 }]}>WEIGHT (KG)</Text>
                    <Text style={[styles.setHeaderLabel, { flex: 1 }]}>REPS</Text>
                    <Text style={[styles.setHeaderLabel, { width: 48 }]}>DONE</Text>
                  </View>

                  {exercise.sets.map((s, si) => (
                    <SetRowItem
                      key={`${exercise.name}-${si}`}
                      index={si}
                      set={s}
                      onWeightChange={val => updateSet(si, 'weight', val)}
                      onRepsChange={reps => {
                        const next = deepClone(draft);
                        next.exercises[exerciseIndex].sets[si].reps = reps;
                        if (reps === 0) next.exercises[exerciseIndex].sets[si].done = false;
                        onChange(next);
                      }}
                      onToggleDone={() => updateSet(si, 'done', !s.done)}
                    />
                  ))}

                  <Text style={styles.footnote}>
                    Check a set only after you finish it. 0 kg is available for bodyweight work.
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
                <Text style={styles.totalsVolume}>{volume(draft).toLocaleString()} kg</Text>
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
    </Modal>
  );
}

function SetRowItem({
  index,
  set,
  onWeightChange,
  onRepsChange,
  onToggleDone,
}: {
  index: number;
  set: SetLog;
  onWeightChange: (val: number) => void;
  onRepsChange: (val: number) => void;
  onToggleDone: () => void;
}) {
  const [weightText, setWeightText] = useState(String(set.weight));
  const [repsText, setRepsText] = useState(String(set.reps));

  return (
    <View style={styles.setRow}>
      <Text style={styles.setNum}>{index + 1}</Text>
      <TextInput
        style={[styles.setInput, set.done && styles.setInputDone]}
        keyboardType="decimal-pad"
        value={weightText}
        onChangeText={t => {
          const clean = t.replace(',', '.');
          setWeightText(clean);
          const parsed = Number(clean);
          if (clean.trim() === '') {
            onWeightChange(0);
          } else if (Number.isFinite(parsed)) {
            onWeightChange(Math.max(0, Math.min(2000, parsed)));
          }
        }}
        onBlur={() => setWeightText(String(set.weight))}
      />
      <TextInput
        style={[styles.setInput, set.done && styles.setInputDone]}
        keyboardType="number-pad"
        value={repsText}
        onChangeText={t => {
          setRepsText(t);
          const parsed = Number(t);
          if (t.trim() === '') {
            onRepsChange(0);
          } else if (Number.isFinite(parsed)) {
            onRepsChange(Math.max(0, Math.min(500, Math.floor(parsed))));
          }
        }}
        onBlur={() => setRepsText(String(set.reps))}
      />
      <Pressable
        style={[styles.checkBtn, set.done && styles.checkBtnDone, set.reps < 1 && styles.disabled]}
        disabled={set.reps < 1}
        onPress={onToggleDone}
      >
        <Check size={19} color={set.done ? colors.limeInk : '#839474'} />
      </Pressable>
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
    paddingVertical: 14,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: '#a4aa9d',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    marginTop: 4,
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
    marginBottom: 10,
    gap: 4,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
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
    gap: 6,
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
    marginBottom: 6,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 14,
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
    paddingVertical: 10,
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
    gap: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderStrong,
    marginTop: 4,
  },
  detailTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 46,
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
    paddingTop: 12,
    gap: 10,
  },
  previousText: {
    fontSize: 12,
    color: '#9cae86',
    lineHeight: 18,
  },
  setHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  setHeaderLabel: {
    fontSize: 9,
    letterSpacing: 1,
    color: '#a6b198',
    textAlign: 'center',
    fontWeight: '700',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setNum: {
    width: 32,
    textAlign: 'center',
    color: '#a6b198',
    fontWeight: '700',
    fontSize: 14,
  },
  setInput: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  setInputDone: {
    borderColor: '#668b3d',
  },
  checkBtn: {
    width: 48,
    height: 48,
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
  footnote: {
    fontSize: 11,
    color: '#94a186',
    lineHeight: 18,
    marginTop: 10,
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
