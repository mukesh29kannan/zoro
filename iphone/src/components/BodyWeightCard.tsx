import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, Plus, Scale, Trash2, X } from 'lucide-react-native';
import { triggerHaptic } from '../lib/native-files';
import { dateKey, type BodyWeightEntry } from '../lib/training';
import { displayToKg, formatWeight, kgToDisplay, type WeightUnit } from '../lib/units';
import { TrendAreaChart } from './Charts';
import { colors } from '../theme';

type Props = {
  entries: BodyWeightEntry[];
  profileWeightKg?: number;
  unit: WeightUnit;
  onLog: (date: string, weightKg: number) => void;
  onDelete: (date: string) => void;
};

export default function BodyWeightCard({ entries, profileWeightKg, unit, onLog, onDelete }: Props) {
  const [adding, setAdding] = useState(false);
  const [range, setRange] = useState<30 | 90>(30);
  const [weightInput, setWeightInput] = useState('');
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);
  const [error, setError] = useState('');

  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - range);
  const cutoffKey = dateKey(cutoffDate);
  const windowed = sorted.filter(e => e.date >= cutoffKey);
  const deltaKg = windowed.length > 1 ? windowed[windowed.length - 1].weightKg - windowed[0].weightKg : null;

  function openAdd() {
    const seedKg = latest?.weightKg ?? profileWeightKg ?? 70;
    setWeightInput(String(kgToDisplay(seedKg, unit)));
    setError('');
    setAdding(true);
  }

  function handleSave() {
    const parsed = Number(weightInput.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError(`Enter a valid weight in ${unit}.`);
      return;
    }
    const kg = displayToKg(parsed, unit);
    if (kg < 2 || kg > 700) {
      setError('Weight must be between 2 and 700 kg (4.4–1540 lbs).');
      return;
    }
    triggerHaptic('success');
    onLog(dateKey(), kg);
    setAdding(false);
    setError('');
  }

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.headLeft}>
          <Scale size={18} color={colors.cyan} />
          <View>
            <Text style={styles.title}>Body weight log</Text>
            <Text style={styles.sub}>
              {latest
                ? `Latest: ${formatWeight(latest.weightKg, unit)} · ${latest.date}`
                : 'Track your body weight trend over time'}
            </Text>
          </View>
        </View>
        <Pressable
          style={styles.iconBtn}
          accessibilityLabel={adding ? 'Close weight input' : 'Log body weight'}
          onPress={() => (adding ? setAdding(false) : openAdd())}
        >
          {adding ? <X size={17} color={colors.text} /> : <Plus size={18} color={colors.cyan} />}
        </Pressable>
      </View>

      {adding ? (
        <View style={styles.addRow}>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={weightInput}
            onChangeText={setWeightInput}
            placeholder={`Today (${unit})`}
            placeholderTextColor="#6e6e75"
            autoFocus
            selectTextOnFocus
          />
          <Pressable style={styles.saveBtn} onPress={handleSave}>
            <Check size={17} color={colors.limeInk} />
            <Text style={styles.saveBtnText}>Save</Text>
          </Pressable>
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {sorted.length > 0 ? (
        <>
          <View style={styles.metaRow}>
            <View style={styles.rangeSwitch}>
              {([30, 90] as const).map(d => (
                <Pressable
                  key={d}
                  style={[styles.rangeChip, range === d && styles.rangeChipActive]}
                  onPress={() => setRange(d)}
                >
                  <Text style={[styles.rangeText, range === d && styles.rangeTextActive]}>{d}d</Text>
                </Pressable>
              ))}
            </View>
            {deltaKg !== null ? (
              <Text style={styles.deltaText}>
                {deltaKg > 0 ? '+' : ''}
                {kgToDisplay(deltaKg, unit)} {unit} ({range}d)
              </Text>
            ) : null}
          </View>

          {windowed.length > 0 ? (
            <TrendAreaChart
              data={windowed.map(e => ({
                label: e.date.slice(5),
                value: kgToDisplay(e.weightKg, unit),
              }))}
              unit={unit}
            />
          ) : null}

          <View style={styles.recentList}>
            {[...sorted]
              .reverse()
              .slice(0, 5)
              .map(entry => (
                <View key={entry.date} style={styles.entryRow}>
                  <Text style={styles.entryDate}>{entry.date}</Text>
                  <Text style={styles.entryVal}>{formatWeight(entry.weightKg, unit)}</Text>
                  {confirmDeleteDate === entry.date ? (
                    <View style={styles.confirmDelRow}>
                      <Pressable
                        style={styles.confirmDelBtn}
                        onPress={() => {
                          triggerHaptic('medium');
                          onDelete(entry.date);
                          setConfirmDeleteDate(null);
                        }}
                      >
                        <Text style={styles.confirmDelText}>Delete</Text>
                      </Pressable>
                      <Pressable style={styles.cancelDelBtn} onPress={() => setConfirmDeleteDate(null)}>
                        <X size={13} color={colors.muted} />
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      style={styles.delBtn}
                      accessibilityLabel={`Delete body weight for ${entry.date}`}
                      onPress={() => setConfirmDeleteDate(entry.date)}
                    >
                      <Trash2 size={13} color={colors.muted} />
                    </Pressable>
                  )}
                </View>
              ))}
          </View>
        </>
      ) : (
        <Text style={styles.emptyText}>Tap + to record today’s body weight. Entries travel with your backups.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 26,
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  sub: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colors.lime,
  },
  saveBtnText: {
    color: colors.limeInk,
    fontSize: 13,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rangeSwitch: {
    flexDirection: 'row',
    gap: 6,
  },
  rangeChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  rangeChipActive: {
    backgroundColor: colors.cyanSoft,
    borderColor: colors.cyanBorder,
  },
  rangeText: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '700',
  },
  rangeTextActive: {
    color: colors.cyan,
  },
  deltaText: {
    fontSize: 12,
    color: colors.cyan,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  recentList: {
    gap: 4,
    marginTop: 4,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  entryDate: {
    flex: 1,
    fontSize: 12,
    color: colors.muted,
    fontVariant: ['tabular-nums'],
  },
  entryVal: {
    fontSize: 13,
    color: colors.text,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  delBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  confirmDelBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255,107,107,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,107,107,0.45)',
  },
  confirmDelText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ff9696',
  },
  cancelDelBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  errorText: {
    fontSize: 12,
    color: colors.errorText,
  },
});
