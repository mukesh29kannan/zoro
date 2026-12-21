import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import { Dumbbell, Flame, RotateCw, Share2, Sparkles, Trophy, X } from 'lucide-react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { shareImageFile, triggerHaptic } from '../lib/native-files';
import type { SessionPRBadge } from '../lib/records';
import { volume, type Session } from '../lib/training';
import { formatVolume, formatWeight, type WeightUnit } from '../lib/units';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  session: Session | null;
  prs: SessionPRBadge[];
  userName?: string;
  unit: WeightUnit;
  onClose: () => void;
};

export default function ShareWorkoutCard3D({ visible, session, prs, userName, unit, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState('');

  const cardCaptureRef = useRef<View>(null);
  const tiltX = useRef(new Animated.Value(0)).current;
  const tiltY = useRef(new Animated.Value(0)).current;
  const idlePhase = useRef(new Animated.Value(0)).current;
  const sheenAnim = useRef(new Animated.Value(0)).current;
  const flipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      setFlipped(false);
      setError('');
      flipAnim.setValue(0);
      tiltX.setValue(0);
      tiltY.setValue(0);
      return;
    }
    if (reduced) return;

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(idlePhase, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idlePhase, { toValue: -1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(idlePhase, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const sheenLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sheenAnim, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.delay(1200),
        Animated.timing(sheenAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );

    floatLoop.start();
    sheenLoop.start();
    return () => {
      floatLoop.stop();
      sheenLoop.stop();
    };
  }, [visible, reduced, idlePhase, sheenAnim, flipAnim, tiltX, tiltY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        const rx = Math.max(-18, Math.min(18, -gesture.dy / 8));
        const ry = Math.max(-22, Math.min(22, gesture.dx / 7));
        tiltX.setValue(rx);
        tiltY.setValue(ry);
      },
      onPanResponderRelease: () => {
        Animated.parallel([
          Animated.spring(tiltX, { toValue: 0, friction: 6, tension: 60, useNativeDriver: true }),
          Animated.spring(tiltY, { toValue: 0, friction: 6, tension: 60, useNativeDriver: true }),
        ]).start();
      },
    })
  ).current;

  function toggleFlip() {
    triggerHaptic('light');
    const next = !flipped;
    setFlipped(next);
    Animated.spring(flipAnim, {
      toValue: next ? 1 : 0,
      friction: 7,
      tension: 55,
      useNativeDriver: true,
    }).start();
  }

  async function handleShare() {
    if (!cardCaptureRef.current || !session) return;
    setError('');
    setSharing(true);
    try {
      triggerHaptic('medium');
      const uri = await captureRef(cardCaptureRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      await shareImageFile(uri, `FORM · ${session.name}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not capture or share card.');
    } finally {
      setSharing(false);
    }
  }

  if (!session) return null;

  const totalSets = session.exercises.reduce((n, e) => n + e.sets.length, 0);
  const totalReps = session.exercises.reduce((n, e) => n + e.sets.reduce((r, s) => r + s.reps, 0), 0);
  const totalVol = volume(session);

  const rotateX = Animated.add(
    tiltX,
    idlePhase.interpolate({ inputRange: [-1, 1], outputRange: [-4, 4] })
  ).interpolate({
    inputRange: [-25, 25],
    outputRange: ['-25deg', '25deg'],
  });

  const rotateY = Animated.add(
    tiltY,
    idlePhase.interpolate({ inputRange: [-1, 1], outputRange: [6, -6] })
  ).interpolate({
    inputRange: [-30, 30],
    outputRange: ['-30deg', '30deg'],
  });

  const flipScale = flipAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0.94, 1],
  });

  const sheenX = sheenAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-240, 380],
  });

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>3D WORKOUT CARD</Text>
            <Text style={styles.hint}>Drag card to tilt in 3D · Tap flip for exercises</Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close share card">
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.stage} {...panResponder.panHandlers}>
          <Animated.View
            style={[
              styles.cardOuter,
              {
                transform: [
                  { perspective: 950 },
                  { rotateX },
                  { rotateY },
                  { scale: flipScale },
                ],
              },
            ]}
          >
            <View ref={cardCaptureRef} collapsable={false} style={styles.cardSurface}>
              {/* Decorative 3D orbital rings */}
              <View style={styles.orbitRing1} pointerEvents="none" />
              <View style={styles.orbitRing2} pointerEvents="none" />
              {/* Animated metallic glare sheen */}
              {!reduced ? (
                <Animated.View
                  pointerEvents="none"
                  style={[styles.sheen, { transform: [{ translateX: sheenX }, { rotate: '22deg' }] }]}
                />
              ) : null}

              <View style={styles.cardHeader}>
                <Text style={styles.brand}>
                  f<Text style={{ color: colors.lime }}>o</Text>rm<Text style={styles.sup}>®</Text>
                </Text>
                <View style={styles.datePill}>
                  <Text style={styles.dateText}>{session.date}</Text>
                </View>
              </View>

              {!flipped ? (
                <View style={styles.frontBody}>
                  <View style={styles.tagRow}>
                    <Flame size={13} color={colors.lime} />
                    <Text style={styles.kicker}>
                      {userName ? `${userName.toUpperCase()} · SESSION COMPLETE` : 'SESSION COMPLETE'}
                    </Text>
                  </View>

                  <Text style={styles.sessionTitle} numberOfLines={2}>
                    {session.name}
                  </Text>

                  <View style={styles.metricGrid}>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>VOLUME</Text>
                      <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
                        {formatVolume(totalVol, unit)}
                      </Text>
                    </View>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>SETS / REPS</Text>
                      <Text style={styles.metricValue}>
                        {totalSets} · {totalReps}
                      </Text>
                    </View>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>EXERCISES</Text>
                      <Text style={styles.metricValue}>{session.exercises.length}</Text>
                    </View>
                    <View style={styles.metricBox}>
                      <Text style={styles.metricLabel}>DURATION</Text>
                      <Text style={styles.metricValue}>
                        {session.durationMinutes ? `${session.durationMinutes} min` : 'Logged'}
                      </Text>
                    </View>
                  </View>

                  {prs.length > 0 ? (
                    <View style={styles.prSection}>
                      <View style={styles.prHeader}>
                        <Trophy size={13} color={colors.lime} />
                        <Text style={styles.prHeaderText}>
                          {prs.length} PERSONAL RECORD{prs.length === 1 ? '' : 'S'}
                        </Text>
                      </View>
                      {prs.slice(0, 3).map((pr, idx) => (
                        <Text key={`${pr.exercise}-${idx}`} style={styles.prLine} numberOfLines={1}>
                          • {pr.exercise}: {formatWeight(pr.valueKg, unit)} ({pr.kind === 'weight' ? 'Heaviest' : 'Est. 1RM'})
                        </Text>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.prSection}>
                      <View style={styles.prHeader}>
                        <Sparkles size={13} color={colors.lime} />
                        <Text style={styles.prHeaderText}>CONSISTENCY BUILDS STRENGTH</Text>
                      </View>
                      <Text style={styles.prLine}>
                        {session.exercises.slice(0, 3).map(e => e.name).join(' · ')}
                        {session.exercises.length > 3 ? ` +${session.exercises.length - 3} more` : ''}
                      </Text>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.backBody}>
                  <View style={styles.tagRow}>
                    <Dumbbell size={13} color={colors.lime} />
                    <Text style={styles.kicker}>EXERCISE BREAKDOWN</Text>
                  </View>
                  <View style={styles.exList}>
                    {session.exercises.slice(0, 7).map(e => {
                      const best = Math.max(0, ...e.sets.map(s => s.weight));
                      return (
                        <View key={e.name} style={styles.exRow}>
                          <Text style={styles.exName} numberOfLines={1}>
                            {e.name}
                          </Text>
                          <Text style={styles.exStat}>
                            {e.sets.length}× · {formatWeight(best, unit)}
                          </Text>
                        </View>
                      );
                    })}
                    {session.exercises.length > 7 ? (
                      <Text style={styles.moreText}>+{session.exercises.length - 7} more exercises</Text>
                    ) : null}
                  </View>
                  {session.note ? (
                    <Text style={styles.sessionNote} numberOfLines={2}>
                      “{session.note}”
                    </Text>
                  ) : null}
                </View>
              )}

              <View style={styles.cardFooter}>
                <Text style={styles.cardFooterLeft}>Built by you. One rep at a time.</Text>
                <Text style={styles.cardFooterRight}>FORM · Mukesh Kannan</Text>
              </View>
            </View>
          </Animated.View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.actions}>
          <Pressable style={styles.secondaryBtn} onPress={toggleFlip}>
            <RotateCw size={16} color={colors.textSoft} />
            <Text style={styles.secondaryText}>{flipped ? 'Show Stats' : 'Flip Card'}</Text>
          </Pressable>
          <Pressable
            style={[styles.primaryBtn, sharing && styles.disabled]}
            disabled={sharing}
            onPress={handleShare}
          >
            <Share2 size={17} color={colors.limeInk} />
            <Text style={styles.primaryText}>{sharing ? 'Preparing…' : 'Share PNG Card'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    paddingHorizontal: 18,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: colors.lime,
  },
  hint: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 3,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  cardOuter: {
    width: '100%',
    maxWidth: 350,
    shadowColor: colors.lime,
    shadowOpacity: 0.28,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 16,
  },
  cardSurface: {
    borderRadius: 28,
    backgroundColor: '#161e12',
    borderWidth: 1.5,
    borderColor: 'rgba(199,250,101,0.45)',
    padding: 22,
    minHeight: 420,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  orbitRing1: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.14)',
    right: -85,
    top: 40,
  },
  orbitRing2: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.10)',
    right: -50,
    top: 75,
  },
  sheen: {
    position: 'absolute',
    top: -120,
    bottom: -120,
    width: 70,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -1.8,
  },
  sup: {
    fontSize: 12,
    color: colors.lime,
    letterSpacing: 0,
  },
  datePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  dateText: {
    fontSize: 11,
    color: colors.textSoft,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  frontBody: {
    gap: 14,
    marginVertical: 14,
  },
  backBody: {
    gap: 12,
    marginVertical: 14,
    flex: 1,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kicker: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: '#c0d9a0',
  },
  sessionTitle: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -1.2,
    lineHeight: 37,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricBox: {
    width: '48.2%',
    padding: 12,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.34)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    gap: 4,
  },
  metricLabel: {
    fontSize: 8.5,
    letterSpacing: 0.9,
    color: '#9aa88c',
    fontWeight: '700',
  },
  metricValue: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.lime,
    fontVariant: ['tabular-nums'],
  },
  prSection: {
    padding: 13,
    borderRadius: 15,
    backgroundColor: 'rgba(199,250,101,0.09)',
    borderWidth: 1,
    borderColor: colors.limeBorder,
    gap: 5,
  },
  prHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  prHeaderText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.lime,
  },
  prLine: {
    fontSize: 12,
    color: colors.text,
    lineHeight: 17,
  },
  exList: {
    gap: 8,
  },
  exRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 7,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  exName: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    fontWeight: '600',
  },
  exStat: {
    fontSize: 12,
    color: colors.lime,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  moreText: {
    fontSize: 11,
    color: colors.muted,
  },
  sessionNote: {
    fontSize: 12,
    color: '#c7d4b8',
    fontStyle: 'italic',
    marginTop: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(199,250,101,0.16)',
    paddingTop: 12,
  },
  cardFooterLeft: {
    fontSize: 10,
    color: '#9aa88c',
  },
  cardFooterRight: {
    fontSize: 10,
    color: colors.lime,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  secondaryText: {
    color: colors.textSoft,
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: colors.lime,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    color: colors.errorText,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  disabled: {
    opacity: 0.5,
  },
});
