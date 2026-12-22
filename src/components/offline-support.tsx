'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export default function OfflineSupport() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let mounted = true;

    const onControllerChange = () => {
      window.location.reload();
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
      <span>A new version of FORM is ready.</span>
      <button
        type="button"
        className="undo-toast-btn"
        onClick={() => waitingWorker.postMessage('SKIP_WAITING')}
      >
        <RefreshCw size={13} /> Reload
      </button>
    </div>
  );
}
