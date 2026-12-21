import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { triggerHaptic } from '../lib/native-files';
import type { CustomExercise } from '../lib/training';
import { ExerciseGallery } from './ExerciseLibrary';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  customExercises: CustomExercise[];
  onClose: () => void;
  onViewExercise: (name: string) => void;
  onStart: (sessionName: string, exercises: string[]) => void;
};

export default function FreestyleWorkoutModal({
  visible,
  customExercises,
  onClose,
  onViewExercise,
  onStart,
}: Props) {
  const [title, setTitle] = useState('Freestyle workout');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');

  function toggle(name: string) {
    setError('');
    triggerHaptic('light');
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
    triggerHaptic('success');
    onStart(title.trim(), selected);
    setSelected([]);
    setError('');
    onClose();
  }

  return (
    <SheetModal visible={visible} title="Freestyle workout" eyebrow="TRAIN OFF-SCHEDULE" onClose={onClose}>
      <View style={styles.wrap}>
        <Text style={styles.muted}>
          Build an instant session on the fly without changing your weekly training split.
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Workout title</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            maxLength={60}
            placeholder="Freestyle workout"
            placeholderTextColor="#6e6e75"
          />
        </View>

        <View style={styles.startBar}>
          <Text style={styles.countText}>
            {selected.length} / 12 exercise{selected.length === 1 ? '' : 's'} selected
          </Text>
          <Pressable
            style={[styles.primaryBtn, selected.length === 0 && styles.disabled]}
            disabled={selected.length === 0}
            onPress={handleStart}
          >
            <Text style={styles.primaryText}>Start now</Text>
            <ArrowRight size={16} color={colors.limeInk} />
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <ExerciseGallery
          customExercises={customExercises}
          onView={onViewExercise}
          selected={selected}
          onToggle={toggle}
        />
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  muted: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19,
  },
  field: {
    gap: 7,
  },
  label: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15,
  },
  startBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderRadius: 15,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  countText: {
    fontSize: 13,
    color: colors.lime,
    fontWeight: '700',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: colors.lime,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 13,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: colors.errorText,
    fontSize: 12,
  },
  disabled: {
    opacity: 0.45,
  },
});
