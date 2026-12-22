'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, Check, ChevronRight, Download, Dumbbell, Plus, Share2, Sparkles, Trash2 } from 'lucide-react';
import { activeProgram, decodeSharedSplit, encodeSharedSplit, isProgram, programs, recommendProgram, type Answers, type Preferences, type Program, type ProgramDay, type ProgressionCycle } from '@/lib/programs';
import { dateKey, type CustomExercise, type Store } from '@/lib/training';
import { ExerciseDetails, ExerciseGallery } from './exercise-library';
import DataTransfer from './data-transfer';
import { ProfileSummary } from './profile-editor';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const questions = [
  { key: 'experience', title: 'Where are you starting?', note: 'We’ll use this to keep the weekly schedule manageable.', options: [['new', 'New to training', 'I’m building the habit.'], ['some', 'Some experience', 'I train, but want more structure.'], ['experienced', 'Training consistently', 'I’m comfortable with a regular routine.']] },
  { key: 'days', title: 'How many days can you train?', note: 'Choose a schedule you can repeat most weeks.', options: [2, 3, 4, 5, 6].map(n => [String(n), `${n} days`, 'per week']) },
  { key: 'goal', title: 'What are you working toward?', note: 'Your plan stays flexible as your priorities change.', options: [['general', 'General fitness', 'Build consistency and feel stronger.'], ['muscle', 'Build muscle', 'A structured routine for muscle-focused training.'], ['strength', 'Build strength', 'Repeat the main movements regularly.']] },
  { key: 'equipment', title: 'What equipment do you have?', note: 'The current gallery has gym, dumbbell and bodyweight movements for home sessions.', options: [['gym', 'Full gym', 'Barbells, dumbbells and machines.'], ['dumbbells', 'Dumbbells & a bench', 'Keep it simple with free weights.'], ['bodyweight', 'Bodyweight only', 'Use floor space and an optional sturdy surface.']] },
] as const;

