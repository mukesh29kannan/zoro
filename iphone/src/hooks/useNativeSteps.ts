import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { Pedometer } from 'expo-sensors';
import { last7DayWindows } from '../lib/native-steps';
import { dateKey } from '../lib/training';

export type StepSensorStatus = 'checking' | 'tracking' | 'denied' | 'unavailable';

type Options = {
  enabled: boolean;
  onSync: (incoming: Record<string, number>) => void;
};

export function useNativeSteps({ enabled, onSync }: Options) {
  const [status, setStatus] = useState<StepSensorStatus>('checking');
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const watchSubRef = useRef<Pedometer.Subscription | null>(null);
  const baselineTodayStepsRef = useRef<number>(0);
  const baselineDayKeyRef = useRef<string>(dateKey());
  const mountedRef = useRef(true);

  const stopWatching = useCallback(() => {
    if (watchSubRef.current) {
      watchSubRef.current.remove();
      watchSubRef.current = null;
    }
  }, []);

  const query7Days = useCallback(async () => {
    if (Platform.OS !== 'ios') return false;
    setSyncing(true);
    try {
      const now = new Date();
      const windows = last7DayWindows(now);
      const results = await Promise.all(
        windows.map(async w => {
          try {
            const res = await Pedometer.getStepCountAsync(w.start, w.end);
            return [w.key, Math.max(0, Math.floor(res.steps))] as const;
          } catch {
            return null;
          }
        })
      );

      if (!mountedRef.current) return false;

      const incoming: Record<string, number> = {};
      for (const entry of results) {
        if (!entry) continue;
        incoming[entry[0]] = entry[1];
      }

      const todayKey = dateKey(now);
      baselineDayKeyRef.current = todayKey;
      baselineTodayStepsRef.current = incoming[todayKey] ?? 0;

      if (Object.keys(incoming).length > 0) {
        onSyncRef.current(incoming);
      }
      setLastSyncedAt(new Date());
      return true;
    } finally {
      if (mountedRef.current) setSyncing(false);
    }
  }, []);

  const startLiveWatch = useCallback(() => {
    stopWatching();
    if (Platform.OS !== 'ios') return;
    try {
      watchSubRef.current = Pedometer.watchStepCount(result => {
        if (!mountedRef.current) return;
        const now = new Date();
        const todayKey = dateKey(now);
        if (todayKey !== baselineDayKeyRef.current) {
          // Crossed midnight while app was open — re-query exact day boundaries.
          void query7Days().then(() => {
            if (mountedRef.current) startLiveWatch();
          });
          return;
        }
        const liveTotal = baselineTodayStepsRef.current + Math.max(0, Math.floor(result.steps));
        onSyncRef.current({ [todayKey]: liveTotal });
        setLastSyncedAt(now);
      });
    } catch {
      // Live watch is best-effort; periodic & foreground 7-day queries still keep steps accurate.
    }
  }, [query7Days, stopWatching]);

  const initializeAndSync = useCallback(
    async (requestIfNeeded: boolean) => {
      if (!enabled) return;
      if (Platform.OS !== 'ios') {
        setStatus('unavailable');
        return;
      }

      try {
        const available = await Pedometer.isAvailableAsync();
        if (!mountedRef.current) return;
        if (!available) {
          setStatus('unavailable');
          return;
        }

        let perm = await Pedometer.getPermissionsAsync();
        if (!mountedRef.current) return;

        if (!perm.granted && requestIfNeeded && perm.canAskAgain) {
          perm = await Pedometer.requestPermissionsAsync();
          if (!mountedRef.current) return;
        }

        if (!perm.granted) {
          stopWatching();
          setStatus('denied');
          return;
        }

        setStatus('tracking');
        await query7Days();
        if (mountedRef.current) {
          startLiveWatch();
        }
      } catch {
        if (mountedRef.current) {
          setStatus('unavailable');
        }
      }
    },
    [enabled, query7Days, startLiveWatch, stopWatching]
  );

  useEffect(() => {
    mountedRef.current = true;
    if (enabled) {
      void initializeAndSync(true);
    }
    return () => {
      mountedRef.current = false;
      stopWatching();
    };
  }, [enabled, initializeAndSync, stopWatching]);

  // Re-sync automatically when returning from background or every 60s while active.
  useEffect(() => {
    if (!enabled || status !== 'tracking') return;

    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        void query7Days().then(() => {
          if (mountedRef.current) startLiveWatch();
        });
      }
    }, 60000);

    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        void query7Days().then(() => {
          if (mountedRef.current) startLiveWatch();
        });
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [enabled, status, query7Days, startLiveWatch]);

  const syncNow = useCallback(async () => {
    if (status === 'tracking') {
      await query7Days();
      startLiveWatch();
    } else {
      await initializeAndSync(true);
    }
  }, [status, query7Days, startLiveWatch, initializeAndSync]);

  const requestAccess = useCallback(async () => {
    await initializeAndSync(true);
  }, [initializeAndSync]);

  return {
    status,
    syncing,
    lastSyncedAt,
    syncNow,
    requestAccess,
  };
}
