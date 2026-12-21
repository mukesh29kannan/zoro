'use client';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) sharedCtx = new Ctor();
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Plays a crisp, pleasant two-tone gym timer chime using Web Audio API (no external asset needed).
 */
export function playGymChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [
      { freq: 880, start: 0, duration: 0.42, gain: 0.22 },
      { freq: 1318.5, start: 0.14, duration: 0.56, gain: 0.26 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const amp = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);
      harmonic.type = 'triangle';
      harmonic.frequency.setValueAtTime(note.freq * 2, now + note.start);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.18, now + note.start);

      amp.gain.setValueAtTime(0.0001, now + note.start);
      amp.gain.exponentialRampToValueAtTime(note.gain, now + note.start + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(amp);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(amp);
      amp.connect(ctx.destination);

      osc.start(now + note.start);
      harmonic.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
      harmonic.stop(now + note.start + note.duration + 0.02);
    }
  } catch {
    // Ignore autoplay or unavailable AudioContext errors.
  }
}

/**
 * Best-effort browser notification when a rest timer completes while the tab is hidden.
 */
export function notifyRestComplete(exerciseName?: string): void {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (document.visibilityState === 'visible') return;
    if (Notification.permission === 'granted') {
      new Notification('Rest complete — next set!', {
        body: exerciseName ? `Time for your next set of ${exerciseName}.` : 'Your rest timer is done.',
      });
    }
  } catch {
    // Notifications are optional on web.
  }
}
