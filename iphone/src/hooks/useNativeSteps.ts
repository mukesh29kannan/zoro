import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { Pedometer } from 'expo-sensors';
import {
  getHealthConnectAvailability,
  hasHealthConnectStepsPermission,
  openHealthConnectApp,
  readHealthConnectStepsLastDays,
  requestHealthConnectStepsPermission,
} from '../lib/android-health-connect';
import { last7DayWindows } from '../lib/native-steps';
import { dateKey } from '../lib/training';

export type StepSensorStatus = 'checking' | 'tracking' | 'denied' | 'unavailable';
export type HealthConnectStatus = 'connected' | 'available' | 'needs_update' | 'unavailable';

type Options = {
  enabled: boolean;
  todaySavedSteps: number;
  onSync: (incoming: Record<string, number>) => void;
};

async function ensureAndroidActivityPermission(requestIfNeeded: boolean): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version) || 0;
  if (apiLevel < 29) return true;

  const perm = PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION;
  if (!perm) return true;

  const already = await PermissionsAndroid.check(perm);
  if (already) return true;
  if (!requestIfNeeded) return false;

  const result = await PermissionsAndroid.request(perm, {
    title: 'Physical Activity Permission',
    message: 'Allow FORM to automatically track your daily steps using your phone’s built-in step counter.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export function useNativeSteps({ enabled, todaySavedSteps, onSync }: Options) {
  const [status, setStatus] = useState<StepSensorStatus>('checking');
  const [healthConnectStatus, setHealthConnectStatus] = useState<HealthConnectStatus>('unavailable');
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const todaySavedStepsRef = useRef(todaySavedSteps);
  todaySavedStepsRef.current = todaySavedSteps;

  const watchSubRef = useRef<Pedometer.Subscription | null>(null);
  const baselineTodayStepsRef = useRef<number>(todaySavedSteps);
  const baselineDayKeyRef = useRef<string>(dateKey());
  const androidLastWatchStepsRef = useRef<number>(0);
  const mountedRef = useRef(true);

  const stopWatching = useCallback(() => {
    if (watchSubRef.current) {
      watchSubRef.current.remove();
      watchSubRef.current = null;
    }
  }, []);

  const syncHealthConnectAndroid = useCallback(async (requestPermissionIfAvailable = false) => {
    if (Platform.OS !== 'android') return false;
    setSyncing(true);
    try {
      const avail = await getHealthConnectAvailability();
      if (!mountedRef.current) return false;
      if (avail !== 'available') {
        setHealthConnectStatus(avail);
        return false;
      }

      let granted = await hasHealthConnectStepsPermission();
      if (!granted && requestPermissionIfAvailable) {
        granted = await requestHealthConnectStepsPermission();
      }
      if (!mountedRef.current) return false;

      if (!granted) {
        setHealthConnectStatus('available');
        return false;
      }

      setHealthConnectStatus('connected');
      const hcSteps = await readHealthConnectStepsLastDays(14);
      if (!mountedRef.current) return false;

      if (Object.keys(hcSteps).length > 0) {
        onSyncRef.current(hcSteps);
        const todayKey = dateKey();
        if (hcSteps[todayKey] !== undefined) {
          baselineDayKeyRef.current = todayKey;
          baselineTodayStepsRef.current = Math.max(baselineTodayStepsRef.current, hcSteps[todayKey]);
        }
      }
      setLastSyncedAt(new Date());
      return true;
    } finally {
      if (mountedRef.current) setSyncing(false);
    }
  }, []);

  const query7DaysIos = useCallback(async () => {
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
    if (Platform.OS === 'web') return;

    try {
      if (Platform.OS === 'android') {
        baselineDayKeyRef.current = dateKey();
        baselineTodayStepsRef.current = Math.max(0, Math.floor(todaySavedStepsRef.current));
        androidLastWatchStepsRef.current = 0;

        watchSubRef.current = Pedometer.watchStepCount(result => {
          if (!mountedRef.current) return;
          const now = new Date();
          const todayKey = dateKey(now);
          const rawSteps = Math.max(0, Math.floor(result.steps));
          const delta = Math.max(0, rawSteps - androidLastWatchStepsRef.current);
          androidLastWatchStepsRef.current = rawSteps;

          if (todayKey !== baselineDayKeyRef.current) {
            baselineDayKeyRef.current = todayKey;
            baselineTodayStepsRef.current = delta;
          } else {
            baselineTodayStepsRef.current += delta;
          }

          onSyncRef.current({ [todayKey]: baselineTodayStepsRef.current });
          setLastSyncedAt(now);
        });
        return;
      }

      watchSubRef.current = Pedometer.watchStepCount(result => {
        if (!mountedRef.current) return;
        const now = new Date();
        const todayKey = dateKey(now);
        if (todayKey !== baselineDayKeyRef.current) {
          void query7DaysIos().then(() => {
            if (mountedRef.current) startLiveWatch();
          });
          return;
        }
        const liveTotal = baselineTodayStepsRef.current + Math.max(0, Math.floor(result.steps));
        onSyncRef.current({ [todayKey]: liveTotal });
        setLastSyncedAt(now);
      });
    } catch {
      // Live watch is best-effort.
    }
  }, [query7DaysIos, stopWatching]);

  const initializeAndSync = useCallback(
    async (requestIfNeeded: boolean) => {
      if (!enabled) return;
      if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
        setStatus('unavailable');
        return;
      }

      try {
        if (Platform.OS === 'android') {
          // 1. Check & sync Health Connect silently if already permitted (for full 14-day background history).
          const hcSynced = await syncHealthConnectAndroid(false);

          // 2. Also attach hardware step sensor for live step updates.
          const androidPermGranted = await ensureAndroidActivityPermission(requestIfNeeded);
          if (!mountedRef.current) return;
          if (!androidPermGranted) {
            stopWatching();
            setStatus(hcSynced ? 'tracking' : 'denied');
            return;
          }
        }

        const available = await Pedometer.isAvailableAsync();
        if (!mountedRef.current) return;
        if (!available) {
          setStatus(Platform.OS === 'android' && healthConnectStatus === 'connected' ? 'tracking' : 'unavailable');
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
          setStatus(Platform.OS === 'android' && healthConnectStatus === 'connected' ? 'tracking' : 'denied');
          return;
        }

        setStatus('tracking');
        if (Platform.OS === 'ios') {
          await query7DaysIos();
        } else {
          setLastSyncedAt(new Date());
        }
        if (mountedRef.current) {
          startLiveWatch();
        }
      } catch {
        if (mountedRef.current) {
          setStatus('unavailable');
        }
      }
    },
    [enabled, healthConnectStatus, query7DaysIos, startLiveWatch, stopWatching, syncHealthConnectAndroid]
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

  useEffect(() => {
    if (!enabled || (status !== 'tracking' && healthConnectStatus !== 'connected')) return;

    const refresh = () => {
      if (Platform.OS === 'ios') {
        void query7DaysIos().then(() => {
          if (mountedRef.current) startLiveWatch();
        });
      } else {
        void syncHealthConnectAndroid(false).then(() => {
          const todayKey = dateKey();
          if (todayKey !== baselineDayKeyRef.current) {
            startLiveWatch();
          }
        });
      }
    };

    const interval = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, 60000);

    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') refresh();
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [enabled, status, healthConnectStatus, query7DaysIos, startLiveWatch, syncHealthConnectAndroid]);

  const syncNow = useCallback(async () => {
    if (Platform.OS === 'ios') {
      if (status === 'tracking') {
        await query7DaysIos();
        startLiveWatch();
      } else {
        await initializeAndSync(true);
      }
    } else {
      await syncHealthConnectAndroid(false);
      if (status === 'tracking') {
        startLiveWatch();
        setLastSyncedAt(new Date());
      } else {
        await initializeAndSync(true);
      }
    }
  }, [status, query7DaysIos, startLiveWatch, initializeAndSync, syncHealthConnectAndroid]);

  const connectHealthConnect = useCallback(async () => {
    const ok = await syncHealthConnectAndroid(true);
    if (ok) {
      setStatus('tracking');
    }
    return ok;
  }, [syncHealthConnectAndroid]);

  const requestAccess = useCallback(async () => {
    await initializeAndSync(true);
  }, [initializeAndSync]);

  return {
    status,
    healthConnectStatus,
    syncing,
    lastSyncedAt,
    syncNow,
    requestAccess,
    connectHealthConnect,
    openHealthConnectSettings: openHealthConnectApp,
  };
}
