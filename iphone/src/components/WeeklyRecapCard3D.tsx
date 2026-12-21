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
import { Flame, Footprints, RotateCw, Share2, Sparkles, Trophy, X } from 'lucide-react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { WeeklyRecapSummary } from '../lib/coaching';
import { shareImageFile, triggerHaptic } from '../lib/native-files';
import { formatVolume, type WeightUnit } from '../lib/units';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  recap: WeeklyRecapSummary;
  userName?: string;
  unit: WeightUnit;
  onClose: () => void;
};

export default function WeeklyRecapCard3D({ visible, recap, userName, unit, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState('');

  const captureNodeRef = useRef<View>(null);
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
        Animated.timing(sheenAnim, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.delay(1400),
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
      onPanResponderMove: (_, g) => {
        tiltX.setValue(Math.max(-18, Math.min(18, -g.dy / 8)));
        tiltY.setValue(Math.max(-22, Math.min(22, g.dx / 7)));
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
    Animated.spring(flipAnim, { toValue: next ? 1 : 0, friction: 7, tension: 55, useNativeDriver: true }).start();
  }

  async function handleShare() {
    if (!captureNodeRef.current) return;
    setSharing(true);
    setError('');
    try {
      triggerHaptic('medium');
      const uri = await captureRef(captureNodeRef, { format: 'png', quality: 1, result: 'tmpfile' });
      await shareImageFile(uri, `FORM Weekly Recap · ${recap.rangeLabel}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not share weekly recap.');
    } finally {
      setSharing(false);
    }
  }

  const rotateX = Animated.add(
    tiltX,
    idlePhase.interpolate({ inputRange: [-1, 1], outputRange: [-4, 4] })
  ).interpolate({ inputRange: [-25, 25], outputRange: ['-25deg', '25deg'] });

  const rotateY = Animated.add(
    tiltY,
    idlePhase.interpolate({ inputRange: [-1, 1], outputRange: [6, -6] })
  ).interpolate({ inputRange: [-30, 30], outputRange: ['-30deg', '30deg'] });

  const flipScale = flipAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.94, 1] });
  const sheenX = sheenAnim.interpolate({ inputRange: [0, 1], outputRange: [-240, 380] });

  const deltaPrefix = recap.volumeDeltaKg > 0 ? '+' : '';

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>3D WEEKLY WRAPPED</Text>
            <Text style={styles.hint}>Drag to tilt in 3D · Flip for muscle & PR highlights</Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close weekly recap">
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.stage} {...panResponder.panHandlers}>
          <Animated.View
            style={[
              styles.cardOuter,
              {
                transform: [{ perspective: 950 }, { rotateX }, { rotateY }, { scale: flipScale }],
              },
            ]}
          >
            <View ref={captureNodeRef} collapsable={false} style={styles.cardSurface}>
              <View style={styles.glowRing1} pointerEvents="none" />
              <View style={styles.glowRing2} pointerEvents="none" />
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
                <View style={styles.rangePill}>
                  <Text style={styles.rangeText}>{recap.rangeLabel}</Text>
                </View>
              </View>

              {!flipped ? (
                <View style={styles.body}>
                  <View style={styles.kickerRow}>
                    <Sparkles size={13} color={colors.lime} />
                    <Text style={styles.kicker}>
                      {userName ? `${userName.toUpperCase()}’S WEEKLY WRAPPED` : 'WEEKLY WRAPPED'}
                    </Text>
                  </View>

                  <Text style={styles.heroNumber}>{recap.consistencyPct}%</Text>
                  <Text style={styles.heroSub}>Plan consistency · {recap.workoutsCount} workouts completed</Text>

                  <View style={styles.grid}>
                    <View style={styles.box}>
                      <Text style={styles.boxLabel}>TOTAL VOLUME</Text>
                      <Text style={styles.boxVal} numberOfLines={1} adjustsFontSizeToFit>
                        {formatVolume(recap.volumeKg, unit)}
                      </Text>
                      <Text style={styles.boxDelta}>
                        {deltaPrefix}
                        {formatVolume(Math.abs(recap.volumeDeltaKg), unit)} vs last wk
                      </Text>
                    </View>
                    <View style={styles.box}>
                      <Text style={styles.boxLabel}>WEEKLY STEPS</Text>
                      <Text style={styles.boxVal} numberOfLines={1} adjustsFontSizeToFit>
                        {recap.totalSteps.toLocaleString()}
                      </Text>
                      <Text style={styles.boxDelta}>{recap.stepGoalDays}/7 goal days</Text>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.body}>
                  <View style={styles.kickerRow}>
                    <Trophy size={13} color={colors.lime} />
                    <Text style={styles.kicker}>WEEKLY HIGHLIGHTS</Text>
                  </View>

                  <View style={styles.highlightRow}>
                    <Flame size={18} color={colors.lime} />
                    <View style={styles.flex1}>
                      <Text style={styles.hLabel}>TOP MUSCLE GROUP</Text>
                      <Text style={styles.hVal}>
                        {recap.topMuscle ? `${recap.topMuscle} (${recap.topMuscleSets} sets)` : 'No sets yet'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.highlightRow}>
                    <Trophy size={18} color={colors.lime} />
                    <View style={styles.flex1}>
                      <Text style={styles.hLabel}>PERSONAL RECORDS HIT</Text>
                      <Text style={styles.hVal}>
                        {recap.prsCount} PR{recap.prsCount === 1 ? '' : 's'} · {recap.totalSets} total working sets
                      </Text>
                    </View>
                  </View>

                  <View style={styles.highlightRow}>
                    <Footprints size={18} color={colors.lime} />
                    <View style={styles.flex1}>
                      <Text style={styles.hLabel}>DAILY MOVEMENT</Text>
                      <Text style={styles.hVal}>
                        {Math.round(recap.totalSteps / 7).toLocaleString()} avg steps / day
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              <View style={styles.footer}>
                <Text style={styles.footerLeft}>7-day snapshot</Text>
                <Text style={styles.footerRight}>FORM · Mukesh Kannan</Text>
              </View>
            </View>
          </Animated.View>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.actions}>
          <Pressable style={styles.secondaryBtn} onPress={toggleFlip}>
            <RotateCw size={16} color={colors.textSoft} />
            <Text style={styles.secondaryText}>{flipped ? 'Show Overview' : 'Flip Recap'}</Text>
          </Pressable>
          <Pressable style={[styles.primaryBtn, sharing && styles.disabled]} disabled={sharing} onPress={handleShare}>
            <Share2 size={17} color={colors.limeInk} />
            <Text style={styles.primaryText}>{sharing ? 'Preparing…' : 'Share Recap PNG'}</Text>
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
    backgroundColor: '#151c16',
    borderWidth: 1.5,
    borderColor: 'rgba(199,250,101,0.45)',
    padding: 22,
    minHeight: 410,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  glowRing1: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.16)',
    left: -90,
    bottom: 20,
  },
  glowRing2: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.12)',
    right: -70,
    top: 30,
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
  },
  rangePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  rangeText: {
    fontSize: 11,
    color: colors.textSoft,
    fontWeight: '600',
  },
  body: {
    gap: 12,
    marginVertical: 14,
  },
  kickerRow: {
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
  heroNumber: {
    fontSize: 56,
    fontWeight: '900',
    color: colors.lime,
    letterSpacing: -2.5,
    lineHeight: 60,
    fontVariant: ['tabular-nums'],
  },
  heroSub: {
    fontSize: 13,
    color: colors.textSoft,
  },
  grid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  box: {
    flex: 1,
    padding: 13,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.34)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    gap: 4,
  },
  boxLabel: {
    fontSize: 8.5,
    color: '#9aa88c',
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  boxVal: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  boxDelta: {
    fontSize: 10,
    color: colors.lime,
    fontWeight: '600',
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.30)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  hLabel: {
    fontSize: 8.5,
    color: '#9aa88c',
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  hVal: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '700',
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(199,250,101,0.16)',
    paddingTop: 12,
  },
  footerLeft: {
    fontSize: 10,
    color: '#9aa88c',
  },
  footerRight: {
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
  flex1: {
    flex: 1,
  },
  disabled: {
    opacity: 0.5,
  },
});
