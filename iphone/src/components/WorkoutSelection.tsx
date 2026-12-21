import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Check, ChevronDown, ChevronUp, Flame, RotateCcw, Shuffle } from 'lucide-react-native';
import { warmupsFor, type Draft } from '../lib/training';
import { homeExerciseNames } from '../lib/exercise-names';
import { alternativesFor } from '../lib/workout-selection';
import type { ProgramDay } from '../lib/programs';
import { triggerHaptic } from '../lib/native-files';
import { ExercisePhotos } from './ExercisePhotos';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  name: string;
  initialExercises: string[];
  days: (ProgramDay | null)[];
  activeDay: number;
  ready: boolean;
  draft: Draft | null;
  onDayChange: (index: number) => void;
  onProceed: (exercises: string[]) => void;
  onResume: () => void;
  onView: (name: string) => void;
};

export default function WorkoutSelection({
  name,
  initialExercises,
  days,
  activeDay,
  ready,
  draft,
  onDayChange,
  onProceed,
  onResume,
  onView,
}: Props) {
  const [exercises, setExercises] = useState(() => [...initialExercises]);
  const [expanded, setExpanded] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);

  const warmups = warmupsFor(name, exercises[0], exercises.every(n => homeExerciseNames.includes(n)));
  const defaults = initialExercises;
  const changed = exercises.some((e, i) => e !== defaults[i]);

  function swap(index: number, value: string) {
    triggerHaptic('light');
    setExercises(current => current.map((e, i) => (i === index ? value : e)));
    setConfirmReplace(false);
    setSwapIndex(null);
  }

  const swapOptions = swapIndex !== null ? alternativesFor(exercises[swapIndex], exercises) : [];

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.flex1}>
          <Text style={styles.eyebrow}>TODAY’S TRAINING · YOUR CHOICE</Text>
          <Text style={styles.title}>{name === 'Legs' ? 'Leg day' : `${name} session`}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{changed ? 'CUSTOM ROUTINE' : 'MAIN ROUTINE'}</Text>
        </View>
      </View>

      <Text style={styles.intro}>Review your routine, make it yours, then get started.</Text>

      <View style={styles.warmupBox}>
        <Flame size={18} color={colors.lime} />
        <View style={styles.flex1}>
          <Text style={styles.warmupTitle}>Warm up first</Text>
          <Text style={styles.warmupText}>{warmups.map(w => w.name).join(' → ')}</Text>
        </View>
      </View>

      <View style={styles.exerciseList}>
        {exercises.map((exercise, index) => (
          <Pressable
            key={`${index}-${exercise}`}
            style={({ pressed }) => [styles.exerciseCard, pressed && styles.pressed]}
            onPress={() => onView(exercise)}
          >
            <ExercisePhotos name={exercise} compact />
            <View style={styles.exerciseInfo}>
              <Text style={styles.exerciseNum}>0{index + 1}</Text>
              <Text style={styles.exerciseName}>{exercise}</Text>
              <Text style={styles.exerciseSub}>3 working sets · View details ↗</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <View style={styles.actionsRow}>
        <Pressable style={styles.secondaryBtn} onPress={() => setExpanded(v => !v)}>
          <Shuffle size={16} color={colors.textSoft} />
          <Text style={styles.secondaryText}>View Alternate Workouts</Text>
          {expanded ? <ChevronUp size={16} color={colors.muted} /> : <ChevronDown size={16} color={colors.muted} />}
        </Pressable>

        {changed ? (
          <Pressable
            style={styles.resetBtn}
            onPress={() => {
              setExercises(defaults);
              setConfirmReplace(false);
            }}
          >
            <RotateCcw size={14} color={colors.lime} />
            <Text style={styles.resetText}>Reset exercises</Text>
          </Pressable>
        ) : null}
      </View>

      {expanded ? (
        <View style={styles.altBox}>
          <Text style={styles.altHeading}>Choose a different day</Text>
          <Text style={styles.altMuted}>
            Your weekly split stays the same. This changes the session you’re about to start.
          </Text>

          <View style={styles.splitChoices}>
            {days.map((day, i) =>
              day ? (
                <Pressable
                  key={i}
                  style={[styles.splitChoice, activeDay === i && styles.splitChoiceActive]}
                  onPress={() => {
                    if (i !== activeDay) {
                      triggerHaptic('light');
                      onDayChange(i);
                    }
                  }}
                >
                  <Text
                    style={[styles.splitChoiceText, activeDay === i && styles.splitChoiceTextActive]}
                    numberOfLines={1}
                  >
                    {day.name}
                  </Text>
                </Pressable>
              ) : null
            )}
          </View>

          <Text style={[styles.altHeading, { marginTop: 14 }]}>Swap individual exercises</Text>
          <Text style={styles.altMuted}>
            Choose a variation for each slot. An exercise already selected elsewhere is excluded.
          </Text>

          <View style={styles.swapsList}>
            {exercises.map((exercise, index) => {
              const options = alternativesFor(exercise, exercises);
              const disabled = options.length <= 1;
              return (
                <View key={index} style={styles.swapItem}>
                  <Text style={styles.swapLabel}>
                    <Text style={styles.swapIdx}>0{index + 1} </Text>
                    {exercise}
                  </Text>
                  <Pressable
                    style={[styles.swapSelect, disabled && styles.disabled]}
                    disabled={disabled}
                    onPress={() => setSwapIndex(index)}
                  >
                    <Text style={styles.swapSelectText} numberOfLines={1}>
                      {exercise}
                    </Text>
                    <ChevronDown size={15} color={colors.muted} />
                  </Pressable>
                  {disabled ? (
                    <Text style={styles.swapNote}>No alternative for this slot in the current library.</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.proceedBox}>
        <View>
          <Text style={styles.proceedTitle}>
            {name} · {exercises.length} exercises
          </Text>
          <Text style={styles.proceedSub}>3 warm-ups · {exercises.length * 3} working sets · saved when you start</Text>
        </View>
        <Pressable
          style={[styles.primaryBtn, !ready && styles.disabled]}
          disabled={!ready}
          onPress={() => {
            triggerHaptic('medium');
            if (draft) setConfirmReplace(true);
            else onProceed(exercises);
          }}
        >
          <Text style={styles.primaryText}>Start Workout</Text>
          <ArrowRight size={18} color={colors.limeInk} />
        </Pressable>
      </View>

      {draft ? (
        <View style={styles.existingDraft}>
          <Text style={styles.existingText}>
            You have an unfinished <Text style={styles.bold}>{draft.name}</Text> session.
          </Text>
          <Pressable style={styles.resumeBtn} disabled={!ready} onPress={onResume}>
            <Text style={styles.resumeText}>Resume saved workout</Text>
            <ArrowRight size={15} color={colors.lime} />
          </Pressable>
        </View>
      ) : null}

      {confirmReplace ? (
        <View style={styles.replaceBox}>
          <Text style={styles.replaceTitle}>Start this routine instead?</Text>
          <Text style={styles.replaceText}>
            Your unfinished {draft?.name} draft will be replaced. Completed workout history stays saved.
          </Text>
          <View style={styles.replaceActions}>
            <Pressable style={styles.secondaryBtnSmall} onPress={() => setConfirmReplace(false)}>
              <Text style={styles.secondaryText}>Keep draft</Text>
            </Pressable>
            <Pressable
              style={styles.primaryBtnSmall}
              onPress={() => {
                setConfirmReplace(false);
                onProceed(exercises);
              }}
            >
              <Text style={styles.primaryText}>Replace draft & start</Text>
              <ArrowRight size={15} color={colors.limeInk} />
            </Pressable>
          </View>
        </View>
      ) : null}

      <SheetModal
        visible={swapIndex !== null}
        title={swapIndex !== null ? `Swap exercise 0${swapIndex + 1}` : 'Swap exercise'}
        eyebrow="MOVEMENT ALTERNATIVES"
        onClose={() => setSwapIndex(null)}
      >
        <View style={{ gap: 6 }}>
          {swapOptions.map(option => {
            const selected = swapIndex !== null && exercises[swapIndex] === option;
            return (
              <Pressable
                key={option}
                style={[styles.optionRow, selected && styles.optionRowSelected]}
                onPress={() => swapIndex !== null && swap(swapIndex, option)}
              >
                <Text style={[styles.optionRowText, selected && styles.optionRowTextSelected]}>{option}</Text>
                {selected ? <Check size={18} color={colors.lime} /> : null}
              </Pressable>
            );
          })}
        </View>
      </SheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#21251f',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 26,
    padding: 18,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrow: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#a4aa9d',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginTop: 6,
    letterSpacing: -0.5,
  },
  badge: {
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  badgeText: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.lime,
  },
  intro: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 20,
  },
  warmupBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 15,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  warmupTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  warmupText: {
    fontSize: 11,
    color: '#a0af90',
    marginTop: 4,
    lineHeight: 17,
  },
  exerciseList: {
    gap: 8,
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#101113',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 9,
  },
  exerciseInfo: {
    flex: 1,
    minWidth: 0,
  },
  exerciseNum: {
    fontSize: 10,
    color: colors.lime,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  exerciseName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  exerciseSub: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 4,
  },
  actionsRow: {
    gap: 8,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 14,
  },
  secondaryBtnSmall: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  secondaryText: {
    color: colors.textSoft,
    fontSize: 13,
    fontWeight: '600',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 6,
  },
  resetText: {
    color: colors.lime,
    fontSize: 12,
    fontWeight: '600',
  },
  altBox: {
    borderRadius: 18,
    backgroundColor: 'rgba(17,17,19,0.75)',
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 8,
  },
  altHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  altMuted: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  splitChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    backgroundColor: '#28282b',
    padding: 4,
    borderRadius: 14,
    marginTop: 4,
  },
  splitChoice: {
    flexGrow: 1,
    minWidth: '28%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  splitChoiceActive: {
    backgroundColor: '#4b4c48',
  },
  splitChoiceText: {
    fontSize: 11,
    color: '#b4b8ae',
    fontWeight: '600',
  },
  splitChoiceTextActive: {
    color: colors.text,
  },
  swapsList: {
    gap: 12,
    marginTop: 6,
  },
  swapItem: {
    gap: 6,
  },
  swapLabel: {
    fontSize: 13,
    color: colors.text,
    fontWeight: '500',
  },
  swapIdx: {
    color: colors.lime,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  swapSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 13,
  },
  swapSelectText: {
    color: colors.text,
    fontSize: 14,
    flex: 1,
  },
  swapNote: {
    fontSize: 11,
    color: colors.muted,
  },
  proceedBox: {
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  proceedTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  proceedSub: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 3,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.lime,
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 20,
  },
  primaryBtnSmall: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.lime,
    minHeight: 46,
    borderRadius: 13,
    paddingHorizontal: 12,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  existingDraft: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    gap: 4,
  },
  existingText: {
    fontSize: 13,
    color: colors.muted,
  },
  bold: {
    color: colors.text,
    fontWeight: '700',
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  resumeText: {
    color: colors.lime,
    fontSize: 13,
    fontWeight: '700',
  },
  replaceBox: {
    borderRadius: 18,
    backgroundColor: colors.warnBg,
    borderWidth: 1,
    borderColor: colors.warnBorder,
    padding: 16,
    gap: 10,
  },
  replaceTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  replaceText: {
    fontSize: 12,
    color: '#d8d2be',
    lineHeight: 18,
  },
  replaceActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  optionRowSelected: {
    backgroundColor: colors.limeSoft,
  },
  optionRowText: {
    fontSize: 15,
    color: colors.text,
  },
  optionRowTextSelected: {
    color: colors.lime,
    fontWeight: '700',
  },
  flex1: {
    flex: 1,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.45,
  },
});
