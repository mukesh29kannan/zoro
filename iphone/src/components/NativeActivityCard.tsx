import React from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Flame, Footprints, HeartPulse, RefreshCw, Route, Settings } from 'lucide-react-native';
import type { HealthConnectStatus, StepSensorStatus } from '../hooks/useNativeSteps';
import { estimateMovementMetrics, stepGoalStreak } from '../lib/native-steps';
import type { Profile } from '../lib/profile';
import { triggerHaptic } from '../lib/native-files';
import { colors } from '../theme';

type Props = {
  todaySteps: number;
  stepsByDate: Record<string, number>;
  weekStepsTotal: number;
  stepGoal: number;
  profile?: Profile;
  status: StepSensorStatus;
  healthConnectStatus: HealthConnectStatus;
  syncing: boolean;
  lastSyncedAt: Date | null;
  onSyncNow: () => void;
  onRequestAccess: () => void;
  onConnectHealthConnect: () => void;
  onOpenHealthConnectSettings: () => void;
};

export default function NativeActivityCard({
  todaySteps,
  stepsByDate,
  weekStepsTotal,
  stepGoal,
  profile,
  status,
  healthConnectStatus,
  syncing,
  lastSyncedAt,
  onSyncNow,
  onRequestAccess,
  onConnectHealthConnect,
  onOpenHealthConnectSettings,
}: Props) {
  const { distanceKm, activeKcal } = estimateMovementMetrics(todaySteps, profile);
  const streak = stepGoalStreak(stepsByDate, new Date(), stepGoal);
  const weekAvg = Math.round(weekStepsTotal / 7);
  const goalKLabel = stepGoal % 1000 === 0 ? `${stepGoal / 1000}k` : stepGoal.toLocaleString();

  const isAndroid = Platform.OS === 'android';
  const deviceLabel = isAndroid ? 'Android' : 'iPhone';

  const badgeText =
    status === 'tracking'
      ? syncing
        ? 'SYNCING…'
        : isAndroid
          ? healthConnectStatus === 'connected'
            ? 'HEALTH CONNECT + SENSOR'
            : 'LIVE · STEP SENSOR'
          : 'LIVE · IPHONE MOTION'
      : status === 'denied'
        ? 'PERMISSION NEEDED'
        : status === 'checking'
          ? 'CHECKING SENSOR'
          : 'SENSOR UNAVAILABLE';

  const subtitle =
    status === 'tracking'
      ? lastSyncedAt
        ? `Auto-synced at ${lastSyncedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
        : 'Tracking steps automatically'
      : status === 'denied'
        ? isAndroid
          ? 'Allow Physical Activity permission to track steps automatically.'
          : 'Allow Motion & Fitness access to track steps automatically.'
        : status === 'checking'
          ? `Connecting to ${deviceLabel} step sensor…`
          : `Automatic step tracking requires a physical ${deviceLabel}.`;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.symbol}>
            <Activity size={21} color={colors.lime} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.title}>{isAndroid ? 'Device Step Sensor' : 'iPhone Motion & Fitness'}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        </View>
        <Pressable
          style={[styles.syncBtn, syncing && styles.disabled]}
          disabled={syncing}
          accessibilityLabel="Refresh step count"
          onPress={() => {
            triggerHaptic('light');
            onSyncNow();
          }}
        >
          <RefreshCw size={16} color={colors.lime} />
        </Pressable>
      </View>

      <View style={styles.statusRow}>
        <View style={[styles.statusPill, status === 'tracking' && styles.statusPillLive]}>
          <View style={[styles.dot, status === 'tracking' ? styles.dotLive : styles.dotMuted]} />
          <Text style={[styles.statusText, status === 'tracking' && { color: colors.lime }]}>{badgeText}</Text>
        </View>
        <Text style={styles.streakText}>
          {streak > 0 ? `${streak}-day ${goalKLabel} streak` : `7-day avg · ${weekAvg.toLocaleString()} steps`}
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <View style={styles.statHead}>
            <Footprints size={13} color={colors.lime} />
            <Text style={styles.statLabel}>STEPS TODAY</Text>
          </View>
          <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit>
            {todaySteps.toLocaleString()}
          </Text>
        </View>

        <View style={styles.statBox}>
          <View style={styles.statHead}>
            <Route size={13} color={colors.lime} />
            <Text style={styles.statLabel}>EST. DISTANCE</Text>
          </View>
          <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit>
            {distanceKm.toFixed(2)} km
          </Text>
        </View>

        <View style={styles.statBox}>
          <View style={styles.statHead}>
            <Flame size={13} color={colors.lime} />
            <Text style={styles.statLabel}>EST. ACTIVE</Text>
          </View>
          <Text style={styles.statVal} numberOfLines={1} adjustsFontSizeToFit>
            {activeKcal} kcal
          </Text>
        </View>
      </View>

      {isAndroid && healthConnectStatus === 'available' ? (
        <View style={styles.permissionBox}>
          <Text style={styles.permissionText}>
            Connect Android Health Connect to automatically sync up to 14 days of background steps (including Google Fit
            and wearables).
          </Text>
          <Pressable style={styles.primaryBtn} onPress={onConnectHealthConnect}>
            <HeartPulse size={15} color={colors.limeInk} />
            <Text style={styles.primaryText}>Connect Health Connect</Text>
          </Pressable>
        </View>
      ) : null}

      {isAndroid && healthConnectStatus === 'connected' ? (
        <Pressable style={styles.hcLink} onPress={onOpenHealthConnectSettings}>
          <HeartPulse size={13} color={colors.lime} />
          <Text style={styles.hcLinkText}>Health Connect synced (14-day history) · Manage</Text>
        </Pressable>
      ) : null}

      {status === 'denied' ? (
        <View style={styles.permissionBox}>
          <Text style={styles.permissionText}>
            {isAndroid
              ? 'FORM uses your phone’s built-in Physical Activity step sensor to count your steps automatically.'
              : 'FORM uses your iPhone’s built-in Motion & Fitness chip to automatically count steps all day—even when the app is closed.'}
          </Text>
          <View style={styles.permissionActions}>
            <Pressable style={styles.secondaryBtn} onPress={onRequestAccess}>
              <Text style={styles.secondaryText}>Try again</Text>
            </Pressable>
            <Pressable style={styles.primaryBtn} onPress={() => void Linking.openSettings()}>
              <Settings size={15} color={colors.limeInk} />
              <Text style={styles.primaryText}>Open Settings</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Text style={styles.footnote}>
          {isAndroid
            ? 'Steps track automatically from your Android hardware step sensor while active. Distance and active calories are estimated from your step count'
            : 'Steps sync automatically from your iPhone’s built-in motion coprocessor (last 7 days + live count). Distance and active calories are estimated from your step count'}
          {profile?.heightCm || profile?.weightKg ? ' and profile' : ''}.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#191f16',
    borderWidth: 1,
    borderColor: colors.limeBorder,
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  symbol: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 11,
    color: '#a9b59e',
    marginTop: 2,
  },
  syncBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusPillLive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotLive: {
    backgroundColor: colors.lime,
  },
  dotMuted: {
    backgroundColor: '#8e9489',
  },
  statusText: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#b5b8b0',
  },
  streakText: {
    fontSize: 11,
    color: '#a9b59e',
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 8,
  },
  statHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statLabel: {
    fontSize: 7.5,
    letterSpacing: 0.4,
    color: '#9ea592',
    fontWeight: '700',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  permissionBox: {
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 14,
    gap: 12,
  },
  permissionText: {
    fontSize: 12,
    lineHeight: 19,
    color: colors.textSoft,
  },
  permissionActions: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSoft,
  },
  primaryBtn: {
    flex: 1.4,
    flexDirection: 'row',
    gap: 7,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.limeInk,
  },
  footnote: {
    fontSize: 11,
    lineHeight: 17,
    color: '#8f9b83',
  },
  hcLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hcLinkText: {
    fontSize: 11,
    color: colors.lime,
    fontWeight: '600',
  },
  flex1: {
    flex: 1,
  },
  disabled: {
    opacity: 0.45,
  },
});
