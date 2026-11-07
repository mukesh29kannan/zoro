'use client';
import { useMemo, useState } from 'react';
import { Check, ChevronRight, Search, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { ExercisePhotos, exerciseCatalog } from './workout-session';
import { exerciseInsights } from '@/lib/programs';
import type { Session } from '@/lib/training';
import Sheet from './sheet';

export function ExerciseDetails({ name, sessions, onClose }: { name: string; sessions: Session[]; onClose: () => void }) {
  const guide = exerciseCatalog[name];
  const insights = useMemo(() => exerciseInsights(name, sessions), [name, sessions]);
  const reduceMotion = useReducedMotion();
  return <Sheet title={name} onClose={onClose} wide><div className="exercise-detail">
    <div className="eyebrow">KNOW YOUR MOVEMENT</div><h2>{name}</h2>
    <div className="exercise-tags"><span>{guide?.equipment ?? 'Saved exercise'}</span>{guide?.muscles.map(m => <span key={m}>{m}</span>)}{guide?.environments?.includes('home') && <span>Home-friendly · check equipment</span>}</div>
    <ExercisePhotos name={name} />
    <section className="detail-section"><h3>How to do it</h3><ol className="instruction-list">{guide?.instructions.map((text, i) => <li key={i}>{text}</li>) ?? <li>A technique guide is not available for this saved exercise.</li>}</ol>
    {guide && <a className="source-link" href={`https://github.com/yuhonas/free-exercise-db/blob/main/exercises/${guide.id}.json`} target="_blank" rel="noreferrer">Photo & technique source · Free Exercise DB ↗</a>}</section>
    <section className="detail-section"><div className="section-heading"><div><h3>Your progress</h3><p>Completed working sets only. Warm-ups are excluded.</p></div><TrendingUp size={20} /></div>
    <div className="insight-grid"><div><span>WORKOUTS</span><strong>{insights.sessions}</strong></div><div><span>TOTAL VOLUME</span><strong>{insights.volume.toLocaleString()}<small> kg</small></strong></div><div><span>HEAVIEST SET</span><strong>{insights.best}<small> kg</small></strong></div><div><span>FIRST → LATEST LOAD</span><strong>{insights.change === null ? '—' : `${insights.change > 0 ? '+' : ''}${insights.change}`}<small>{insights.change === null ? '' : ' kg'}</small></strong></div></div>
    <p className="feature-muted">Volume = external weight × reps. A 0 kg bodyweight set counts toward workouts and reps, with no estimated bodyweight volume. Load changes do not account for differences in reps.</p>
    {insights.history.length ? <><div className="progress-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={insights.history} margin={{ top: 12, right: 18, left: -14, bottom: 0 }}><CartesianGrid stroke="#38383a" vertical={false} strokeDasharray="3 5" /><XAxis dataKey="date" tick={{ fill: '#98989f', fontSize: 10 }} tickFormatter={d => d.slice(5)} /><YAxis tick={{ fill: '#98989f', fontSize: 10 }} /><Tooltip contentStyle={{ background: '#242426', border: '1px solid #454545', borderRadius: 12 }} /><Line name="Heaviest set (kg)" type="linear" dataKey="best" stroke="#c7fa65" strokeWidth={2} dot={{ r: 4 }} isAnimationActive={!reduceMotion} /></LineChart></ResponsiveContainer></div>
    <div className="history-table"><table><caption>Exercise history</caption><thead><tr><th>Date</th><th>Sets / reps</th><th>Best load</th><th>Volume</th></tr></thead><tbody>{[...insights.history].reverse().map(h => <tr key={h.id}><td>{h.date}</td><td>{h.sets} / {h.reps}</td><td>{h.best} kg</td><td>{h.volume.toLocaleString()} kg</td></tr>)}</tbody></table></div></> : <div className="feature-empty"><TrendingUp /><h4>Your first session starts the story.</h4><p>Complete a set of this exercise to see your history and progress here.</p></div>}
    </section></div></Sheet>;
}

export function ExerciseGallery({ onView, selected, onToggle }: { onView: (name: string) => void; selected?: string[]; onToggle?: (name: string) => void }) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [equipment, setEquipment] = useState('all');
  const [environment, setEnvironment] = useState('all');
  const [visibleCount, setVisibleCount] = useState(24);
  const entries = Object.entries(exerciseCatalog);
  const muscles = [...new Set(entries.flatMap(([, g]) => g.muscles))].sort();
  const equipmentOptions = [...new Set(entries.map(([, g]) => g.equipment))].sort();
  const filtered = entries.filter(([name, g]) => `${name} ${g.muscles.join(' ')} ${g.equipment}`.toLowerCase().includes(query.toLowerCase()) && (muscle === 'all' || g.muscles.includes(muscle)) && (equipment === 'all' || g.equipment === equipment) && (environment === 'all' || g.environments?.includes(environment)));
  return <div className="exercise-gallery"><div className="gallery-location" aria-label="Exercise location">{[['all', 'All exercises'], ['home', 'Home-friendly'], ['gym', 'Gym']].map(([value, label]) => <button type="button" key={value} aria-pressed={environment === value} onClick={() => { setEnvironment(value); setVisibleCount(24); }}>{label}</button>)}</div><div className="gallery-controls"><label className="gallery-search"><Search size={18} /><input aria-label="Search exercises" placeholder="Search exercises or muscles" value={query} onChange={e => { setQuery(e.target.value); setVisibleCount(24); }} /></label><label><span className="sr-only">Filter by muscle</span><select aria-label="Filter by muscle" value={muscle} onChange={e => { setMuscle(e.target.value); setVisibleCount(24); }}><option value="all">All muscles</option>{muscles.map(m => <option key={m}>{m}</option>)}</select></label><label><span className="sr-only">Filter by equipment</span><select aria-label="Filter by equipment" value={equipment} onChange={e => { setEquipment(e.target.value); setVisibleCount(24); }}><option value="all">All equipment</option>{equipmentOptions.map(m => <option key={m}>{m}</option>)}</select></label></div>
    <p className="feature-muted">{filtered.length} exercises · Tap a movement for photos, technique and your progress.</p>
    <div className="gallery-grid">{filtered.slice(0, visibleCount).map(([name, g]) => <article className="gallery-card" key={name}><button className="gallery-preview" onClick={() => onView(name)} aria-label={`View ${name}`}><ExercisePhotos name={name} compact /><span><b>{name}</b><small>{g.muscles.join(' · ')} · {g.equipment}</small></span><ChevronRight size={18} /></button>{onToggle && <button className={`gallery-add ${selected?.includes(name) ? 'added' : ''}`} aria-pressed={selected?.includes(name)} onClick={() => onToggle(name)}>{selected?.includes(name) ? <><Check size={15} />Selected</> : 'Add to day'}</button>}</article>)}</div>
    {filtered.length > visibleCount && <button type="button" className="secondary gallery-more" onClick={() => setVisibleCount(n => n + 24)}>Show more exercises · {Math.min(visibleCount, filtered.length)} of {filtered.length}</button>}
    {!filtered.length && <p className="feature-empty">No exercises match. Try another search or filter.</p>}
  </div>;
}
