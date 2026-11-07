'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play, Sparkles } from 'lucide-react';

const quotes = [
  'One set at a time{name}.',
  'Your pace. Your progress.',
  'Showing up is a strong start{name}.',
  'Breathe. Reset. Find your rhythm.',
  'Small efforts build a lasting habit.',
  'Make this rep a controlled one{name}.',
  'Consistency grows one session at a time.',
  'Take the rest you need. Then begin again.',
  'Keep building your own story{name}.',
  'A little more practice. A little more progress.',
];
const motionQuery = '(prefers-reduced-motion: reduce)';
function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}
function reducedMotionSnapshot() { return window.matchMedia(motionQuery).matches; }
function serverMotionSnapshot() { return true; }
export default function WorkoutEncouragement({ name, completedSets, activeIndex }: { name?: string; completedSets: number; activeIndex: number }) {
  const [offset, setOffset] = useState(0);
  const [frozenIndex, setFrozenIndex] = useState<number | null>(null);
  const paused = frozenIndex !== null;
  // This Motion version snapshots its hook value; subscribe so OS changes stop rotation immediately.
  const reduced = useSyncExternalStore(subscribeToMotionPreference, reducedMotionSnapshot, serverMotionSnapshot);
  useEffect(() => {
    if (paused || reduced) return;
    const interval = setInterval(() => { if (document.visibilityState === 'visible') setOffset(n => n + 1); }, 16000);
    return () => clearInterval(interval);
  }, [paused, reduced]);
  const index = frozenIndex ?? (offset + completedSets + activeIndex) % quotes.length;
  const text = quotes[index].replace('{name}', name ? `, ${name}` : '');
  return <aside className="workout-encouragement" aria-label="Workout encouragement"><Sparkles size={15} aria-hidden="true" /><div className="encouragement-text" aria-live="off"><AnimatePresence mode="wait" initial={false}><motion.p key={text} initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : -4 }} transition={{ duration: reduced ? 0 : 0.18 }}>{text}</motion.p></AnimatePresence></div><button type="button" className="quote-toggle" aria-label={paused ? 'Resume motivational quotes' : 'Pause motivational quotes'} aria-pressed={paused} onClick={() => setFrozenIndex(paused ? null : index)}>{paused ? <Play size={13} /> : <Pause size={13} />}</button></aside>;
}
