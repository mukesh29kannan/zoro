import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Pause, Play, Sparkles } from 'lucide-react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { colors } from '../theme';

const quotes = [
  'One set at a time{name}.',
  'Your pace. Your progress.',
  'Showing up is a strong start{name}.',
  'Breathe. Reset. Find your rhythm.',
  'Small efforts build a lasting habit.',
  'Make this rep a controlled one{name}.',
  'Consistency grows one session at a time.',
  'Take the rest you need. Then begin again.',
  'Keep building your own story{name}.',
  'A little more practice. A little more progress.',
];

export default function WorkoutEncouragement({
  name,
  completedSets,
  activeIndex,
}: {
  name?: string;
  completedSets: number;
  activeIndex: number;
}) {
  const [offset, setOffset] = useState(0);
  const [frozenIndex, setFrozenIndex] = useState<number | null>(null);
  const paused = frozenIndex !== null;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (paused || reduced) return;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        setOffset(n => n + 1);
      }
    }, 16000);
    return () => clearInterval(interval);
  }, [paused, reduced]);

  const index = frozenIndex ?? (offset + completedSets + activeIndex) % quotes.length;
  const text = quotes[index].replace('{name}', name ? `, ${name}` : '');

  return (
    <View style={styles.bar} accessibilityLabel="Workout encouragement">
      <Sparkles size={15} color={colors.lime} />
      <Text style={styles.text} numberOfLines={2}>
        {text}
      </Text>
      <Pressable
        style={styles.toggleBtn}
        accessibilityLabel={paused ? 'Resume motivational quotes' : 'Pause motivational quotes'}
        onPress={() => setFrozenIndex(paused ? null : index)}
      >
        {paused ? <Play size={14} color={colors.lime} /> : <Pause size={14} color="#949b8e" />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingLeft: 13,
    paddingRight: 8,
    paddingVertical: 6,
    marginHorizontal: 18,
    marginBottom: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(199,250,101,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.14)',
  },
  text: {
    flex: 1,
    color: '#c7d1bc',
    fontSize: 12,
    lineHeight: 18,
  },
  toggleBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
