'use client';

import { useEffect, useRef, useState } from 'react';
import { initialStore, isStore, type Draft, type Store } from '@/lib/training';

const MAIN_KEY = 'form.v1';
const DRAFT_KEY = 'form.draft.v1';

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
  const current = useRef(data);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [protectedRaw, setProtectedRaw] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const lastMainRaw = useRef<string | null>(null);
  const lastDraftRaw = useRef<string | null>(null);
  const locked = useRef(false);
  const mainDirty = useRef(false);
  const draftDirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => boolean>(() => false);

  function accept(next: Store) {
    current.current = next;
    setData(next);
  }

  function protect(message: string, raw: string | null) {
    locked.current = true;
    setBlocked(true);
    setSaving(false);
    setProtectedRaw(raw);
    setError(message);
  }

  function flush() {
    if ((!mainDirty.current && !draftDirty.current) || locked.current) return !locked.current;
    try {
      const diskMain = localStorage.getItem(MAIN_KEY);
      const diskDraft = localStorage.getItem(DRAFT_KEY);
      if (diskMain !== lastMainRaw.current || diskDraft !== lastDraftRaw.current) {
        protect(
          'Another tab changed your records. Export your current work, then reload saved data before continuing.',
          diskMain
        );
        return false;
      }

      // Hot key: write only the small active draft payload during live workout typing.
      if (draftDirty.current) {
        if (current.current.draft) {
          const rawDraft = JSON.stringify(current.current.draft);
          localStorage.setItem(DRAFT_KEY, rawDraft);
          lastDraftRaw.current = rawDraft;
        } else {
          localStorage.removeItem(DRAFT_KEY);
          lastDraftRaw.current = null;
        }
        draftDirty.current = false;
      }

      // Cold key: write full archive (with draft stripped so it is not duplicated).
      if (mainDirty.current) {
        const coldStore: Store = { ...current.current, draft: null };
        const rawMain = JSON.stringify(coldStore);
        localStorage.setItem(MAIN_KEY, rawMain);
        lastMainRaw.current = rawMain;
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
  }
  flushRef.current = flush;

  useEffect(() => {
    try {
      const rawMain = localStorage.getItem(MAIN_KEY);
      const rawDraft = localStorage.getItem(DRAFT_KEY);
      lastMainRaw.current = rawMain;
      lastDraftRaw.current = rawDraft;

      if (rawMain) {
        const parsedMain: unknown = JSON.parse(rawMain);
        let parsedDraft: Draft | null | undefined;
        if (rawDraft) {
          parsedDraft = JSON.parse(rawDraft) as Draft;
        }
        const combined =
          parsedMain && typeof parsedMain === 'object' && !Array.isArray(parsedMain) && parsedDraft !== undefined
            ? { ...(parsedMain as Record<string, unknown>), draft: parsedDraft }
            : parsedMain;

        if (!isStore(combined)) {
          protect(
            'Saved data could not be read. It is protected from being overwritten. Download the original file or restore a valid backup.',
            rawMain
          );
        } else {
          accept({
            ...combined,
            preferences:
              combined.preferences ??
              (combined.sessions.length || combined.draft || combined.health || Object.keys(combined.steps).length
                ? { programId: 'hybrid', customPrograms: [] }
                : undefined),
          });
        }
      } else if (rawDraft) {
        const parsedDraft = JSON.parse(rawDraft) as Draft;
        const combined = { ...initialStore, draft: parsedDraft };
        if (isStore(combined)) accept(combined);
      }
    } catch {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(MAIN_KEY);
      } catch {
        /* Storage access itself can be denied. */
      }
      protect('Saved data could not be read. Download the original file if available, or restore a valid backup.', raw);
    }
    setReady(true);

    function onStorage(event: StorageEvent) {
      if (event.key !== MAIN_KEY && event.key !== DRAFT_KEY && event.key !== null) return;
      if (timer.current) clearTimeout(timer.current);
      protect(
        'Records changed in another tab. Export any current work, then reload saved data to continue.',
        event.key === MAIN_KEY ? event.newValue : lastMainRaw.current
      );
    }
    const flushHidden = () => {
      if (document.visibilityState === 'hidden') flushRef.current();
    };
    const flushPage = () => {
      flushRef.current();
    };
    const beforeClose = (event: BeforeUnloadEvent) => {
      if (mainDirty.current || draftDirty.current) {
        flushRef.current();
        if (mainDirty.current || draftDirty.current) {
          event.preventDefault();
          event.returnValue = '';
        }
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', flushPage);
    window.addEventListener('beforeunload', beforeClose);
    document.addEventListener('visibilitychange', flushHidden);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      flushRef.current();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', flushPage);
      window.removeEventListener('beforeunload', beforeClose);
      document.removeEventListener('visibilitychange', flushHidden);
    };
  }, []);

  function update(next: Store, options?: { defer?: boolean }) {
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
    if (timer.current) clearTimeout(timer.current);
    if (options?.defer) {
      timer.current = setTimeout(() => flushRef.current(), 350);
      return true;
    }
    return flush();
  }

  function restore(next: Store) {
    if (!isStore(next)) return false;
    if (timer.current) clearTimeout(timer.current);
    try {
      const previous = localStorage.getItem(MAIN_KEY);
      if (previous) localStorage.setItem('form.recovery', previous);
      const rawMain = JSON.stringify({ ...next, draft: null });
      localStorage.setItem(MAIN_KEY, rawMain);
      lastMainRaw.current = rawMain;
      if (next.draft) {
        const rawDraft = JSON.stringify(next.draft);
        localStorage.setItem(DRAFT_KEY, rawDraft);
        lastDraftRaw.current = rawDraft;
      } else {
        localStorage.removeItem(DRAFT_KEY);
        lastDraftRaw.current = null;
      }
      locked.current = false;
      mainDirty.current = false;
      draftDirty.current = false;
      setBlocked(false);
      setProtectedRaw(null);
      setSaving(false);
      accept(next);
      setError('');
      return true;
    } catch {
      setError(
        'The backup could not be saved. Free browser storage and try again. Your current records remain available.'
      );
      return false;
    }
  }

  return { data, update, restore, ready, error, saving, blocked, protectedRaw };
}
