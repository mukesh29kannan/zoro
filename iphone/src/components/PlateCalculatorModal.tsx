import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { calculatePlates, displayToKg, kgToDisplay, type WeightUnit } from '../lib/units';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  initialWeightKg: number;
  unit: WeightUnit;
  barWeightKg: number;
  onClose: () => void;
};

const plateColors: Record<number, string> = {
  25: '#e05353',
  45: '#4482f6',
  20: '#4482f6',
  35: '#e3b341',
  15: '#e3b341',
  10: '#59b96b',
  5: '#d6d6dc',
  2.5: '#9b7cf6',
  1.25: '#8f948b',
};

export default function PlateCalculatorModal({ visible, initialWeightKg, unit, barWeightKg, onClose }: Props) {
  const [targetText, setTargetText] = useState(String(kgToDisplay(initialWeightKg, unit)));

  useEffect(() => {
    if (visible) {
      setTargetText(String(kgToDisplay(initialWeightKg > 0 ? initialWeightKg : barWeightKg, unit)));
    }
  }, [visible, initialWeightKg, unit, barWeightKg]);

  const parsedDisplay = Number(targetText.replace(',', '.'));
  const targetKg = Number.isFinite(parsedDisplay) ? displayToKg(parsedDisplay, unit) : 0;
  const breakdown = calculatePlates(targetKg, unit, barWeightKg);

  return (
    <SheetModal visible={visible} title="Plate calculator" eyebrow="BARBELL LOADING" onClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.field}>
          <Text style={styles.label}>Target total weight ({unit})</Text>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={targetText}
            onChangeText={setTargetText}
            selectTextOnFocus
          />
        </View>

        <Text style={styles.meta}>
          Standard bar: {breakdown.barWeight} {unit} · Load per side:
        </Text>

        {breakdown.perSide.length > 0 ? (
          <>
            <View style={styles.barVisual}>
              <View style={styles.sleeve} />
              {breakdown.perSide.map((p, i) => {
                const h = Math.max(36, Math.min(82, 34 + p * (unit === 'kg' ? 1.8 : 1.0)));
                return (
                  <View
                    key={`${p}-${i}`}
                    style={[
                      styles.plateChip,
                      { height: h, backgroundColor: plateColors[p] ?? colors.lime },
                    ]}
                  >
                    <Text style={styles.plateLabel}>{p}</Text>
                  </View>
                );
              })}
              <View style={styles.sleeveEnd} />
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryTitle}>Each side</Text>
              <Text style={styles.summaryText}>
                {breakdown.perSide.map(p => `${p} ${unit}`).join(' + ')}
              </Text>
              {breakdown.remainder > 0 ? (
                <Text style={styles.remainder}>
                  Remaining {breakdown.remainder} {unit} total cannot be matched with standard plates.
                </Text>
              ) : null}
            </View>
          </>
        ) : (
          <View style={styles.summaryBox}>
            <Text style={styles.summaryText}>
              Empty barbell ({breakdown.barWeight} {unit}) or below bar weight — no plates needed.
            </Text>
          </View>
        )}
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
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
    fontSize: 18,
    fontWeight: '700',
  },
  meta: {
    fontSize: 12,
    color: colors.muted,
  },
  barVisual: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 96,
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  sleeve: {
    width: 28,
    height: 10,
    backgroundColor: '#7a7d82',
    borderRadius: 3,
  },
  sleeveEnd: {
    width: 18,
    height: 10,
    backgroundColor: '#7a7d82',
    borderRadius: 3,
  },
  plateChip: {
    minWidth: 28,
    paddingHorizontal: 5,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#111214',
  },
  summaryBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  summaryTitle: {
    fontSize: 11,
    color: colors.lime,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  summaryText: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
    lineHeight: 20,
  },
  remainder: {
    fontSize: 11,
    color: colors.errorText,
    marginTop: 4,
  },
});
