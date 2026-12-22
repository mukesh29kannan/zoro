'use client';

import { useState } from 'react';
import { Bell, Check, Volume2 } from 'lucide-react';
import { playGymChime } from '@/lib/chime';
import type { AppSettings, WeightUnit } from '@/lib/units';
import Sheet from './sheet';

type Props = {
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
};

const restPresets = [45, 60, 90, 120, 180];
const stepPresets = [6000, 8000, 10000, 12000, 15000];

export default function SettingsModal({ settings, onSave, onClose }: Props) {
  const [unit, setUnit] = useState<WeightUnit>(settings.weightUnit);
  const [stepGoal, setStepGoal] = useState(String(settings.stepGoal));
  const [restSeconds, setRestSeconds] = useState(settings.defaultRestSeconds);
  const [autoStart, setAutoStart] = useState(settings.autoStartRestTimer);
  const [restSound, setRestSound] = useState(settings.restTimerSound !== false);
  const [skipWarmups, setSkipWarmups] = useState(Boolean(settings.skipWarmups));
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  async function requestBrowserNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
    } catch {
      setNotifStatus('denied');
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const parsedGoal = Math.max(1000, Math.min(100000, Math.round(Number(stepGoal) || 10000)));
    onSave({
      ...settings,
      weightUnit: unit,
      stepGoal: parsedGoal,
      defaultRestSeconds: restSeconds,
      autoStartRestTimer: autoStart,
      restTimerSound: restSound,
      skipWarmups,
    });
    onClose();
  }

  return (
    <Sheet title="Preferences & settings" onClose={onClose}>
      <form className="premium-stack" onSubmit={handleSave}>
        <div className="eyebrow">CUSTOMIZE YOUR SPACE</div>
        <h2 className="premium-h2">Preferences</h2>

        <div className="premium-field">
          <span>Weight unit</span>
          <div className="chip-row">
            {(['kg', 'lbs'] as const).map(u => (
              <button
                type="button"
                key={u}
                className={`chip-btn ${unit === u ? 'active' : ''}`}
                onClick={() => setUnit(u)}
              >
                {u === 'kg' ? 'Kilograms (kg)' : 'Pounds (lbs)'}
              </button>
            ))}
          </div>
        </div>

        <label className="premium-field">
          <span>Daily step goal</span>
          <input
            type="number"
            inputMode="numeric"
            min={1000}
            max={100000}
            step={500}
            value={stepGoal}
            onChange={e => setStepGoal(e.target.value)}
          />
          <div className="chip-row">
            {stepPresets.map(g => (
              <button
                type="button"
                key={g}
                className={`chip-btn small ${Number(stepGoal) === g ? 'active' : ''}`}
                onClick={() => setStepGoal(String(g))}
              >
                {(g / 1000).toFixed(0)}k
              </button>
            ))}
          </div>
        </label>

        <div className="premium-field">
          <span>Default rest timer</span>
          <div className="chip-row">
            {restPresets.map(sec => (
              <button
                type="button"
                key={sec}
                className={`chip-btn small ${restSeconds === sec ? 'active' : ''}`}
                onClick={() => setRestSeconds(sec)}
              >
                {sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec}s`}
              </button>
            ))}
          </div>
        </div>

        <label className="toggle-row">
          <div>
            <b>Auto-start rest timer</b>
            <small>Begins counting automatically when you check off a working set.</small>
          </div>
          <input
            type="checkbox"
            checked={autoStart}
            onChange={e => setAutoStart(e.target.checked)}
          />
        </label>

        <label className="toggle-row">
          <div>
            <b>
              <Volume2 size={14} /> Rest timer gym chime
            </b>
            <small>Plays a subtle two-tone bell when your rest ends.</small>
          </div>
          <input
            type="checkbox"
            checked={restSound}
            onChange={e => {
              const checked = e.target.checked;
              setRestSound(checked);
              if (checked) playGymChime();
            }}
          />
        </label>

        <label className="toggle-row">
          <div>
            <b>Skip warm-up steps by default</b>
            <small>Start sessions directly at Exercise 1 (you can still access warm-ups in All exercises).</small>
          </div>
          <input
            type="checkbox"
            checked={skipWarmups}
            onChange={e => setSkipWarmups(e.target.checked)}
          />
        </label>

        {notifStatus !== 'unsupported' && (
          <div className="toggle-row">
            <div>
              <b>
                <Bell size={14} /> Background rest alerts
              </b>
              <small>
                {notifStatus === 'granted'
                  ? 'Browser notifications enabled when this tab is in the background.'
                  : notifStatus === 'denied'
                    ? 'Notifications are blocked in your browser settings.'
                    : 'Notify you when a rest timer ends while in another tab.'}
              </small>
            </div>
            {notifStatus === 'default' && (
              <button type="button" className="secondary" onClick={requestBrowserNotifications}>
                Enable
              </button>
            )}
          </div>
        )}

        <button type="submit" className="primary full-width">
          Save preferences <Check size={17} />
        </button>

        <p className="creator-note">Created by Mukesh Kannan for free</p>
      </form>
    </Sheet>
  );
}
