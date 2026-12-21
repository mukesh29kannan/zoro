import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialStore, isStore, type Store } from '../lib/training';

const STORE_KEY = 'form.v1';
const RECOVERY_KEY = 'form.recovery';

export function useLocalStore() {
  const [data, setData] = useState<Store>(initialStore);
  const current = useRef<Store>(data);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [protectedRaw, setProtectedRaw] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);

  const locked = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writeChain = useRef<Promise<boolean>>(Promise.resolve(true));

  const accept = useCallback((next: Store) => {
    current.current = next;
    setData(next);
  }, []);

  const protect = useCallback((message: string, raw: string | null) => {
    locked.current = true;
    setBlocked(true);
    setSaving(false);
    setProtectedRaw(raw);
    setError(message);
  }, []);

  const flushAsync = useCallback(async (): Promise<boolean> => {
    if (!dirty.current || locked.current) return !locked.current;
    const raw = JSON.stringify(current.current);
    try {
      await AsyncStorage.setItem(STORE_KEY, raw);
      dirty.current = false;
      setSaving(false);
      setError('');
      return true;
    } catch {
      setSaving(false);
      setError('Storage is unavailable or full. Changes are in memory; export a backup before closing.');
      return false;
    }
  }, []);

  const enqueueFlush = useCallback(() => {
    writeChain.current = writeChain.current.then(() => flushAsync());
    return writeChain.current;
  }, [flushAsync]);

  const reload = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    setReady(false);
    try {
      const raw = await AsyncStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (!isStore(parsed)) {
          protect(
            'Saved data could not be read. It is protected from being overwritten. Export the original file or restore a valid backup.',
            raw
          );
        } else {
          locked.current = false;
          dirty.current = false;
          setBlocked(false);
          setProtectedRaw(null);
          setError('');
          const hasRecords =
            parsed.sessions.length > 0 ||
            parsed.draft !== null ||
            parsed.health !== undefined ||
            Object.keys(parsed.steps).length > 0;
          accept({
            ...parsed,
            preferences: parsed.preferences ?? (hasRecords ? { programId: 'hybrid', customPrograms: [] } : undefined),
          });
        }
      } else {
        locked.current = false;
        dirty.current = false;
        setBlocked(false);
        setProtectedRaw(null);
        setError('');
        accept(initialStore);
      }
    } catch {
      let raw: string | null = null;
      try {
        raw = await AsyncStorage.getItem(STORE_KEY);
      } catch {
        // Storage itself may be unavailable.
      }
      protect('Saved data could not be read. Export the original file if available, or restore a valid backup.', raw);
    } finally {
      setReady(true);
    }
  }, [accept, protect]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onAppState = (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (timer.current) {
          clearTimeout(timer.current);
          timer.current = null;
        }
        void enqueueFlush();
      }
    };
    const sub = AppState.addEventListener('change', onAppState);
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
      void enqueueFlush();
    };
  }, [enqueueFlush]);

  const update = useCallback(
    (next: Store, options?: { defer?: boolean }): boolean => {
      if (!ready || locked.current) return false;
      if (!isStore(next)) {
        setError('This change contains invalid data and could not be saved.');
        return false;
      }
      accept(next);
      dirty.current = true;
      setSaving(true);
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (options?.defer) {
        timer.current = setTimeout(() => {
          timer.current = null;
          void enqueueFlush();
        }, 400);
        return true;
      }
      void enqueueFlush();
      return true;
    },
    [accept, enqueueFlush, ready]
  );

  const restore = useCallback(
    async (next: Store): Promise<boolean> => {
      if (!isStore(next)) return false;
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      try {
        const previous = await AsyncStorage.getItem(STORE_KEY);
        if (previous) {
          await AsyncStorage.setItem(RECOVERY_KEY, previous);
        }
        const raw = JSON.stringify(next);
        await AsyncStorage.setItem(STORE_KEY, raw);
        locked.current = false;
        dirty.current = false;
        setBlocked(false);
        setProtectedRaw(null);
        setSaving(false);
        setError('');
        accept(next);
        return true;
      } catch {
        setError('The backup could not be saved. Free device storage and try again. Your current records remain available.');
        return false;
      }
    },
    [accept]
  );

  const updateWith = useCallback(
    (mutator: (prev: Store) => Store | null, options?: { defer?: boolean }): boolean => {
      if (!ready || locked.current) return false;
      const next = mutator(current.current);
      if (!next) return true;
      return update(next, options);
    },
    [ready, update]
  );

  return { data, update, updateWith, restore, reload, ready, error, saving, blocked, protectedRaw };
}
