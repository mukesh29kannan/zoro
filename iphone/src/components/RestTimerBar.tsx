import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { Pause, Play, RotateCcw, Timer, Volume2, VolumeX, X } from 'lucide-react-native';
import { triggerHaptic } from '../lib/native-files';
import { colors } from '../theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const chimeAsset = require('../../assets/chime.wav');

type Props = {
  triggerKey: number;
  defaultSeconds: number;
  autoStart: boolean;
  soundEnabled?: boolean;
  exerciseName?: string;
};

const presets = [60, 90, 120, 180];

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function RestTimerBar({
  triggerKey,
  defaultSeconds,
  autoStart,
  soundEnabled = true,
  exerciseName,
}: Props) {
  const [active, setActive] = useState(false);
  const [running, setRunning] = useState(false);
  const [totalSec, setTotalSec] = useState(defaultSeconds);
  const [remaining, setRemaining] = useState(defaultSeconds);
  const [doneBanner, setDoneBanner] = useState(false);
  const [muted, setMuted] = useState(!soundEnabled);

  const player = useAudioPlayer(chimeAsset);
  const endTimeRef = useRef<number | null>(null);
  const lastTriggerRef = useRef(triggerKey);
  const scheduledNotifIdRef = useRef<string | null>(null);

  useEffect(() => {
    setMuted(!soundEnabled);
  }, [soundEnabled]);

  const cancelLockScreenAlert = useCallback(async () => {
    const id = scheduledNotifIdRef.current;
    scheduledNotifIdRef.current = null;
    if (id && Platform.OS !== 'web') {
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
      } catch {
        // Ignore if already delivered or cancelled.
      }
    }
  }, []);

  const scheduleLockScreenAlert = useCallback(
    async (seconds: number) => {
      await cancelLockScreenAlert();
      if (Platform.OS === 'web' || seconds < 2) return;
      try {
        const perm = await Notifications.getPermissionsAsync();
        if (!perm.granted) return;
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: 'FORM · Rest Complete',
            body: exerciseName ? `Ready for your next set of ${exerciseName}.` : 'Ready for your next set.',
            sound: !muted,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds,
            repeats: false,
          },
        });
        scheduledNotifIdRef.current = id;
      } catch {
        // Lock Screen alert is optional if notification permissions are not granted.
      }
    },
    [cancelLockScreenAlert, exerciseName, muted]
  );

  const playChime = useCallback(() => {
    if (muted) return;
    try {
      player.seekTo(0);
      player.play();
    } catch {
      // Ignore audio errors if device audio session is unavailable.
    }
  }, [muted, player]);

  const startTimer = useCallback(
    (seconds: number) => {
      const clamped = Math.max(10, Math.min(600, seconds));
      setTotalSec(clamped);
      setRemaining(clamped);
      setActive(true);
      setRunning(true);
      setDoneBanner(false);
      endTimeRef.current = Date.now() + clamped * 1000;
      void scheduleLockScreenAlert(clamped);
    },
    [scheduleLockScreenAlert]
  );

  useEffect(() => {
    return () => {
      void cancelLockScreenAlert();
    };
  }, [cancelLockScreenAlert]);

  useEffect(() => {
    if (triggerKey !== lastTriggerRef.current) {
      lastTriggerRef.current = triggerKey;
      if (autoStart) {
        startTimer(defaultSeconds);
      }
    }
  }, [triggerKey, autoStart, defaultSeconds, startTimer]);

  useEffect(() => {
    if (!running || !active) return;
    const interval = setInterval(() => {
      if (!endTimeRef.current) return;
      const left = Math.ceil((endTimeRef.current - Date.now()) / 1000);
      if (left <= 0) {
        setRemaining(0);
        setRunning(false);
        setDoneBanner(true);
        endTimeRef.current = null;
        scheduledNotifIdRef.current = null;
        triggerHaptic('success');
        playChime();
      } else {
        setRemaining(left);
      }
    }, 250);
    return () => clearInterval(interval);
  }, [running, active, playChime]);

  function adjust(delta: number) {
    const next = Math.max(5, Math.min(600, remaining + delta));
    setRemaining(next);
    setTotalSec(prev => Math.max(prev, next));
    setDoneBanner(false);
    if (running) {
      endTimeRef.current = Date.now() + next * 1000;
      void scheduleLockScreenAlert(next);
    }
  }

  function togglePause() {
    if (remaining <= 0) {
      startTimer(defaultSeconds);
      return;
    }
    if (running) {
      setRunning(false);
      endTimeRef.current = null;
      void cancelLockScreenAlert();
    } else {
      endTimeRef.current = Date.now() + remaining * 1000;
      setRunning(true);
      setDoneBanner(false);
      void scheduleLockScreenAlert(remaining);
    }
  }

  if (!active) {
    return (
      <View style={styles.collapsedRow}>
        <Pressable style={styles.startPill} onPress={() => startTimer(defaultSeconds)}>
          <Timer size={14} color={colors.lime} />
          <Text style={styles.startPillText}>Rest ({formatClock(defaultSeconds)})</Text>
        </Pressable>
        <View style={styles.miniPresets}>
          {presets.map(p => (
            <Pressable key={p} style={styles.miniPresetBtn} onPress={() => startTimer(p)}>
              <Text style={styles.miniPresetText}>{p >= 120 ? `${p / 60}m` : `${p}s`}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  const pct = totalSec > 0 ? Math.max(0, Math.min(100, (remaining / totalSec) * 100)) : 0;

  return (
    <View style={[styles.timerBox, doneBanner && styles.timerBoxDone]}>
      <View style={styles.topRow}>
        <View style={styles.clockRow}>
          <Timer size={16} color={colors.lime} />
          <Text style={styles.clockText}>{doneBanner ? 'REST DONE' : formatClock(remaining)}</Text>
          {doneBanner ? <Text style={styles.doneNote}>Next set ready</Text> : null}
        </View>
        <View style={styles.controlsRow}>
          <Pressable style={styles.adjustBtn} onPress={() => adjust(-15)}>
            <Text style={styles.adjustText}>-15s</Text>
          </Pressable>
          <Pressable style={styles.adjustBtn} onPress={() => adjust(15)}>
            <Text style={styles.adjustText}>+15s</Text>
          </Pressable>
          <Pressable
            style={styles.iconBtn}
            accessibilityLabel={muted ? 'Unmute chime' : 'Mute chime'}
            onPress={() => setMuted(v => !v)}
          >
            {muted ? <VolumeX size={13} color={colors.muted} /> : <Volume2 size={13} color={colors.lime} />}
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={togglePause}>
            {running ? <Pause size={14} color={colors.text} /> : <Play size={14} color={colors.lime} />}
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => startTimer(defaultSeconds)}>
            <RotateCcw size={14} color={colors.textSoft} />
          </Pressable>
          <Pressable
            style={styles.iconBtn}
            onPress={() => {
              setActive(false);
              setRunning(false);
              setDoneBanner(false);
              endTimeRef.current = null;
              void cancelLockScreenAlert();
            }}
          >
            <X size={14} color={colors.muted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginHorizontal: 18,
    marginBottom: 8,
  },
  startPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  startPillText: {
    fontSize: 11,
    color: colors.textSoft,
    fontWeight: '600',
  },
  miniPresets: {
    flexDirection: 'row',
    gap: 4,
  },
  miniPresetBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniPresetText: {
    fontSize: 10,
    color: colors.muted,
    fontWeight: '700',
  },
  timerBox: {
    marginHorizontal: 18,
    marginBottom: 8,
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#232a1d',
    borderWidth: 1,
    borderColor: colors.limeBorder,
    gap: 8,
  },
  timerBoxDone: {
    backgroundColor: '#2c3c1e',
    borderColor: colors.lime,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  clockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clockText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.lime,
    fontVariant: ['tabular-nums'],
  },
  doneNote: {
    fontSize: 10,
    color: colors.text,
    fontWeight: '600',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  adjustBtn: {
    paddingHorizontal: 7,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  adjustText: {
    fontSize: 10,
    color: colors.text,
    fontWeight: '700',
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.lime,
  },
});
