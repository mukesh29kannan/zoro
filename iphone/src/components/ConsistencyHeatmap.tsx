import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { buildConsistencyHeatmap, type HeatmapDay } from '../lib/records';
import type { Session } from '../lib/training';
import { colors } from '../theme';

type Props = {
  sessions: Session[];
  stepsByDate: Record<string, number>;
  stepGoal: number;
};

const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const levelColors: Record<HeatmapDay['level'], string> = {
  0: '#262825',
  1: '#3c4e28',
  2: '#7fb341',
  3: '#c7fa65',
};

export default function ConsistencyHeatmap({ sessions, stepsByDate, stepGoal }: Props) {
  const columns = useMemo(
    () => buildConsistencyHeatmap(sessions, stepsByDate, stepGoal, new Date(), 12),
    [sessions, stepsByDate, stepGoal]
  );
  const [selected, setSelected] = useState<HeatmapDay | null>(null);

  const activeDays = useMemo(
    () => columns.flat().filter(d => !d.isFuture && d.level > 0).length,
    [columns]
  );
  const workoutDays = useMemo(
    () => columns.flat().filter(d => !d.isFuture && d.workouts > 0).length,
    [columns]
  );

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.flex1}>
          <Text style={styles.title}>Consistency calendar</Text>
          <Text style={styles.sub}>
            Last 12 weeks · {workoutDays} training days · {activeDays} active days
          </Text>
        </View>
        <CalendarDays size={19} color={colors.lime} />
      </View>

      <View style={styles.gridWrap}>
        <View style={styles.dayLabelsCol}>
          {dayLabels.map((lbl, idx) => (
            <Text key={idx} style={styles.dayLabel}>
              {idx % 2 === 0 ? lbl : ''}
            </Text>
          ))}
        </View>

        <View style={styles.columnsRow}>
          {columns.map((col, wIdx) => (
            <View key={wIdx} style={styles.weekCol}>
              {col.map(day => {
                const isSelected = selected?.date === day.date;
                return (
                  <Pressable
                    key={day.date}
                    disabled={day.isFuture}
                    onPress={() => setSelected(isSelected ? null : day)}
                    style={[
                      styles.cell,
                      { backgroundColor: day.isFuture ? 'transparent' : levelColors[day.level] },
                      day.isFuture && styles.futureCell,
                      day.isToday && styles.todayCell,
                      isSelected && styles.selectedCell,
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>

      {selected ? (
        <View style={styles.selectedPill}>
          <Text style={styles.selectedDate}>{selected.date}</Text>
          <Text style={styles.selectedInfo}>
            {selected.workouts > 0 ? `${selected.workouts} workout${selected.workouts > 1 ? 's' : ''}` : 'Rest day'} ·{' '}
            {selected.steps.toLocaleString()} steps
          </Text>
        </View>
      ) : null}

      <View style={styles.legendRow}>
        <LegendItem color={levelColors[0]} label="Rest" />
        <LegendItem color={levelColors[1]} label="Step goal" />
        <LegendItem color={levelColors[2]} label="Workout" />
        <LegendItem color={levelColors[3]} label="Both" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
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
  gridWrap: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  dayLabelsCol: {
    gap: 4,
    width: 12,
  },
  dayLabel: {
    height: 16,
    fontSize: 9,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 16,
  },
  columnsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  weekCol: {
    flex: 1,
    gap: 4,
  },
  cell: {
    width: '100%',
    height: 16,
    borderRadius: 4,
  },
  futureCell: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  todayCell: {
    borderWidth: 1.5,
    borderColor: colors.text,
  },
  selectedCell: {
    borderWidth: 1.5,
    borderColor: colors.lime,
  },
  selectedPill: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(199,250,101,0.08)',
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  selectedDate: {
    fontSize: 12,
    color: colors.lime,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  selectedInfo: {
    fontSize: 12,
    color: colors.text,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendLabel: {
    fontSize: 10,
    color: colors.muted,
  },
  flex1: {
    flex: 1,
  },
});
