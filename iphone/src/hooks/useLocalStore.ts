import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialStore, isStore, type Draft, type Store } from '../lib/training';

const STORE_KEY = 'form.v1';
const DRAFT_KEY = 'form.draft.v1';
const RECOVERY_KEY = 'form.recovery';

function onlyDraftChanged(prev: Store, next: Store): boolean {
  return (
    prev.sessions === next.sessions &&
    prev.steps === next.steps &&
    prev.health === next.health &&
    prev.preferences === next.preferences &&
    prev.profile === next.profile &&
    prev.settings === next.settings &&
    prev.bodyWeightLog === next.bodyWeightLog &&
    prev.exerciseNotes === next.exerciseNotes &&
    prev.customExercises === next.customExercises &&
    prev.lastBackupAt === next.lastBackupAt
  );
}

export function useLocalStore() {
  const [data, setData] = useState<Store>(initialStore);
  const current = useRef<Store>(data);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [protectedRaw, setProtectedRaw] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);

  const locked = useRef(false);
  const mainDirty = useRef(false);
  const draftDirty = useRef(false);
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
    if ((!mainDirty.current && !draftDirty.current) || locked.current) return !locked.current;
    try {
      if (draftDirty.current) {
        if (current.current.draft) {
          await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(current.current.draft));
        } else {
          await AsyncStorage.removeItem(DRAFT_KEY);
        }
        draftDirty.current = false;
      }
      if (mainDirty.current) {
        const raw = JSON.stringify({ ...current.current, draft: null });
        await AsyncStorage.setItem(STORE_KEY, raw);
        mainDirty.current = false;
      }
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
      const [rawMain, rawDraft] = await Promise.all([
        AsyncStorage.getItem(STORE_KEY),
        AsyncStorage.getItem(DRAFT_KEY),
      ]);
      if (rawMain) {
        const parsedMain: unknown = JSON.parse(rawMain);
        const parsedDraft = rawDraft ? (JSON.parse(rawDraft) as Draft) : undefined;
        const combined =
          parsedMain && typeof parsedMain === 'object' && !Array.isArray(parsedMain) && parsedDraft !== undefined
            ? { ...(parsedMain as Record<string, unknown>), draft: parsedDraft }
            : parsedMain;

        if (!isStore(combined)) {
          protect(
            'Saved data could not be read. It is protected from being overwritten. Export the original file or restore a valid backup.',
            rawMain
          );
        } else {
          locked.current = false;
          mainDirty.current = false;
          draftDirty.current = false;
          setBlocked(false);
          setProtectedRaw(null);
          setError('');
          const hasRecords =
            combined.sessions.length > 0 ||
            combined.draft !== null ||
            combined.health !== undefined ||
            Object.keys(combined.steps).length > 0;
          accept({
            ...combined,
            preferences:
              combined.preferences ?? (hasRecords ? { programId: 'hybrid', customPrograms: [] } : undefined),
          });
        }
      } else {
        locked.current = false;
        mainDirty.current = false;
        draftDirty.current = false;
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
      const draftOnly = onlyDraftChanged(current.current, next);
      const draftChanged = current.current.draft !== next.draft;
      accept(next);
      if (draftOnly) {
        draftDirty.current = true;
      } else {
        mainDirty.current = true;
        if (draftChanged) draftDirty.current = true;
      }
      setSaving(true);
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (options?.defer) {
        timer.current = setTimeout(() => {
          timer.current = null;
          void enqueueFlush();
        }, 350);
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
        await AsyncStorage.setItem(STORE_KEY, JSON.stringify({ ...next, draft: null }));
        if (next.draft) {
          await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(next.draft));
        } else {
          await AsyncStorage.removeItem(DRAFT_KEY);
        }
        locked.current = false;
        mainDirty.current = false;
        draftDirty.current = false;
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