export default function ProgramSetup({ data, onSave, onRestore, onClose, onEditProfile, recoveryData, recoveryRaw, firstTime = false }: { data: Store; onSave: (preferences: Preferences, extraCustomExercises?: CustomExercise[]) => void; onRestore: (data: Store) => boolean; onClose?: () => void; onEditProfile?: () => void; firstTime?: boolean; recoveryData?: Store | null; recoveryRaw?: string | null }) {
  const [mode, setMode] = useState<'intro' | 'quiz' | 'browse' | 'custom'>(firstTime ? 'intro' : 'browse');
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>(data.preferences?.answers ?? { experience: 'new', days: 3, goal: 'general', equipment: 'gym' });
  const [recommended, setRecommended] = useState(false);
  const [chosen, setChosen] = useState(activeProgram(data.preferences).id);
  const [viewExercise, setViewExercise] = useState<string | null>(null);
  const [editing, setEditing] = useState<Program | undefined>();
  const [cycleWeeks, setCycleWeeks] = useState<4 | 8 | 12 | null>(data.preferences?.cycle?.weeks ?? null);
  const [cycleDeload, setCycleDeload] = useState<boolean>(data.preferences?.cycle?.deloadWeek ?? true);
  const [shareCopied, setShareCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState('');
  const available = [...programs, ...(data.preferences?.customPrograms ?? [])];
  const program = available.find(p => p.id === chosen) ?? programs[1];
  const recommendation = recommendProgram(answers, data.profile);
  function buildCycle(): ProgressionCycle | undefined {
    if (!cycleWeeks) return undefined;
    const existing = data.preferences?.cycle;
    return {
      startDate: existing && existing.weeks === cycleWeeks ? existing.startDate : dateKey(),
      weeks: cycleWeeks,
      deloadWeek: cycleDeload,
    };
  }
  function select(p: Program) {
    const cycle = buildCycle();
    onSave({ programId: p.id, customPrograms: data.preferences?.customPrograms ?? [], ...(recommended || data.preferences?.answers ? { answers } : {}), ...(cycle ? { cycle } : {}) });
  }
  function saveCustom(p: Program) {
    const cycle = buildCycle();
    onSave({ programId: p.id, customPrograms: [...(data.preferences?.customPrograms ?? []).filter(c => c.id !== p.id), p], ...(recommended || data.preferences?.answers ? { answers } : {}), ...(cycle ? { cycle } : {}) });
  }
  async function copyShareLink(p: Program) {
    const token = encodeSharedSplit(p, data.customExercises ?? []);
    const url = `${window.location.origin}/#split=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2400);
    } catch {
      window.prompt('Copy this shareable split link:', url);
    }
  }
  function handleImportSplit() {
    const decoded = decodeSharedSplit(importInput, `custom-${crypto.randomUUID()}`);
    if (!decoded) { setImportError('Invalid split link or FORM-SPLIT code.'); return; }
    setImportError(''); setImportInput(''); setImportOpen(false);
    const cycle = buildCycle();
    onSave(
      { programId: decoded.program.id, customPrograms: [...(data.preferences?.customPrograms ?? []), decoded.program], ...(recommended || data.preferences?.answers ? { answers } : {}), ...(cycle ? { cycle } : {}) },
      decoded.customExercises
    );
  }
  return <div className={`program-setup ${firstTime ? 'onboarding' : ''}`}>
    {mode === 'intro' ? <motion.div className="welcome" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
      <div className="welcome-mark"><Dumbbell size={36} /></div><div className="eyebrow">{data.profile ? `WELCOME, ${data.profile.name}` : 'WELCOME TO FORM'}</div><h1>A plan that<br /><span>fits your life.</span></h1><p>Find your rhythm. Track every rep. Build a routine you can keep coming back to.</p>
      <div className="welcome-options"><button className="primary" onClick={() => { setStep(0); setMode('quiz'); }}><Sparkles size={18} />Help me choose<ArrowRight size={18} /></button><button className="secondary" onClick={() => setMode('browse')}><CalendarDays size={18} />Choose my own split<ChevronRight size={18} /></button><button className="secondary" onClick={() => { setEditing(undefined); setMode('custom'); }}><Plus size={18} />Build a custom split<ChevronRight size={18} /></button></div>
      <ProfileSummary profile={data.profile} />{onEditProfile && <button className="text-button" onClick={onEditProfile}>Edit my profile</button>}
      <p className="feature-muted">Everything stays in your browser. No account needed.</p><DataTransfer recoveryData={recoveryData} recoveryRaw={recoveryRaw} data={data} onRestore={onRestore} />
    </motion.div> : mode === 'quiz' ? <div className="quiz">
      <button className="text-button" onClick={() => step ? setStep(step - 1) : setMode(firstTime ? 'intro' : 'browse')}><ArrowLeft size={16} />Back</button><ProfileSummary profile={data.profile} /><div className="quiz-progress" aria-label={`Question ${step + 1} of 4`}>{questions.map((_, i) => <span key={i} className={i <= step ? 'complete' : ''} />)}</div>
      <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}><div className="eyebrow">A LITTLE ABOUT YOUR ROUTINE · {step + 1} / 4</div><h2>{questions[step].title}</h2><p className="feature-muted">{questions[step].note}</p><div className="quiz-options">{questions[step].options.map(([value, title, note]) => <button key={value} aria-pressed={String(answers[questions[step].key as keyof Answers]) === value} onClick={() => setAnswers({ ...answers, [questions[step].key]: questions[step].key === 'days' ? Number(value) : value })}><span><b>{title}</b><small>{note}</small></span>{String(answers[questions[step].key as keyof Answers]) === value ? <Check size={20} /> : <span className="option-circle" />}</button>)}</div></motion.div>
      <button className="primary quiz-next" onClick={() => { if (step < 3) setStep(step + 1); else { setRecommended(true); setChosen(recommendProgram(answers, data.profile).id); setMode('browse'); } }}>{step === 3 ? 'See my recommended plan' : 'Continue'}<ArrowRight size={18} /></button>
    </div> : mode === 'custom' ? <CustomBuilder initial={editing} customExercises={data.customExercises ?? []} onBack={() => setMode('browse')} onSave={saveCustom} onView={setViewExercise} /> : <>
      <div className="setup-heading"><div><div className="eyebrow">YOUR ROUTINE. YOUR RULES.</div><h2>Find your split.</h2><p className="feature-muted">Choose a weekly rhythm. You can change it any time without losing your history or current workout.</p></div></div>
      <ProfileSummary profile={data.profile} /><div className="setup-actions"><button className="secondary" onClick={() => { setStep(0); setMode('quiz'); }}><Sparkles size={17} />Help me choose</button><button className="secondary" onClick={() => { setEditing(undefined); setMode('custom'); }}><Plus size={17} />Build my own</button><button type="button" className="secondary" onClick={() => { setImportError(''); setImportOpen(o => !o); }}><Download size={16} />Import split</button>{onEditProfile && <button className="text-button" onClick={onEditProfile}>Edit my profile</button>}{firstTime && <button className="text-button" onClick={() => setMode('intro')}>Back</button>}</div>
      {importOpen && <div className="import-split-box"><span className="eyebrow">IMPORT SHARED SPLIT LINK OR CODE</span><div className="import-split-row"><input type="text" placeholder="Paste #split=... link or FORM-SPLIT:... code" value={importInput} onChange={e => { setImportInput(e.target.value); setImportError(''); }} /><button type="button" className="primary" onClick={handleImportSplit}>Import</button></div>{importError && <p className="error">{importError}</p>}</div>}
      {recommended && <div className="recommendation"><Sparkles size={21} /><div><b>Suggested for your routine</b>{recommendation.context && <span className="recommendation-context">{recommendation.context}</span>}<p>{recommendation.reason}</p><small>Your training answers guide this starting schedule. Optional body measurements stay in your profile; they do not prescribe a split. You can choose another plan.</small></div></div>}
      <div className="program-layout"><div className="program-list" aria-label="Training splits">{available.map(p => <button className={`program-option ${chosen === p.id ? 'selected' : ''}`} key={p.id} aria-pressed={chosen === p.id} onClick={() => setChosen(p.id)}><span><b>{p.name}</b><small>{p.days.filter(Boolean).length} training days · {p.custom ? 'Your custom split' : recommended && recommendation.id === p.id ? 'Suggested for you' : 'Monday–Sunday'}</small></span>{chosen === p.id ? <Check size={19} /> : <ChevronRight size={18} />}</button>)}</div>
      <section className="program-preview" aria-label="Selected split preview"><div className="eyebrow">THE WEEK AHEAD</div><h3>{program.name}</h3><p className="feature-muted">{program.description}</p><div className="program-week">{program.days.map((d, i) => <details key={i} open={undefined}><summary><span className="weekday">{weekdays[i].slice(0, 3)}</span><b>{d?.name ?? 'Recovery'}</b><small>{d ? `${d.exercises.length} exercises` : 'Rest day'}</small>{d && <ChevronRight size={15} />}</summary>{d && <div className="preview-exercises">{d.exercises.map(name => <button key={name} onClick={() => setViewExercise(name)}>{name}<ChevronRight size={14} /></button>)}</div>}</details>)}</div>
      <div className="cycle-picker-box"><span className="eyebrow">PROGRESSION &amp; DELOAD BLOCK (OPTIONAL)</span><div className="chip-row">{([null, 4, 8, 12] as const).map(w => <button type="button" key={String(w)} className={`chip-btn small ${cycleWeeks === w ? 'active' : ''}`} onClick={() => setCycleWeeks(w)}>{w === null ? 'Off' : `${w} weeks`}</button>)}</div>{cycleWeeks && <label className="cycle-deload-check"><input type="checkbox" checked={cycleDeload} onChange={e => setCycleDeload(e.target.checked)} />Include recovery deload on Week {cycleWeeks}</label>}</div>
      <div className="preview-share-row"><button className="text-button" onClick={() => { setEditing(program.custom ? program : { ...program, id: `custom-${crypto.randomUUID()}`, name: `${program.name} · Custom`, custom: true }); setMode('custom'); }}>{program.custom ? 'Edit this split' : 'Customize this split'}<ArrowRight size={16} /></button><button type="button" className="rest-mini-btn lime" onClick={() => void copyShareLink(program)}><Share2 size={13} /> {shareCopied ? 'Link copied ✓' : 'Share split link'}</button></div>
      <button className="primary use-program" onClick={() => select(program)}>{firstTime ? 'Use this split & start' : 'Use this split'}<ArrowRight size={18} /></button></section></div>
      {firstTime && <DataTransfer recoveryData={recoveryData} recoveryRaw={recoveryRaw} data={data} onRestore={onRestore} />}
      {onClose && <button className="text-button" onClick={onClose}>Keep my current plan</button>}
    </>}
    {viewExercise && <ExerciseDetails name={viewExercise} sessions={data.sessions} customExercises={data.customExercises ?? []} onClose={() => setViewExercise(null)} />}
  </div>;
}

function CustomBuilder({ initial, customExercises = [], onBack, onSave, onView }: { initial?: Program; customExercises?: CustomExercise[]; onBack: () => void; onSave: (p: Program) => void; onView: (name: string) => void }) {
  const [name, setName] = useState(initial?.name ?? 'My training split');
  const [days, setDays] = useState<(ProgramDay | null)[]>(initial ? structuredClone(initial.days) : weekdays.map((_, i) => [0, 2, 4].includes(i) ? { name: `Day ${i === 0 ? 1 : i === 2 ? 2 : 3}`, exercises: [] } : null));
  const [active, setActive] = useState(initial?.days.findIndex(Boolean) ?? 0);
  const [error, setError] = useState('');
  const current = days[active];
  function updateDay(d: ProgramDay | null) { setDays(days.map((old, i) => i === active ? d : old)); setError(''); }
  function toggle(exercise: string) {
    if (!current) return;
    if (!current.exercises.includes(exercise) && current.exercises.length >= 12) { setError('Keep each session to 12 exercises or fewer.'); return; }
    updateDay({ ...current, exercises: current.exercises.includes(exercise) ? current.exercises.filter(e => e !== exercise) : [...current.exercises, exercise] });
  }
  function move(index: number, offset: number) { if (!current) return; const next = [...current.exercises]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; updateDay({ ...current, exercises: next }); }
  function save() {
    const p: Program = { id: initial?.id ?? `custom-${crypto.randomUUID()}`, name: name.trim(), description: 'Your own weekly routine, built from the FORM exercise gallery.', custom: true, days: days.map(d => d ? { ...d, name: d.name.trim() } : null) };
    if (!isProgram(p, customExercises.map(c => c.name))) { setError('Give your split a name, choose at least one training day, and add a name and 1–12 exercises to every training day.'); return; }
    onSave(p);
  }
  return <div className="custom-builder"><button className="text-button" onClick={onBack}><ArrowLeft size={16} />Back to splits</button><div className="eyebrow">MAKE IT YOURS</div><h2>{initial ? 'Edit your split.' : 'Build your own.'}</h2><p className="feature-muted">Set training and recovery days, then pick and order movements from the gallery. Every exercise starts with three working sets.</p><label className="feature-field">Split name<input value={name} maxLength={80} onChange={e => setName(e.target.value)} /></label>
    <div className="builder-week" aria-label="Edit weekday">{weekdays.map((day, i) => <button key={day} aria-pressed={active === i} onClick={() => setActive(i)}><b>{day.slice(0, 3)}</b><small>{days[i] ? `${days[i]!.exercises.length} moves` : 'Rest'}</small></button>)}</div>
    <div className="builder-day"><div className="section-heading"><h3>{weekdays[active]}</h3><label className="rest-toggle"><input type="checkbox" checked={current !== null} onChange={e => updateDay(e.target.checked ? { name: weekdays[active], exercises: [] } : null)} />Training day</label></div>
    {current ? <><label className="feature-field">Session name<input maxLength={60} value={current.name} onChange={e => updateDay({ ...current, name: e.target.value })} /></label><div className="chosen-exercises">{current.exercises.map((exercise, i) => <div key={exercise}><span className="exercise-order">{String(i + 1).padStart(2, '0')}</span><button className="chosen-name" onClick={() => onView(exercise)}>{exercise}</button><button className="icon-button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${exercise} up`}><ArrowUp size={16} /></button><button className="icon-button" disabled={i === current.exercises.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${exercise} down`}><ArrowDown size={16} /></button><button className="icon-button" onClick={() => toggle(exercise)} aria-label={`Remove ${exercise}`}><Trash2 size={16} /></button></div>)}</div><h4 className="gallery-heading">Add exercises · {current.exercises.length}/12</h4><ExerciseGallery customExercises={customExercises} onView={onView} selected={current.exercises} onToggle={toggle} /></> : <p className="feature-muted">A day to recover. Turn on “Training day” to add a session here.</p>}</div>
    {error && <p className="error" role="alert">{error}</p>}<div className="builder-save"><span>{days.filter(Boolean).length} training days · {days.reduce((n, d) => n + (d?.exercises.length ?? 0), 0)} exercises</span><button className="primary" onClick={save}>Save & use this split<Check size={18} /></button></div>
  </div>;
}
