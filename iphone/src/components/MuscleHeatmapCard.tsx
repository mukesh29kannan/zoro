import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Flame } from 'lucide-react-native';
import { computeMuscleHeatmap, type MuscleRegion } from '../lib/coaching';
import type { Session } from '../lib/training';
import { triggerHaptic } from '../lib/native-files';
import { colors } from '../theme';

type Props = {
  sessions: Session[];
  muscleLookup: Record<string, string[]>;
};

function heatColor(sets: number): string {
  if (sets <= 0) return '#2d302c';
  if (sets <= 3) return '#4e6728';
  if (sets <= 8) return '#89bf3f';
  return colors.lime;
}

export default function MuscleHeatmapCard({ sessions, muscleLookup }: Props) {
  const [days, setDays] = useState<7 | 30>(7);
  const [selected, setSelected] = useState<MuscleRegion | null>(null);

  const stats = useMemo(
    () => computeMuscleHeatmap(sessions, muscleLookup, days, new Date()),
    [sessions, muscleLookup, days]
  );

  const activeRegions = useMemo(
    () => Object.values(stats).filter(m => m.sets > 0).sort((a, b) => b.sets - a.sets),
    [stats]
  );

  const pick = (region: MuscleRegion) => {
    triggerHaptic('light');
    setSelected(prev => (prev === region ? null : region));
  };

  const fillOf = (region: MuscleRegion) => heatColor(stats[region].sets);
  const strokeOf = (region: MuscleRegion) => (selected === region ? '#ffffff' : '#121411');
  const strokeW = (region: MuscleRegion) => (selected === region ? 2.2 : 1);

  const activeStat = selected ? stats[selected] : null;

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.flex1}>
          <Text style={styles.title}>Muscle heatmap</Text>
          <Text style={styles.sub}>
            Tap any muscle group · {activeRegions.length} region{activeRegions.length === 1 ? '' : 's'} trained
          </Text>
        </View>
        <View style={styles.rangeSwitch}>
          {([7, 30] as const).map(d => (
            <Pressable
              key={d}
              style={[styles.rangeChip, days === d && styles.rangeChipActive]}
              onPress={() => setDays(d)}
            >
              <Text style={[styles.rangeText, days === d && styles.rangeTextActive]}>{d}d</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.bodiesRow}>
        {/* FRONT ANATOMY */}
        <View style={styles.bodyCol}>
          <Text style={styles.viewLabel}>FRONT</Text>
          <Svg width={144} height={240} viewBox="0 0 140 240">
            {/* Head & Neck */}
            <Circle cx={70} cy={22} r={13} fill="#252824" stroke="#3a3f37" strokeWidth={1} />
            <Rect x={63} y={35} width={14} height={10} rx={4} fill="#252824" />
            {/* Traps */}
            <Path
              d="M52 46 L63 40 L77 40 L88 46 L82 52 L58 52 Z"
              fill={fillOf('traps')}
              stroke={strokeOf('traps')}
              strokeWidth={strokeW('traps')}
              onPress={() => pick('traps')}
            />
            {/* Chest */}
            <G onPress={() => pick('chest')}>
              <Path
                d="M46 53 Q58 50 69 55 L69 77 Q56 80 46 72 Z"
                fill={fillOf('chest')}
                stroke={strokeOf('chest')}
                strokeWidth={strokeW('chest')}
              />
              <Path
                d="M94 53 Q82 50 71 55 L71 77 Q84 80 94 72 Z"
                fill={fillOf('chest')}
                stroke={strokeOf('chest')}
                strokeWidth={strokeW('chest')}
              />
            </G>
            {/* Front / Side Shoulders */}
            <G onPress={() => pick('shoulders')}>
              <Ellipse cx={38} cy={60} rx={10} ry={13} fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
              <Ellipse cx={102} cy={60} rx={10} ry={13} fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
            </G>
            {/* Biceps */}
            <G onPress={() => pick('biceps')}>
              <Rect x={27} y={73} width={13} height={28} rx={6} fill={fillOf('biceps')} stroke={strokeOf('biceps')} strokeWidth={strokeW('biceps')} />
              <Rect x={100} y={73} width={13} height={28} rx={6} fill={fillOf('biceps')} stroke={strokeOf('biceps')} strokeWidth={strokeW('biceps')} />
            </G>
            {/* Forearms */}
            <G onPress={() => pick('forearms')}>
              <Rect x={24} y={103} width={11} height={28} rx={5} fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
              <Rect x={105} y={103} width={11} height={28} rx={5} fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
            </G>
            {/* Abs & Core */}
            <G onPress={() => pick('abs')}>
              <Rect x={54} y={80} width={32} height={44} rx={8} fill={fillOf('abs')} stroke={strokeOf('abs')} strokeWidth={strokeW('abs')} />
              <Path d="M70 82 L70 122 M56 94 L84 94 M56 108 L84 108" stroke="#141713" strokeWidth={1.2} />
            </G>
            {/* Quads */}
            <G onPress={() => pick('quads')}>
              <Path
                d="M47 128 L68 128 L65 180 L49 180 Z"
                fill={fillOf('quads')}
                stroke={strokeOf('quads')}
                strokeWidth={strokeW('quads')}
              />
              <Path
                d="M72 128 L93 128 L91 180 L75 180 Z"
                fill={fillOf('quads')}
                stroke={strokeOf('quads')}
                strokeWidth={strokeW('quads')}
              />
            </G>
            {/* Lower Legs / Calves (front view) */}
            <G onPress={() => pick('calves')}>
              <Rect x={50} y={184} width={13} height={42} rx={6} fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
              <Rect x={77} y={184} width={13} height={42} rx={6} fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
            </G>
          </Svg>
        </View>

        {/* BACK ANATOMY */}
        <View style={styles.bodyCol}>
          <Text style={styles.viewLabel}>BACK</Text>
          <Svg width={144} height={240} viewBox="0 0 140 240">
            {/* Head & Neck */}
            <Circle cx={70} cy={22} r={13} fill="#252824" stroke="#3a3f37" strokeWidth={1} />
            <Rect x={63} y={35} width={14} height={10} rx={4} fill="#252824" />
            {/* Traps */}
            <Path
              d="M48 48 L70 38 L92 48 L80 62 L60 62 Z"
              fill={fillOf('traps')}
              stroke={strokeOf('traps')}
              strokeWidth={strokeW('traps')}
              onPress={() => pick('traps')}
            />
            {/* Rear Delts / Shoulders */}
            <G onPress={() => pick('shoulders')}>
              <Ellipse cx={38} cy={60} rx={10} ry={13} fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
              <Ellipse cx={102} cy={60} rx={10} ry={13} fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
            </G>
            {/* Upper & Mid Back */}
            <Rect
              x={55}
              y={61}
              width={30}
              height={28}
              rx={6}
              fill={fillOf('back')}
              stroke={strokeOf('back')}
              strokeWidth={strokeW('back')}
              onPress={() => pick('back')}
            />
            {/* Lats */}
            <G onPress={() => pick('lats')}>
              <Path
                d="M45 64 L55 64 L55 98 L47 92 Z"
                fill={fillOf('lats')}
                stroke={strokeOf('lats')}
                strokeWidth={strokeW('lats')}
              />
              <Path
                d="M85 64 L95 64 L93 92 L85 98 Z"
                fill={fillOf('lats')}
                stroke={strokeOf('lats')}
                strokeWidth={strokeW('lats')}
              />
            </G>
            {/* Triceps */}
            <G onPress={() => pick('triceps')}>
              <Rect x={27} y={73} width={13} height={28} rx={6} fill={fillOf('triceps')} stroke={strokeOf('triceps')} strokeWidth={strokeW('triceps')} />
              <Rect x={100} y={73} width={13} height={28} rx={6} fill={fillOf('triceps')} stroke={strokeOf('triceps')} strokeWidth={strokeW('triceps')} />
            </G>
            {/* Forearms */}
            <G onPress={() => pick('forearms')}>
              <Rect x={24} y={103} width={11} height={28} rx={5} fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
              <Rect x={105} y={103} width={11} height={28} rx={5} fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
            </G>
            {/* Lower Back */}
            <Rect
              x={55}
              y={91}
              width={30}
              height={22}
              rx={5}
              fill={fillOf('lowerBack')}
              stroke={strokeOf('lowerBack')}
              strokeWidth={strokeW('lowerBack')}
              onPress={() => pick('lowerBack')}
            />
            {/* Glutes */}
            <G onPress={() => pick('glutes')}>
              <Ellipse cx={59} cy={126} rx={12} ry={13} fill={fillOf('glutes')} stroke={strokeOf('glutes')} strokeWidth={strokeW('glutes')} />
              <Ellipse cx={81} cy={126} rx={12} ry={13} fill={fillOf('glutes')} stroke={strokeOf('glutes')} strokeWidth={strokeW('glutes')} />
            </G>
            {/* Hamstrings */}
            <G onPress={() => pick('hamstrings')}>
              <Rect x={48} y={140} width={19} height={40} rx={8} fill={fillOf('hamstrings')} stroke={strokeOf('hamstrings')} strokeWidth={strokeW('hamstrings')} />
              <Rect x={73} y={140} width={19} height={40} rx={8} fill={fillOf('hamstrings')} stroke={strokeOf('hamstrings')} strokeWidth={strokeW('hamstrings')} />
            </G>
            {/* Calves */}
            <G onPress={() => pick('calves')}>
              <Ellipse cx={57} cy={203} rx={8} ry={21} fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
              <Ellipse cx={83} cy={203} rx={8} ry={21} fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
            </G>
          </Svg>
        </View>
      </View>

      {activeStat ? (
        <View style={styles.detailPill}>
          <View style={styles.detailTop}>
            <Flame size={14} color={colors.lime} />
            <Text style={styles.detailTitle}>{activeStat.label}</Text>
            <Text style={styles.detailSets}>
              {activeStat.sets} working set{activeStat.sets === 1 ? '' : 's'} ({days}d)
            </Text>
          </View>
          <Text style={styles.detailMoves}>
            {activeStat.exercises.length > 0
              ? activeStat.exercises.join(' · ')
              : 'No direct working sets logged in this window.'}
          </Text>
        </View>
      ) : activeRegions.length > 0 ? (
        <View style={styles.topChips}>
          {activeRegions.slice(0, 4).map(m => (
            <Pressable key={m.region} style={styles.muscleChip} onPress={() => pick(m.region)}>
              <Text style={styles.muscleChipName}>{m.label}</Text>
              <Text style={styles.muscleChipSets}>{m.sets} sets</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyText}>Log working sets to light up trained muscles here.</Text>
      )}

      <View style={styles.legend}>
        <LegendSwatch color="#2d302c" label="0" />
        <LegendSwatch color="#4e6728" label="1–3" />
        <LegendSwatch color="#89bf3f" label="4–8" />
        <LegendSwatch color={colors.lime} label="9+ sets" />
      </View>
    </View>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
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
  rangeSwitch: {
    flexDirection: 'row',
    gap: 5,
  },
  rangeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  rangeChipActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  rangeText: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '700',
  },
  rangeTextActive: {
    color: colors.lime,
  },
  bodiesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bodyCol: {
    alignItems: 'center',
    gap: 4,
  },
  viewLabel: {
    fontSize: 9,
    letterSpacing: 1.4,
    color: colors.muted,
    fontWeight: '700',
  },
  detailPill: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    gap: 5,
  },
  detailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
  },
  detailSets: {
    fontSize: 11,
    color: colors.lime,
    fontWeight: '700',
  },
  detailMoves: {
    fontSize: 11,
    color: '#c9d4be',
    lineHeight: 16,
  },
  topChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  muscleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  muscleChipName: {
    fontSize: 11,
    color: colors.text,
    fontWeight: '600',
  },
  muscleChipSets: {
    fontSize: 10,
    color: colors.lime,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 12,
    color: colors.muted,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 10,
    color: colors.muted,
  },
  flex1: {
    flex: 1,
  },
});
