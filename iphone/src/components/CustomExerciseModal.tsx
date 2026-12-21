import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { exerciseNames } from '../lib/exercise-names';
import { triggerHaptic } from '../lib/native-files';
import type { CustomExercise } from '../lib/training';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  existingCustom: CustomExercise[];
  onClose: () => void;
  onCreate: (exercise: CustomExercise) => void;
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

export default function CustomExerciseModal({ visible, existingCustom, onClose, onCreate }: Props) {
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

  function handleSave() {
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
    const instructions = notes
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    triggerHaptic('success');
    onCreate({
      name: trimmed,
      muscles,
      equipment,
      environments: homeFriendly ? ['home', 'gym'] : ['gym'],
      ...(instructions.length ? { instructions } : {}),
    });
    setName('');
    setNotes('');
    setError('');
    onClose();
  }

  return (
    <SheetModal visible={visible} title="New custom exercise" eyebrow="EXERCISE LIBRARY" onClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.field}>
          <Text style={styles.label}>Exercise name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Bulgarian split squat"
            placeholderTextColor="#6e6e75"
            value={name}
            onChangeText={t => {
              setName(t);
              setError('');
            }}
            maxLength={80}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Target muscles (pick 1–3)</Text>
          <View style={styles.chipGrid}>
            {muscleChoices.map(m => {
              const active = muscles.includes(m);
              return (
                <Pressable
                  key={m}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleMuscle(m)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{m}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Equipment</Text>
          <View style={styles.chipGrid}>
            {equipmentChoices.map(eq => {
              const active = equipment === eq;
              return (
                <Pressable
                  key={eq}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setEquipment(eq)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{eq}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Home-friendly movement</Text>
          <Switch
            value={homeFriendly}
            onValueChange={setHomeFriendly}
            trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
            thumbColor={homeFriendly ? colors.lime : '#a0a0a6'}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Technique cues (optional, one per line)</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            placeholder="Keep chest tall&#10;Control the eccentric for 2 seconds"
            placeholderTextColor="#6e6e75"
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Pressable style={styles.primaryBtn} onPress={handleSave}>
          <Check size={17} color={colors.limeInk} />
          <Text style={styles.primaryText}>Add to my library</Text>
        </Pressable>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 15,
  },
  field: {
    gap: 8,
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
    minHeight: 48,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 15,
  },
  multiline: {
    minHeight: 84,
    paddingVertical: 12,
    textAlignVertical: 'top',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  chipText: {
    fontSize: 12,
    color: colors.textSoft,
    textTransform: 'capitalize',
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.lime,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 13,
    color: colors.textSoft,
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
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.lime,
    minHeight: 50,
    borderRadius: 15,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
});
