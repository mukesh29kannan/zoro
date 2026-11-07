'use client';
import { useEffect, useRef, useState } from 'react';
import { initialStore, isStore, type Store } from '@/lib/training';

const key = 'form.v1';
export function useLocalStore() {
  const [data, setData] = useState<Store>(initialStore);
  const current = useRef(data);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [protectedRaw, setProtectedRaw] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const lastRaw = useRef<string | null>(null);
  const locked = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => boolean>(() => false);
  function accept(next: Store) { current.current = next; setData(next); }
  function protect(message: string, raw: string | null) { locked.current = true; setBlocked(true); setSaving(false); setProtectedRaw(raw); setError(message); }
  function flush() {
    if (!dirty.current || locked.current) return !locked.current;
    try {
      const disk = localStorage.getItem(key);
      if (disk !== lastRaw.current) { protect('Another tab changed your records. Export your current work, then reload saved data before continuing.', disk); return false; }
      const raw = JSON.stringify(current.current);
      localStorage.setItem(key, raw); lastRaw.current = raw; dirty.current = false; setSaving(false); setError(''); return true;
    } catch { setSaving(false); setError('Storage is unavailable or full. Changes are in memory; export a backup before closing.'); return false; }
  }
  flushRef.current = flush;
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key); lastRaw.current = raw;
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (!isStore(parsed)) protect('Saved data could not be read. It is protected from being overwritten. Download the original file or restore a valid backup.', raw);
        else accept({ ...parsed, preferences: parsed.preferences ?? (parsed.sessions.length || parsed.draft || parsed.health || Object.keys(parsed.steps).length ? { programId: 'hybrid', customPrograms: [] } : undefined) });
      }
    } catch {
      let raw: string | null = null; try { raw = localStorage.getItem(key); } catch { /* Storage access itself can be denied. */ }
      protect('Saved data could not be read. Download the original file if available, or restore a valid backup.', raw);
    }
    setReady(true);
    function onStorage(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return;
      if (timer.current) clearTimeout(timer.current);
      protect('Records changed in another tab. Export any current work, then reload saved data to continue.', event.newValue);
    }
    const flushHidden = () => { if (document.visibilityState === 'hidden') flushRef.current(); };
    const flushPage = () => { flushRef.current(); };
    const beforeClose = (event: BeforeUnloadEvent) => { if (dirty.current) { flushRef.current(); if (dirty.current) { event.preventDefault(); event.returnValue = ''; } } };
    window.addEventListener('storage', onStorage); window.addEventListener('pagehide', flushPage); window.addEventListener('beforeunload', beforeClose); document.addEventListener('visibilitychange', flushHidden);
    return () => { if (timer.current) clearTimeout(timer.current); flushRef.current(); window.removeEventListener('storage', onStorage); window.removeEventListener('pagehide', flushPage); window.removeEventListener('beforeunload', beforeClose); document.removeEventListener('visibilitychange', flushHidden); };
  }, []);
  function update(next: Store, options?: { defer?: boolean }) {
    if (!ready || locked.current) return false;
    if (!isStore(next)) { setError('This change contains invalid data and could not be saved.'); return false; }
    accept(next); dirty.current = true; setSaving(true);
    if (timer.current) clearTimeout(timer.current);
    if (options?.defer) { timer.current = setTimeout(() => flushRef.current(), 400); return true; }
    return flush();
  }
  function restore(next: Store) {
    if (!isStore(next)) return false;
    if (timer.current) clearTimeout(timer.current);
    try {
      const previous = localStorage.getItem(key);
      if (previous) localStorage.setItem('form.recovery', previous);
      const raw = JSON.stringify(next); localStorage.setItem(key, raw); lastRaw.current = raw;
      locked.current = false; dirty.current = false; setBlocked(false); setProtectedRaw(null); setSaving(false); accept(next); setError(''); return true;
    } catch { setError('The backup could not be saved. Free browser storage and try again. Your current records remain available.'); return false; }
  }
  return { data, update, restore, ready, error, saving, blocked, protectedRaw };
}
