import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { validDay } from '../lib/health-import';
import { dateKey } from '../lib/training';
import { triggerHaptic } from '../lib/native-files';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  today: string;
  stepsByDate: Record<string, number>;
  onClose: () => void;
  onSave: (date: string, count: number) => void;
};

export default function StepsModal({ visible, today, stepsByDate, onClose, onSave }: Props) {
  const [stepDate, setStepDate] = useState(today);
  const [stepInput, setStepInput] = useState(String(stepsByDate[today] ?? 0));
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setStepDate(today);
      setStepInput(String(stepsByDate[today] ?? 0));
      setError('');
    }
  }, [visible, today, stepsByDate]);

  function selectDate(d: string) {
    setStepDate(d);
    if (validDay(d)) {
      setStepInput(String(stepsByDate[d] ?? 0));
    }
    setError('');
  }

  function handleSave() {
    const n = Number(stepInput);
    if (!validDay(stepDate) || stepDate > dateKey()) {
      setError(`Enter a valid date (YYYY-MM-DD) up to ${dateKey()}.`);
      return;
    }
    if (!Number.isInteger(n) || n < 0 || n > 100000) {
      setError('Enter a whole number of steps between 0 and 100,000.');
      return;
    }
    triggerHaptic('success');
    onSave(stepDate, n);
  }

  const quickDates = Array.from({ length: 4 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dateKey(d);
    return { key, label: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : d.toLocaleDateString('en', { weekday: 'short' }) };
  });

  return (
    <SheetModal visible={visible} title="Every step counts." eyebrow="DAILY MOVEMENT" onClose={onClose}>
      <View style={styles.wrap}>
        <Text style={styles.muted}>
          Enter the total from your phone or watch. This replaces the total for the selected day.
        </Text>

        <View style={styles.quickRow}>
          {quickDates.map(q => {
            const active = stepDate === q.key;
            return (
              <Pressable
                key={q.key}
                style={[styles.quickChip, active && styles.quickChipActive]}
                onPress={() => selectDate(q.key)}
              >
                <Text style={[styles.quickChipText, active && styles.quickChipTextActive]}>{q.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
          <TextInput
            style={styles.input}
            value={stepDate}
            onChangeText={selectDate}
            placeholder={today}
            placeholderTextColor="#6e6e75"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Daily steps</Text>
          <TextInput
            style={styles.input}
            value={stepInput}
            onChangeText={setStepInput}
            keyboardType="number-pad"
            autoFocus
            selectTextOnFocus
          />
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Pressable style={styles.primaryBtn} onPress={handleSave}>
          <Text style={styles.primaryText}>Save steps</Text>
          <Check size={18} color={colors.limeInk} />
        </Pressable>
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
    lineHeight: 20,
    color: colors.muted,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 6,
  },
  quickChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  quickChipText: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '600',
  },
  quickChipTextActive: {
    color: colors.lime,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    color: '#bcc8ac',
    fontWeight: '500',
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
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
    gap: 10,
    backgroundColor: colors.lime,
    minHeight: 52,
    borderRadius: 15,
    marginTop: 4,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 15,
    fontWeight: '700',
  },
});
