'use client';
import { useEffect } from 'react';

export default function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // Logging and backups still work when the browser disallows offline caching.
    });
  }, []);
  return null;
}
