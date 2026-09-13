'use client';
import { useState } from 'react';
import { ArrowRight, CalendarDays, ChevronDown, Flame, List } from 'lucide-react';
import { rotationForDate, weeklyExercises, warmupsFor } from '@/lib/training';
import { ExercisePhotos } from './workout-session';

export default function TodaysPlan({ name, ready, onOpen }: { name: string; ready: boolean; onOpen: (view: 'single' | 'all') => void }) {
  const [showNext, setShowNext] = useState(false);
  const now = new Date();
  const nextWeek = new Date(now); nextWeek.setDate(nextWeek.getDate() + 7);
  const date = showNext ? nextWeek : now;
  const exercises = weeklyExercises(name, date);
  const warmups = warmupsFor(name, exercises[0]);
  return <section className="today-plan panel">
    <div className="section-heading"><div><div className="eyebrow">YOUR SESSION, STEP BY STEP</div><h3>{name} · the game plan</h3></div><span className="rotation-badge"><CalendarDays size={14} />Week {rotationForDate(date)}</span></div>
    <p className="plan-intro">Warm up. Find your rhythm. Take it one exercise at a time.</p>
    <div className="plan-week-switch"><button aria-pressed={!showNext} onClick={() => setShowNext(false)}>This week</button><button aria-pressed={showNext} onClick={() => setShowNext(true)}>Next week <ArrowRight size={13} /></button></div>
    <div className="plan-warmup"><Flame size={18} /><div><b>First, prepare your body</b><p>{warmups.map(w => w.name.replace(' · warm-up', ' warm-up')).join(' → ')}</p></div><span>3 STEPS</span></div>
    <div className="plan-exercise-grid">{exercises.map((name, i) => <div className="plan-exercise" key={name}><ExercisePhotos name={name} compact /><div><span>0{i + 1}</span><b>{name}</b><small>3 working sets</small></div></div>)}</div>
    <div className="plan-bottom"><p><span className="live-dot" />Same split. Alternating accessories. Main lifts stay consistent.</p>{!showNext ? <button className="secondary" disabled={!ready} onClick={() => onOpen('all')}><List size={16} />View full session <ArrowRight size={16} /></button> : <span className="next-week-note">Preview only · switches automatically on Monday</span>}</div>
    <details className="rotation-explainer"><summary>How the weekly rotation works <ChevronDown size={14} /></summary><p>Weeks A and B alternate every Monday. The Upper / Lower / Push / Pull / Legs split stays the same. Main lifts repeat so you can track progress; selected accessory movements change. When an exercise returns, your last weights and reps are restored. A workout you already started keeps its original exercise list, even when the week changes.</p></details>
  </section>;
}
