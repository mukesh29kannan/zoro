'use client';

import { useEffect, useRef, useState } from 'react';
import { initialStore, isStore, type Store } from '@/lib/training';
import {
  commitDraft, commitStore, protectedStorageText, readPersistedStore, readRecoveryStore,
  readStorageState, readRecoveryText, STORAGE_KEYS, StorageConflictError, type StorageState,
} from '../../packages/form-core/browser-storage';
import { rememberSessionStore } from '@/lib/session-memory';

export type StoreUpdate = Store | ((current: Store) => Store);
function onlyDraftChanged(previous: Store, next: Store) {
  const { draft: oldDraft, ...before } = previous;
  const { draft: newDraft, ...after } = next;
  void oldDraft; void newDraft;
  return Object.keys({ ...before, ...after }).every(key =>
    before[key as keyof typeof before] === after[key as keyof typeof after]);
}
export function useLocalStore() {
  const [data, setData] = useState<Store>(initialStore);
  const current = useRef(data);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [protectedRaw, setProtectedRaw] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recoveryData, setRecoveryData] = useState<Store | null>(null);
  const [recoveryRaw, setRecoveryRaw] = useState<string | null>(null);
  const disk = useRef<StorageState>({ mainRaw: null, draftRaw: null });
  const locked = useRef(false);
  const dirty = useRef<'archive' | 'draft' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => boolean>(() => false);

  function accept(next: Store) { current.current = next; rememberSessionStore(next); setData(next); }
  function protect(message: string, state = disk.current) {
    locked.current = true; setBlocked(true); setSaving(false);
    setProtectedRaw(protectedStorageText(state)); setError(message);
  }
  function flush() {
    if (!dirty.current || locked.current) return !locked.current;
    try {
      disk.current = dirty.current === 'draft'
        ? commitDraft(localStorage, current.current, disk.current)
        : commitStore(localStorage, current.current, disk.current);
      dirty.current = null; setSaving(false); setError(''); return true;
    } catch (cause) {
      setSaving(false);
      if (cause instanceof StorageConflictError) {
        let latest = disk.current; try { latest = readStorageState(localStorage); } catch { /* Keep the known snapshot. */ }
        protect(cause.message, latest);
      } else setError('Storage is unavailable or full. Changes are in memory; export a backup before closing.');
      return false;
    }
  }
  flushRef.current = flush;
  useEffect(() => {
    try {
      disk.current = readStorageState(localStorage);
      const stored = readPersistedStore(disk.current);
      accept({ ...stored, preferences: stored.preferences ??
        (stored.sessions.length || stored.draft || stored.health || Object.keys(stored.steps).length
          ? { programId: 'hybrid', customPrograms: [] } : undefined) });
      try {
        setRecoveryData(readRecoveryStore(localStorage));
        setRecoveryRaw(readRecoveryText(localStorage));
      } catch { /* An inaccessible previous backup must not block valid current records. */ }
    } catch {
      protect('Saved data could not be read. The archive and active draft are protected. Download the original file or restore a valid backup.');
    }
    setReady(true);
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== localStorage) return;
      if (event.key !== STORAGE_KEYS.main && event.key !== STORAGE_KEYS.draft && event.key !== null) return;
      if (timer.current) clearTimeout(timer.current);
      let latest = disk.current; try { latest = readStorageState(localStorage); } catch { /* Retain local data for export. */ }
      protect('Records changed in another tab. Export any current work, then reload saved data to continue.', latest);
    };
    const flushHidden = () => { if (document.visibilityState === 'hidden') flushRef.current(); };
    const flushPage = () => { flushRef.current(); };
    const beforeClose = (event: BeforeUnloadEvent) => {
      if (dirty.current) { flushRef.current(); if (dirty.current) { event.preventDefault(); event.returnValue = ''; } }
    };
    const beforeUpdate = (event: Event) => { if (!flushRef.current()) event.preventDefault(); };
    window.addEventListener('form:before-update', beforeUpdate);
    window.addEventListener('storage', onStorage); window.addEventListener('pagehide', flushPage);
    window.addEventListener('beforeunload', beforeClose); document.addEventListener('visibilitychange', flushHidden);
    return () => {
      if (timer.current) clearTimeout(timer.current); flushRef.current();
      window.removeEventListener('form:before-update', beforeUpdate);
      window.removeEventListener('storage', onStorage); window.removeEventListener('pagehide', flushPage);
      window.removeEventListener('beforeunload', beforeClose); document.removeEventListener('visibilitychange', flushHidden);
    };
  }, []);
  function update(change: StoreUpdate, options?: { defer?: boolean }) {
    if (!ready || locked.current) return false;
    const next = typeof change === 'function' ? change(current.current) : change;
    if (!isStore(next)) { setError('This change contains invalid data and could not be saved.'); return false; }
    if (next === current.current) return true;
    const draftOnly = onlyDraftChanged(current.current, next);
    accept(next); dirty.current = !draftOnly || dirty.current === 'archive' ? 'archive' : 'draft';
    setSaving(true); if (timer.current) clearTimeout(timer.current);
    if (options?.defer) { timer.current = setTimeout(() => flushRef.current(), 350); return true; }
    return flush();
  }
  function restore(next: Store) {
    if (!isStore(next)) return false;
    if (timer.current) clearTimeout(timer.current);
    try {
      disk.current = commitStore(localStorage, next, undefined, true);
      locked.current = false; dirty.current = null; setBlocked(false); setProtectedRaw(null);
      setSaving(false); accept(next); setError('');
      try { setRecoveryData(readRecoveryStore(localStorage)); setRecoveryRaw(readRecoveryText(localStorage)); } catch { /* Restore already committed. */ }
      return true;
    } catch {
      setError('The backup could not be saved. Your current archive and unfinished workout have not been replaced.'); return false;
    }
  }
  return { data, update, restore, ready, error, saving, blocked, protectedRaw, recoveryData, recoveryRaw };
}
