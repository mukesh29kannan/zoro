'use client';
import { useEffect, useState } from 'react';
import { initialStore, isStore, Store } from '@/lib/training';
export function useLocalStore() {
  const [data, setData] = useState<Store>(initialStore);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { try { const raw = localStorage.getItem('form.v1'); if (raw) { const parsed: unknown = JSON.parse(raw); if (!isStore(parsed)) throw new Error('Invalid data'); setData(parsed); } } catch { setError('Saved data could not be read. Export any available data before reloading.'); } setReady(true); }, []);
  function update(next: Store) { setData(next); try { localStorage.setItem('form.v1', JSON.stringify(next)); setError(''); return true; } catch { setError('Storage is unavailable or full. Your changes are only in memory; export a backup.'); return false; } }
  return { data, update, ready, error };
}
