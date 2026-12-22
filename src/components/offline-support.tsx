'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export default function OfflineSupport() {
  const requestedReload = useRef(false);
  const [updateError, setUpdateError] = useState('');
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let mounted = true;

    const onControllerChange = () => {
      if (requestedReload.current) window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    void navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then(reg => {
        if (!mounted) return;
        if (reg.waiting) setWaitingWorker(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller && mounted) {
              setWaitingWorker(installing);
            }
          });
        });
      })
      .catch(() => {
        // Logging and backups still work when the browser disallows offline caching.
      });

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  if (!waitingWorker) return null;

  return (
    <div className="pwa-update-toast" role="status" aria-live="polite">
      <span>{updateError || 'A new version of FORM is ready.'}</span>
      <button
        type="button"
        className="undo-toast-btn"
        onClick={() => {
          const event = new Event('form:before-update', { cancelable: true });
          if (!window.dispatchEvent(event)) { setUpdateError('Export your current work before reloading.'); return; }
          requestedReload.current = true; waitingWorker.postMessage('SKIP_WAITING');
        }}
      >
        <RefreshCw size={13} /> Reload
      </button>
    </div>
  );
}
