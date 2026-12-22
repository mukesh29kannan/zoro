'use client';
import { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, Dumbbell, Pencil, Search, Share2 } from 'lucide-react';
import { dateKey, volume, type Session } from '@/lib/training';
import { formatVolume, formatWeight, type WeightUnit } from '@/lib/units';
import { formatDuration, isTimedExercise, setSeconds } from '../../packages/form-core/exercise-metrics';

type Props = { sessions: Session[]; unit: WeightUnit; canEdit: boolean; full: boolean; today: string;
  onViewExercise: (name: string) => void; onEdit: (session: Session) => void; onShare: (session: Session) => void; onStart: () => void };
export default function SessionHistory({ sessions, unit, canEdit, full, today, onViewExercise, onEdit, onShare, onStart }: Props) {
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('all');
  const [shown, setShown] = useState(10);
  const filtered = useMemo(() => {
    const term = query.toLocaleLowerCase().trim();
    const cutoff = new Date(`${today}T12:00:00`);
    cutoff.setDate(cutoff.getDate() - (Number(period) || 0) + 1);
    return sessions.map((session, index) => ({ session, index })).filter(({ session }) =>
      (!full || period === 'all' || (session.date >= dateKey(cutoff) && session.date <= today)) &&
      (!full || !term || [session.name, session.date, session.note ?? '', ...session.exercises.flatMap(e => [e.name, e.note ?? ''])].join(' ').toLocaleLowerCase().includes(term))
    ).sort((a, b) => b.session.date.localeCompare(a.session.date) || b.index - a.index).map(({ session }) => session);
  }, [sessions, query, period, full, today]);
  const total = filtered.reduce((sum, session) => sum + volume(session), 0);
  return <section className="panel recent" aria-label="Workout history"><div className="section-heading"><div><h3>{full ? 'Workout history' : 'Recent sessions'}</h3><p>{full ? 'Find any session by workout, exercise, date or note.' : 'Your effort, on the record.'}</p></div><Dumbbell size={19} /></div>
    {full && sessions.length > 0 && <><div className="history-controls"><label className="history-search"><Search size={17} /><input aria-label="Search workout history" placeholder="Search workouts or exercises" value={query} onChange={e => { setQuery(e.target.value); setShown(10); }} /></label><select aria-label="Filter workout history" value={period} onChange={e => { setPeriod(e.target.value); setShown(10); }}><option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></div><p className="history-count" role="status">{filtered.length} session{filtered.length === 1 ? '' : 's'} · {formatVolume(total, unit)} logged</p></>}
    {filtered.slice(0, full ? shown : 3).map(session => <details key={session.id} className="session"><summary><span className="session-icon"><Dumbbell size={18} /></span><span><b>{session.name}</b><small>{session.date} · {session.exercises.length} exercises{session.durationMinutes ? ` · ${session.durationMinutes}m` : ''}</small></span><span className="session-volume">{formatVolume(volume(session), unit)}</span></summary><div className="session-details">{session.note && <p className="session-note-quote">“{session.note}”</p>}{session.exercises.map(exercise => <p key={exercise.name}><button type="button" className="history-exercise" onClick={() => onViewExercise(exercise.name)}>{exercise.name}<ChevronRight size={13} /></button><br />{exercise.sets.filter(set => set.done).map(set => `${isTimedExercise(exercise) ? formatDuration(setSeconds(set)) : `${formatWeight(set.weight, unit)} × ${set.reps}`}${set.tag === 'drop' ? ' (D)' : set.tag === 'failure' ? ' (F)' : ''}`).join(' · ')}{exercise.note && <span className="session-ex-note"> · {exercise.note}</span>}</p>)}<div className="session-card-actions"><button type="button" className="rest-mini-btn" disabled={!canEdit} onClick={() => onEdit(session)}><Pencil size={13} />Edit / Delete</button><button type="button" className="rest-mini-btn lime" onClick={() => onShare(session)}><Share2 size={13} />Share 3D Card</button></div></div></details>)}
    {full && filtered.length > shown && <button type="button" className="secondary history-more" onClick={() => setShown(value => value + 10)}>Show more sessions · {shown} of {filtered.length}</button>}
    {sessions.length > 0 && !filtered.length && <div className="feature-empty"><Search /><h4>No matching sessions.</h4><p>Try another exercise, note or date range.</p><button type="button" className="text-button" onClick={() => { setQuery(''); setPeriod('all'); }}>Clear filters</button></div>}
    {!sessions.length && <div className="empty-history"><div><Dumbbell size={25} /></div><h4>A clean slate. A strong start.</h4><p>Your completed workouts will live here.<br />Let’s make the first one count.</p><button type="button" className="text-button" disabled={!canEdit} onClick={onStart}>Start your first workout <ArrowRight size={16} /></button></div>}
  </section>;
}
