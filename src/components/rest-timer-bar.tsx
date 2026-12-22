'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Minus, Plus, RotateCcw, Timer, X } from 'lucide-react';
import { notifyRestComplete, playGymChime } from '@/lib/chime';

type Props = {
  defaultSeconds: number;
  triggerKey: number;
  autoStart: boolean;
  soundEnabled?: boolean;
  exerciseName?: string;
};

const presets = [60, 90, 120, 180];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export default function RestTimerBar({
  defaultSeconds,
  triggerKey,
  autoStart,
  soundEnabled = true,
  exerciseName,
}: Props) {
  const [duration, setDuration] = useState(defaultSeconds);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [finishedFlash, setFinishedFlash] = useState(false);
  const [muted, setMuted] = useState(!soundEnabled);
  const endAtRef = useRef<number | null>(null);
  const lastTriggerRef = useRef(triggerKey);

  useEffect(() => {
    setDuration(defaultSeconds);
  }, [defaultSeconds]);

  useEffect(() => {
    setMuted(!soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (triggerKey !== lastTriggerRef.current) {
      lastTriggerRef.current = triggerKey;
      if (autoStart) {
        startTimer(duration);
      }
    }
  }, [triggerKey, autoStart, duration]);

  useEffect(() => {
    if (!running || endAtRef.current === null) return;
    const sync = () => {
      if (endAtRef.current === null) return;
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        endAtRef.current = null;
        setRunning(false);
        setFinishedFlash(true);
        if (!muted) playGymChime();
        notifyRestComplete(exerciseName);
      }
    };
    sync();
    const id = window.setInterval(sync, 250);
    document.addEventListener('visibilitychange', sync);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', sync); };
  }, [running, muted, exerciseName]);

  useEffect(() => {
    if (!finishedFlash) return;
    const t = window.setTimeout(() => setFinishedFlash(false), 3200);
    return () => window.clearTimeout(t);
  }, [finishedFlash]);

  function startTimer(sec: number) {
    const safe = Math.max(10, Math.min(600, Math.round(sec)));
    setDuration(safe);
    setRemaining(safe);
    endAtRef.current = Date.now() + safe * 1000;
    setRunning(true);
    setFinishedFlash(false);
  }

  function adjust(delta: number) {
    if (!running || endAtRef.current === null) {
      startTimer(Math.max(15, (remaining || duration) + delta));
      return;
    }
    const nextEnd = Math.max(Date.now() + 5000, endAtRef.current + delta * 1000);
    endAtRef.current = nextEnd;
    const left = Math.ceil((nextEnd - Date.now()) / 1000);
    setRemaining(left);
    setDuration(d => Math.max(d, left));
  }

  function stopTimer() {
    endAtRef.current = null;
    setRunning(false);
    setRemaining(0);
    setFinishedFlash(false);
  }

  const pct = duration > 0 ? Math.max(0, Math.min(100, (remaining / duration) * 100)) : 0;

  return (
    <div className={`rest-timer-bar ${running ? 'running' : ''} ${finishedFlash ? 'finished' : ''}`}>
      <div className="rest-timer-row">
        <button
          type="button"
          className="rest-timer-main"
          onClick={() => (running ? setExpanded(e => !e) : startTimer(duration))}
        >
          <Timer size={16} />
          {running ? (
            <span className="rest-timer-text">
              Rest · <strong>{formatClock(remaining)}</strong>
            </span>
          ) : finishedFlash ? (
            <span className="rest-timer-text rest-done">Rest complete — ready for next set!</span>
          ) : (
            <span className="rest-timer-text">Start rest timer ({formatClock(duration)})</span>
          )}
        </button>

        <div className="rest-timer-actions">
          <button
            type="button"
            className="rest-mini-btn"
            aria-label={muted ? 'Unmute gym chime' : 'Mute gym chime'}
            title={muted ? 'Unmute gym chime' : 'Mute gym chime'}
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              if (!nextMuted) playGymChime();
            }}
          >
            {muted ? <BellOff size={14} /> : <Bell size={14} />}
          </button>
          {running ? (
            <>
              <button type="button" className="rest-mini-btn" onClick={() => adjust(-15)}>
                <Minus size={12} />15s
              </button>
              <button type="button" className="rest-mini-btn" onClick={() => adjust(15)}>
                <Plus size={12} />15s
              </button>
              <button
                type="button"
                className="rest-mini-btn"
                aria-label="Stop rest timer"
                onClick={stopTimer}
              >
                <X size={14} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="rest-mini-btn"
              onClick={() => setExpanded(e => !e)}
            >
              {expanded ? 'Hide' : 'Presets'}
            </button>
          )}
        </div>
      </div>

      {running && (
        <div className="rest-progress-track">
          <div className="rest-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      )}

      {expanded && (
        <div className="rest-presets">
          {presets.map(p => (
            <button
              type="button"
              key={p}
              className={`rest-preset-chip ${duration === p ? 'active' : ''}`}
              onClick={() => startTimer(p)}
            >
              {formatClock(p)}
            </button>
          ))}
          {running && (
            <button
              type="button"
              className="rest-preset-chip"
              onClick={() => startTimer(duration)}
            >
              <RotateCcw size={12} /> Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
