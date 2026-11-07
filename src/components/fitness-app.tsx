'use client';
import { useEffect, useState } from 'react';
import { Activity, ArrowDownToLine, ArrowRight, Check, ChevronRight, Dumbbell, Flame, Footprints, LayoutDashboard, Plus, Target, Trophy, TrendingUp, X, Zap, BookOpen, SlidersHorizontal, UserRound } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dateKey, plans, weeklyExercises, volume } from '@/lib/training';
import { useLocalStore } from './use-local-store';
import WorkoutSession from './workout-session';
import WorkoutSelection from './workout-selection';
import { createSelectedDraft } from '@/lib/workout-selection';
import AppleHealth from './apple-health';
import { mergeHealth, validDay, type HealthSnapshot } from '@/lib/health-import';

import { activeProgram, type Preferences } from '@/lib/programs';
import { downloadText, serializeBackup } from '@/lib/backup';
import ProgramSetup from './program-setup';
import { ExerciseDetails, ExerciseGallery } from './exercise-library';
import DataTransfer from './data-transfer';
import Sheet from './sheet';
import ProfileEditor from './profile-editor';
import { profileInitials, type Profile } from '@/lib/profile';

const tabs = [{ name: 'Overview', icon: LayoutDashboard }, { name: 'Training', icon: Dumbbell }, { name: 'Activity', icon: Footprints }, { name: 'Achievements', icon: Trophy }, { name: 'Library', icon: BookOpen }];
export default function FitnessApp() {
  const { data, update, restore, ready, error, saving, blocked, protectedRaw } = useLocalStore();
  const [profileOpen, setProfileOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [viewExercise, setViewExercise] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const refresh = () => setNow(new Date()); refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const [tab, setTab] = useState('Overview');
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [tab, data.preferences?.programId]);
  const [selected, setSelected] = useState<number | null>(null);
  const [logging, setLogging] = useState(false);
  const [sessionView, setSessionView] = useState<'single' | 'all'>('single');
  const [stepsOpen, setStepsOpen] = useState(false);
  const [stepInput, setStepInput] = useState('');
  const [stepDate, setStepDate] = useState(dateKey());
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => { if (blocked) { setLogging(false); setStepsOpen(false); setCelebrate(false); } }, [blocked]);
  const modalOpen = logging || stepsOpen || celebrate;
  useEffect(() => {
    if (!modalOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
    const dialog = dialogs[dialogs.length - 1];
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') ?? []).filter(el => el.getClientRects().length > 0);
    const backgrounds = Array.from(document.querySelectorAll<HTMLElement>('.sidebar, main, .mobile-nav')); backgrounds.forEach(el => { el.inert = true; });
    focusable()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setLogging(false); setStepsOpen(false); setCelebrate(false); }
      if (event.key === 'Tab') { const elements = focusable(); const first = elements[0]; const last = elements[elements.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } }
    }
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', onKey); backgrounds.forEach(el => { el.inert = false; }); previous?.focus(); };
  }, [modalOpen, logging, stepsOpen, celebrate]);
  const reduceMotion = useReducedMotion();
  const clock = now ?? new Date(2026, 0, 1);
  const today = dateKey(clock); const dayIndex = (clock.getDay() + 6) % 7;
  const program = activeProgram(data.preferences);
  const schedule = program.days.map(d => d?.name ?? 'Rest');
  const scheduled = schedule[dayIndex];
  const workoutIndex = selected !== null && program.days[selected] ? selected : program.days[dayIndex] ? dayIndex : program.days.findIndex(Boolean);
  const workoutDay = program.days[workoutIndex]!;
  const workout = workoutDay.name;
  const workoutExercises = program.id === 'hybrid' && Object.hasOwn(plans, workout) ? weeklyExercises(workout, clock) : workoutDay.exercises;
  const canEdit = ready && !blocked;
  const steps = data.steps[today] ?? 0;
  const weekStart = new Date(clock); weekStart.setDate(clock.getDate() - dayIndex); weekStart.setHours(0, 0, 0, 0);
  const weekSessions = data.sessions.filter(s => s.date >= dateKey(weekStart) && s.date <= today).length;
  const totalVolume = data.sessions.reduce((n, s) => n + volume(s), 0);
  const last = [...data.sessions].reverse().find(s => s.name === workout);
  const chart = Array.from({ length: 7 }, (_, i) => { const d = new Date(clock); d.setDate(d.getDate() - 6 + i); const key = dateKey(d); return { day: d.toLocaleDateString('en', { weekday: 'short' }), volume: data.sessions.filter(s => s.date === key).reduce((n, s) => n + volume(s), 0), steps: data.steps[key] ?? 0 }; });
  const badges = [{ name: 'First rep', detail: 'Complete your first workout', icon: Zap, earned: data.sessions.length >= 1 }, { name: 'In your stride', detail: 'Reach 10,000 steps in a day', icon: Footprints, earned: Object.values(data.steps).some(s => s >= 10000) }, { name: 'Consistency club', detail: 'Complete 5 workouts', icon: Flame, earned: data.sessions.length >= 5 }, { name: 'Heavy hitter', detail: 'Lift 10,000 kg total volume', icon: Trophy, earned: totalVolume >= 10000 }];
  function startWorkout(view: 'single' | 'all' = 'single') { setSessionView(view); const picker = document.getElementById('workout-selection'); picker?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' }); picker?.focus({ preventScroll: true }); }
  function proceedWorkout(exercises: string[]) { if (blocked) return; update({ ...data, draft: createSelectedDraft(workout, exercises, data.sessions, new Date(), program.id !== 'hybrid') }); setLogging(true); }
  function resumeWorkout() { if (!blocked) setLogging(true); }
  function saveProfile(profile: Profile) { if (blocked) return; update({ ...data, profile }); setProfileOpen(false); window.scrollTo({ top: 0, behavior: 'instant' }); }
  function savePreferences(preferences: Preferences) { if (blocked) return; update({ ...data, preferences }); setSelected(null); setPlanOpen(false); }
  function restoreBackup(next: typeof data) { if (!restore(next)) return false; setSelected(null); setLogging(false); setStepsOpen(false); setCelebrate(false); setViewExercise(null); setPlanOpen(false); setProfileOpen(false); setTab('Overview'); window.scrollTo({ top: 0, behavior: 'instant' }); return true; }
  function importHealth(incoming: HealthSnapshot, importSteps: boolean) {
    const steps = { ...data.steps };
    if (importSteps) for (const [date, day] of Object.entries(incoming.days)) if (day.steps !== undefined) steps[date] = day.steps;
    return update({ ...data, steps, health: mergeHealth(data.health, incoming) });
  }
  function exportData() { downloadText(serializeBackup(data), `form-backup-${dateKey()}.json`); }
  function finish() { if (!data.draft || blocked) return; const exercises = data.draft.exercises.map(e => ({ ...e, sets: e.sets.filter(s => s.done) })).filter(e => e.sets.length); if (!exercises.length) return; const persisted = update({ ...data, sessions: [...data.sessions, { id: crypto.randomUUID(), date: dateKey(), name: data.draft.name, exercises, warmups: data.draft.warmups, rotation: data.draft.rotation }], draft: null }); setLogging(false); setCelebrate(persisted); }
  if (!ready || !now) return <div className="app-loading" role="status"><span className="brand">form®</span><p>Loading your training space…</p></div>;
  if (!data.preferences && !blocked) return <MotionConfig reducedMotion="user">{data.profile ? <ProgramSetup firstTime data={data} onSave={savePreferences} onRestore={restoreBackup} onEditProfile={() => setProfileOpen(true)} /> : <ProfileEditor firstTime data={data} onRestore={restoreBackup} onSave={saveProfile} />}{profileOpen && <Sheet title="Your profile" onClose={() => setProfileOpen(false)}><ProfileEditor profile={data.profile} onSave={saveProfile} /></Sheet>}{error && <p className="error" role="alert">{error}</p>}</MotionConfig>;
  return <MotionConfig reducedMotion="user"><div className="app-shell">
    <aside className="sidebar"><a className="brand" href="/">f<span>o</span>rm<span className="brand-dot">®</span></a><div className="workspace-label">YOUR PERSONAL TRAINING SPACE</div><nav>{tabs.map(t => <button key={t.name} className={tab === t.name ? 'nav-item active' : 'nav-item'} onClick={() => setTab(t.name)}><t.icon size={19} />{t.name}{tab === t.name && <span className="nav-dot" />}</button>)}</nav><div className="sidebar-bottom"><div className="small-orbit"><Activity /></div><h3>Show up for yourself.</h3><p>Small steps. Stronger every day.</p><div className="local-status"><span /> LOCAL STORAGE · PRIVATE</div></div><button className="profile profile-button" disabled={!canEdit} onClick={() => setProfileOpen(true)} aria-label="Edit your profile"><div className="avatar">{data.profile ? profileInitials(data.profile.name) : 'Y'}</div><div><b>{data.profile?.name ?? 'Your training space'}</b><small>Edit your profile</small></div><span className="profile-dot" /></button></aside>
    <main><header className="topbar"><span className="breadcrumb">My space <ChevronRight size={14} /><b>{tab}</b></span><span className="top-date">{clock.toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}</span><button className="icon-button" onClick={() => setBackupOpen(true)} aria-label="Backup and transfer data"><ArrowDownToLine size={18} /></button><button className="icon-button" disabled={blocked} aria-label="Change training split" onClick={() => setPlanOpen(true)}><SlidersHorizontal size={18} /></button><button className="icon-button" disabled={!canEdit} aria-label="Your profile" onClick={() => setProfileOpen(true)}><UserRound size={18} /></button></header>
    <motion.div key={tab} className="main-content" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}><div className="page-heading"><div><div className="eyebrow"><span /> {data.profile ? `GOOD TO SEE YOU, ${data.profile.name}` : 'THE ONLY WAY IS FORWARD'}</div><h1>{tab === 'Overview' ? 'Build your better.' : tab === 'Training' ? 'Make every rep count.' : tab === 'Activity' ? 'Find your stride.' : tab === 'Library' ? 'Know your movement.' : 'Earned. Never given.'}</h1><p>{tab === 'Overview' ? `${data.profile ? `${data.profile.name}, your` : 'Your'} pace. Your progress. A little stronger every day.` : tab === 'Training' ? 'A simple plan. A consistent practice. Your next chapter.' : tab === 'Activity' ? 'Every step is a step in the right direction.' : tab === 'Library' ? 'Explore the gallery. Learn the technique. Follow your progress.' : 'Celebrate the small wins that build something bigger.'}</p></div><div className="week-label"><span className="live-dot" /> WEEK IN PROGRESS</div></div>
    {!ready && <p role="status">Loading your training space…</p>}{error && <p className="error" role="alert">{error}</p>}
    {blocked && <section className="panel recovery-panel"><h3>Your records are protected.</h3><p className="feature-muted">{error} Export your current work before reloading saved data.</p><DataTransfer data={data} onRestore={restoreBackup} protectedRaw={protectedRaw} /><button className="secondary" onClick={() => window.location.reload()}>Reload saved data</button></section>}
    {saving && <p className="save-status" role="status">Saving changes…</p>}
    {!data.profile && !blocked && tab === 'Overview' && <section className="panel profile-invitation"><div><h3>Make this space yours.</h3><p className="feature-muted">Add your name and any optional profile details. Your existing progress stays right here.</p></div><button className="secondary" onClick={() => setProfileOpen(true)}>Add your profile <UserRound size={17} /></button></section>}
    {tab === 'Library' && <ExerciseGallery onView={setViewExercise} />}
    {(tab === 'Overview' || tab === 'Training') && <>
    <section className="active-program panel"><div><span className="eyebrow">YOUR TRAINING PLAN</span><h3>{program.name}</h3><p>{program.days.filter(Boolean).length} training days · {7 - program.days.filter(Boolean).length} recovery days</p></div><button className="secondary" disabled={!canEdit} onClick={() => setPlanOpen(true)}>Change split <SlidersHorizontal size={17} /></button></section>
    <section className="week-strip" aria-label="Weekly workout plan">{schedule.map((name, i) => { const date = new Date(weekStart); date.setDate(date.getDate() + i); const completed = data.sessions.some(s => s.date === dateKey(date)); return <button key={i} className={`day ${i === dayIndex ? 'today' : ''} ${workoutIndex === i && name !== 'Rest' ? 'chosen' : ''}`} onClick={() => { if (name !== 'Rest') setSelected(i); }} disabled={name === 'Rest'}><span className="day-top">{['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'][i]}{i === dayIndex && <span className="today-label">TODAY</span>}</span><div className="day-date">{date.getDate()}<span>{completed ? <Check size={17} /> : name === 'Rest' ? '—' : <Dumbbell size={17} />}</span></div><span className="day-name">{name === 'Rest' ? 'Recovery' : name}</span></button>; })}</section>
    <div className="dashboard-grid"><section className="workout-card"><div className="hero-orbits" aria-hidden="true"><div /><div /><div /><Dumbbell /></div><div className="hero-top"><span className="pill"><span /> {selected !== null ? 'SELECTED SESSION' : scheduled === 'Rest' ? 'RECOVERY DAY · OPTIONAL SESSION' : "TODAY’S WORKOUT"}</span><span className="session-number">{String(workoutIndex + 1).padStart(2, '0')} / 07</span></div><div className="hero-content"><div className="hero-kicker">{program.name}</div><h2>{workout}<br /><span>{workout === 'Upper' || workout === 'Lower' ? 'body.' : 'day.'}</span></h2><p>{program.description}</p><div className="hero-meta"><span><Dumbbell size={15} />{workoutExercises.length} exercises</span><span><Target size={15} />3 warm-ups + {workoutExercises.length * 3} sets</span></div><button className="primary" disabled={!canEdit} onClick={() => startWorkout('single')}>Review & start workout<ArrowRight size={19} /></button><button className="hero-all-exercises" disabled={!canEdit} onClick={() => startWorkout('all')}>View all exercises <ChevronRight size={15} /></button></div><div className="hero-footer"><span><span className="live-dot" />{last ? `Last session · ${last.date}` : 'Your next personal best starts here'}</span><span>LET’S GO ↗</span></div></section>
    <section className="steps-card"><div className="card-top"><span><Footprints size={18} />Daily movement</span><button className="icon-button" aria-label="Log steps" disabled={!canEdit} onClick={() => { setStepDate(today); setStepInput(String(steps)); setStepsOpen(true); }}><Plus size={20} /></button></div><div className="step-ring" style={{ '--progress': `${Math.min(steps / 10000, 1) * 360}deg` } as React.CSSProperties}><div><Footprints size={25} /><strong>{steps.toLocaleString()}</strong><span>of 10,000 steps</span></div></div><div className="steps-caption"><span className="live-dot" />{steps >= 10000 ? 'Daily goal. Done and dusted.' : 'A little movement goes a long way.'}</div><div className="mini-bars">{chart.map((d, i) => <div key={i}><span style={{ height: `${Math.max(4, Math.min(d.steps / 10000, 1) * 38)}px` }} /><small>{d.day.charAt(0)}</small></div>)}</div><p className="manual-note">Manual or imported · Tap + to update</p></section></div>
    <WorkoutSelection key={`${program.id}:${workoutIndex}:${today}`} name={workout} initialExercises={workoutExercises} days={program.days} activeDay={workoutIndex} ready={canEdit} draft={data.draft} onDayChange={setSelected} onProceed={proceedWorkout} onResume={resumeWorkout} onView={setViewExercise} /><section className="stats-row"><Stat icon={<Dumbbell />} label="WORKOUTS THIS WEEK" value={`${weekSessions}`} suffix={`/ ${program.days.filter(Boolean).length}`} note={weekSessions ? 'Keep the momentum going' : 'A fresh week of possibilities'} /><Stat icon={<TrendingUp />} label="TOTAL VOLUME" value={totalVolume.toLocaleString()} suffix="kg" note="Every logged rep adds up" /><Stat icon={<Trophy />} label="ACHIEVEMENTS" value={String(badges.filter(b => b.earned).length).padStart(2, '0')} suffix="/ 4" note="Make your effort a milestone" /></section></>}
    {(tab === 'Overview' || tab === 'Activity') && <AppleHealth health={data.health} ready={canEdit} onImport={importHealth} />}
    {(tab === 'Overview' || tab === 'Activity' || tab === 'Training') && <div className="bottom-grid"><section className="panel"><div className="section-heading"><div><h3>{tab === 'Activity' ? 'Steps over time' : 'The work adds up.'}</h3><p>{tab === 'Activity' ? 'Daily steps · manual entries & imports' : 'Training volume · last 7 days'}</p></div><span className="tag">THIS WEEK</span></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{ top: 12, right: 12, left: -22, bottom: 0 }}><defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c5f467" stopOpacity={0.3} /><stop offset="100%" stopColor="#c5f467" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#2a2d2a" vertical={false} strokeDasharray="3 5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#92958d', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#92958d', fontSize: 10 }} /><Tooltip contentStyle={{ background: '#242822', border: '1px solid #454d3e', borderRadius: 10 }} /><Area type="monotone" dataKey={tab === 'Activity' ? 'steps' : 'volume'} name={tab === 'Activity' ? 'Steps' : 'Volume (kg)'} stroke="#c5f467" fill="url(#chartFill)" strokeWidth={2} isAnimationActive={!reduceMotion} /></AreaChart></ResponsiveContainer></div>{data.sessions.length === 0 && tab !== 'Activity' && <p className="chart-note">Your story starts with one workout. Log it to see your progress.</p>}{tab === 'Activity' && <button className="text-button" disabled={!canEdit} onClick={() => { setStepDate(today); setStepInput(String(steps)); setStepsOpen(true); }}>Log daily steps <Plus size={16} /></button>}</section><section className="panel recent"><div className="section-heading"><div><h3>Recent sessions</h3><p>Your effort, on the record.</p></div><Activity size={19} /></div>{data.sessions.length ? [...data.sessions].reverse().slice(0, tab === 'Training' ? 20 : 3).map(s => <details key={s.id} className="session"><summary><span className="session-icon"><Dumbbell size={18} /></span><span><b>{s.name}</b><small>{s.date} · {s.exercises.length} exercises</small></span><span className="session-volume">{volume(s).toLocaleString()} kg</span></summary><div className="session-details">{s.exercises.map(e => <p key={e.name}><button className="history-exercise" onClick={() => setViewExercise(e.name)}>{e.name} <ChevronRight size={13} /></button><br />{e.sets.map(s => `${s.weight} kg × ${s.reps}`).join(' · ')}</p>)}</div></details>) : <div className="empty-history"><div><Dumbbell size={25} /></div><h4>A clean slate. A strong start.</h4><p>Your completed workouts will live here.<br />Let’s make the first one count.</p><button className="text-button" disabled={!canEdit} onClick={() => startWorkout('single')}>Start your first workout <ArrowRight size={16} /></button></div>}</section></div>}
    {(tab === 'Achievements' || tab === 'Overview') && <section className="achievement-section"><div className="section-heading"><h3>Little wins. Big energy.</h3>{tab !== 'Achievements' && <button className="text-button" onClick={() => setTab('Achievements')}>All achievements <ArrowRight size={16} /></button>}</div><div className="badge-grid">{badges.map(b => <div key={b.name} className={`badge ${b.earned ? 'earned' : ''}`}><div className="badge-icon"><b.icon size={25} /></div><div><h4>{b.name}</h4><p>{b.detail}</p></div><span>{b.earned ? 'UNLOCKED' : 'IN PROGRESS'}</span></div>)}</div></section>}
    {tab === 'Training' && <section className="panel transfer-panel"><DataTransfer data={data} onRestore={restoreBackup} /></section>}
    <footer><span className="footer-brand">form®</span><span>Built by you. One rep at a time.</span><span className="footer-right">ALL PROGRESS IS PERSONAL ↗</span></footer></motion.div></main>
    <nav className="mobile-nav" aria-label="Main navigation">{tabs.map(t => <button key={t.name} className={tab === t.name ? 'active' : ''} aria-current={tab === t.name ? "page" : undefined} onClick={() => setTab(t.name)}>{tab === t.name && <motion.span className="tab-highlight" layoutId="mobile-active-tab" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}<t.icon size={20} /><span>{t.name}</span></button>)}</nav>
    {planOpen && <Sheet title="Training splits" wide onClose={() => setPlanOpen(false)}><ProgramSetup data={data} onSave={savePreferences} onRestore={restoreBackup} onEditProfile={() => setProfileOpen(true)} onClose={() => setPlanOpen(false)} /></Sheet>}
    {profileOpen && <Sheet title="Your profile" onClose={() => setProfileOpen(false)}><ProfileEditor profile={data.profile} onSave={saveProfile} /></Sheet>}
    {backupOpen && <Sheet title="Backup and transfer" onClose={() => setBackupOpen(false)}><DataTransfer data={data} onRestore={restoreBackup} onExport={exportData} protectedRaw={protectedRaw} /></Sheet>}
    {viewExercise && <ExerciseDetails name={viewExercise} sessions={data.sessions} onClose={() => setViewExercise(null)} />}
    <AnimatePresence>{logging && data.draft && <motion.div className="modal-backdrop session-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><WorkoutSession draft={data.draft} sessions={data.sessions} userName={data.profile?.name} initialView={sessionView} onChange={draft => update({ ...data, draft }, { defer: true })} onClose={() => setLogging(false)} onFinish={finish} /></motion.div>}</AnimatePresence>
    {stepsOpen && <div className="modal-backdrop"><form className="modal small-modal" role="dialog" aria-modal="true" aria-labelledby="steps-title" onSubmit={e => { e.preventDefault(); const n = Number(stepInput); if (blocked || !validDay(stepDate) || stepDate > dateKey() || !Number.isInteger(n) || n < 0 || n > 100000) return; update({ ...data, steps: { ...data.steps, [stepDate]: n } }); setStepsOpen(false); }}><div className="modal-header"><h2 id="steps-title">Every step counts.</h2><button type="button" className="icon-button" aria-label="Close steps" onClick={() => setStepsOpen(false)}><X /></button></div><p className="muted">Enter the total from your phone or watch. This replaces the total for the selected day.</p><label>Date<input type="date" max={today} required value={stepDate} onChange={e => { setStepDate(e.target.value); setStepInput(String(data.steps[e.target.value] ?? 0)); }} /></label><label>Daily steps<input autoFocus type="number" inputMode="numeric" required min="0" max="100000" step="1" value={stepInput} onChange={e => setStepInput(e.target.value)} /></label><button className="primary">Save steps <Check size={18} /></button></form></div>}
    {celebrate && <div className="modal-backdrop"><motion.section role="dialog" aria-modal="true" aria-labelledby="celebration-title" className="modal small-modal celebration" initial={{ scale: reduceMotion ? 1 : 0.8 }} animate={{ scale: 1 }}><div className="celebration-icon"><Trophy size={48} /></div><div className="eyebrow">YOU SHOWED UP. YOU DID THE WORK.</div><h2 id="celebration-title">Stronger than yesterday.</h2>{data.profile && <p className="personal-celebration">Nice work, {data.profile.name}.</p>}<p>Workout saved. That’s {data.sessions.length} session{data.sessions.length === 1 ? '' : 's'} of investing in yourself.</p><button autoFocus className="primary" onClick={() => setCelebrate(false)}>Keep the good energy <ArrowRight size={18} /></button></motion.section></div>}
  </div></MotionConfig>;
}
function Stat({ icon, label, value, suffix, note }: { icon: React.ReactNode; label: string; value: string; suffix: string; note: string }) { return <div className="stat"><div className="stat-label">{label}{icon}</div><strong>{value}<span>{suffix}</span></strong><small>{note}</small></div>; }
