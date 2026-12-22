'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Read wall time so Safari suspension/background throttling cannot shorten a logged hold. */
export function useStopwatch(limitSeconds = 3600) {
  const accumulated = useRef(0);
  const since = useRef<number | null>(null);
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const secondsNow = useCallback(() => Math.min(limitSeconds, Math.floor((accumulated.current + (since.current === null ? 0 : Math.max(0, Date.now() - since.current))) / 1000)), [limitSeconds]);
  const reset = useCallback(() => { accumulated.current = 0; since.current = null; setRunning(false); setSeconds(0); }, []);
  const toggle = useCallback(() => {
    if (since.current === null) { since.current = Date.now(); setRunning(true); }
    else { accumulated.current += Math.max(0, Date.now() - since.current); since.current = null; setRunning(false); }
    setSeconds(secondsNow());
  }, [secondsNow]);
  useEffect(() => {
    if (!running) return;
    const sync = () => {
      const elapsed = secondsNow(); setSeconds(elapsed);
      if (elapsed >= limitSeconds) { accumulated.current = limitSeconds * 1000; since.current = null; setRunning(false); }
    };
    const timer = window.setInterval(sync, 250);
    document.addEventListener('visibilitychange', sync);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', sync); };
  }, [running, secondsNow, limitSeconds]);
  return { running, seconds, secondsNow, toggle, reset };
}
