'use client';
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, ChevronDown, Flame, RotateCcw, Shuffle } from 'lucide-react';
import { plans, weeklyExercises, warmupsFor, type Draft } from '@/lib/training';
import { alternativesFor } from '@/lib/workout-selection';
import { ExercisePhotos } from './workout-session';

export default function WorkoutSelection({ name, ready, draft, onDayChange, onProceed, onResume }: {
  name: string; ready: boolean; draft: Draft | null; onDayChange: (name: string) => void;
  onProceed: (exercises: string[]) => void; onResume: () => void;
}) {
  const [exercises, setExercises] = useState(() => weeklyExercises(name));
  const [expanded, setExpanded] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  useEffect(() => { setExercises(weeklyExercises(name)); setConfirmReplace(false); }, [name]);
  const warmups = warmupsFor(name, exercises[0]);
  const defaults = weeklyExercises(name);
  const changed = exercises.some((e, i) => e !== defaults[i]);
  function swap(index: number, value: string) { setExercises(current => current.map((e, i) => i === index ? value : e)); setConfirmReplace(false); }
  return <section id="workout-selection" className="today-plan panel workout-picker" aria-labelledby="workout-picker-title" tabIndex={-1}>
    <div className="section-heading"><div><div className="eyebrow">TODAY’S TRAINING · YOUR CHOICE</div><h3 id="workout-picker-title">{name === 'Legs' ? 'Leg day' : `${name} session`}</h3></div><span className="rotation-badge">{changed ? 'CUSTOM ROUTINE' : 'MAIN ROUTINE'}</span></div>
    <p className="plan-intro">{plans[name].focus}. Review your routine, make it yours, then get started.</p>
    <div className="plan-warmup"><Flame size={18} /><div><b>Warm up first</b><p>{warmups.map(w => w.name).join(' → ')}</p></div><span>3 STEPS</span></div>
    <div className="plan-exercise-grid">{exercises.map((exercise, index) => <div className="plan-exercise" key={`${index}-${exercise}`}><ExercisePhotos name={exercise} compact /><div><span>0{index + 1}</span><b>{exercise}</b><small>3 working sets</small></div></div>)}</div>
    <div className="picker-actions"><button className="secondary" aria-expanded={expanded} aria-controls="alternate-workouts" onClick={() => setExpanded(!expanded)}><Shuffle size={17} />View Alternate Workouts<ChevronDown size={16} /></button>{changed && <button className="text-button" onClick={() => { setExercises(defaults); setConfirmReplace(false); }}><RotateCcw size={14} />Reset exercises</button>}</div>
    {expanded && <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} id="alternate-workouts" className="alternate-workouts">
      <h4>Choose a different day</h4><p>Your weekly split stays the same. This changes the session you’re about to start.</p>
      <div className="split-choices" aria-label="Choose workout day">{Object.keys(plans).map(day => <button key={day} aria-pressed={name === day} onClick={() => { if (day !== name) onDayChange(day); }}>{day}{day === name && <Check size={14} />}</button>)}</div>
      <h4>Swap individual exercises</h4><p>Choose a variation for each slot. An exercise already selected elsewhere is excluded.</p>
      <div className="exercise-swaps">{exercises.map((exercise, index) => { const options = alternativesFor(exercise, exercises); return <label key={index}><span><small>0{index + 1}</small>{exercise}</span><select aria-label={`Swap exercise ${index + 1}`} value={exercise} disabled={options.length === 1} onChange={event => swap(index, event.target.value)}>{options.map(option => <option key={option} value={option}>{option}</option>)}</select>{options.length === 1 && <small className="swap-note">No alternative for this slot in the current library.</small>}</label>; })}</div>
    </motion.div>}
    <div className="picker-proceed"><div><b>{name} · {exercises.length} exercises</b><p>3 warm-ups · 15 working sets · saved when you start</p></div><button className="primary" disabled={!ready} onClick={() => draft ? setConfirmReplace(true) : onProceed(exercises)}>Start Workout<ArrowRight size={18} /></button></div>
    {draft && <div className="existing-session"><p>You have an unfinished <b>{draft.name}</b> session.</p><button className="text-button" disabled={!ready} onClick={onResume}>Resume saved workout <ArrowRight size={15} /></button></div>}
    {confirmReplace && <div className="replace-session" role="alert"><h4>Start this routine instead?</h4><p>Your unfinished {draft?.name} draft will be replaced. Completed workout history stays saved.</p><div><button className="secondary" onClick={() => setConfirmReplace(false)}>Keep draft</button><button className="primary" onClick={() => onProceed(exercises)}>Replace draft & start <ArrowRight size={16} /></button></div></div>}
  </section>;
}
