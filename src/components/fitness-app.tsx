'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  LayoutDashboard,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserRound,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { downloadText, serializeBackup } from '@/lib/backup';
import {
  computeTieredAchievements,
  computeWeeklyConsistencyStreak,
  computeWeeklyRecap,
  getCycleStatus,
  needsBackupReminder,
  type AchievementTierName,
} from '@/lib/coaching';
import { mergeHealth, validDay, type HealthSnapshot } from '@/lib/health-import';
import { profileInitials, type Profile } from '@/lib/profile';
import { activeProgram, decodeSharedSplit, type Preferences, type Program } from '@/lib/programs';
import { allPersonalRecords, detectSessionPRs, type SessionPRBadge } from '@/lib/records';
import {
  dateKey,
  plans,
  upsertBodyWeight,
  volume,
  weeklyExercises,
  type CustomExercise,
  type Session,
} from '@/lib/training';
import {
  formatVolume,
  formatVolumeNumber,
  formatWeight,
  kgToDisplay,
  resolveSettings,
  type AppSettings,
} from '@/lib/units';
import { createSelectedDraft } from '@/lib/workout-selection';
import AppleHealth from './apple-health';
import BodyWeightCard from './body-weight-card';
import ConsistencyHeatmap from './consistency-heatmap';
import CustomExerciseModal from './custom-exercise-modal';
import DataTransfer from './data-transfer';
import { buildMergedCatalog, ExerciseDetails, ExerciseGallery } from './exercise-library';
import FreestyleWorkoutModal from './freestyle-workout-modal';
import MuscleHeatmapCard from './muscle-heatmap-card';
import ProfileEditor from './profile-editor';
import ProgramSetup from './program-setup';
import SessionEditorModal from './session-editor-modal';
import SettingsModal from './settings-modal';
import ShareWorkoutCard3D from './share-workout-card-3d';
import Sheet from './sheet';
import { useLocalStore } from './use-local-store';
import WeeklyRecapCard3D from './weekly-recap-card-3d';
import WorkoutSelection from './workout-selection';
import WorkoutSession from './workout-session';

const tabs = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Training', icon: Dumbbell },
  { name: 'Activity', icon: Footprints },
  { name: 'Achievements', icon: Trophy },
  { name: 'Library', icon: BookOpen },
];

const tierColors: Record<AchievementTierName, string> = {
  Locked: '#7c8475',
  Bronze: '#cd8c52',
  Silver: '#b8c0cc',
  Gold: '#f2c94c',
  Platinum: '#c5f467',
};

export default function FitnessApp() {
  const { data, update, restore, ready, error, saving, blocked, protectedRaw } = useLocalStore();
  const [profileOpen, setProfileOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customExerciseOpen, setCustomExerciseOpen] = useState(false);
  const [freestyleOpen, setFreestyleOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [confirmDiscardDraft, setConfirmDiscardDraft] = useState(false);
  const [notice, setNotice] = useState('');
  const [undoToast, setUndoToast] = useState<{ label: string; onUndo: () => void } | null>(null);
  const [incomingSplit, setIncomingSplit] = useState<{ program: Program; customExercises: CustomExercise[] } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [viewExercise, setViewExercise] = useState<string | null>(null);

  useEffect(() => {
    const checkHash = () => {
      if (typeof window === 'undefined' || !window.location.hash.includes('split=')) return;
      const decoded = decodeSharedSplit(window.location.hash, `custom-${crypto.randomUUID()}`);
      if (decoded) setIncomingSplit(decoded);
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  const showUndo = useCallback((label: string, onUndo: () => void) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoToast({ label, onUndo });
    undoTimerRef.current = setTimeout(() => {
      setUndoToast(null);
      undoTimerRef.current = null;
    }, 6000);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  const [shareTarget, setShareTarget] = useState<{ session: Session; prs: SessionPRBadge[] } | null>(null);
  const [celebrationState, setCelebrationState] = useState<{ session: Session; prs: SessionPRBadge[] } | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const [tab, setTab] = useState('Overview');
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [tab, data.preferences?.programId]);

  const [selected, setSelected] = useState<number | null>(null);
  const [logging, setLogging] = useState(false);
  const [sessionView, setSessionView] = useState<'single' | 'all'>('single');
  const [stepsOpen, setStepsOpen] = useState(false);
  const [stepInput, setStepInput] = useState('');
  const [stepDate, setStepDate] = useState(dateKey());

  useEffect(() => {
    if (blocked) {
      setLogging(false);
      setStepsOpen(false);
      setCelebrationState(null);
      setEditingSession(null);
      setShareTarget(null);
      setFreestyleOpen(false);
      setCustomExerciseOpen(false);
    }
  }, [blocked]);

  const modalOpen = logging || stepsOpen || celebrationState !== null || shareTarget !== null || recapOpen;
  useEffect(() => {
    if (!modalOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]');
    const dialog = dialogs[dialogs.length - 1];
    const focusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
        ) ?? []
      ).filter(el => el.getClientRects().length > 0);
    const backgrounds = Array.from(document.querySelectorAll<HTMLElement>('.sidebar, main, .mobile-nav'));
    backgrounds.forEach(el => {
      el.inert = true;
    });
    focusable()[0]?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (document.querySelector('dialog[open]')) return;
        setLogging(false);
        setStepsOpen(false);
        setCelebrationState(null);
        setShareTarget(null);
        setRecapOpen(false);
      }
      if (event.key === 'Tab') {
        const elements = focusable();
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener('keydown', onKey);
      backgrounds.forEach(el => {
        el.inert = false;
      });
      previous?.focus();
    };
  }, [modalOpen, logging, stepsOpen, celebrationState, shareTarget, recapOpen]);

  const reduceMotion = useReducedMotion();
  const settings = useMemo(() => resolveSettings(data.settings), [data.settings]);
  const unit = settings.weightUnit;
  const stepGoal = settings.stepGoal;
  const customExercises = useMemo(() => data.customExercises ?? [], [data.customExercises]);

  const mergedCatalog = useMemo(() => buildMergedCatalog(customExercises), [customExercises]);
  const muscleLookup = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(mergedCatalog).map(([name, guide]) => [name, guide.muscles])
      ),
    [mergedCatalog]
  );

  const clock = now ?? new Date(2026, 0, 1);
  const today = dateKey(clock);
  const dayIndex = (clock.getDay() + 6) % 7;
  const program = activeProgram(data.preferences);
  const schedule = program.days.map(d => d?.name ?? 'Rest');
  const scheduled = schedule[dayIndex];
  const workoutIndex =
    selected !== null && program.days[selected]
      ? selected
      : program.days[dayIndex]
        ? dayIndex
        : Math.max(0, program.days.findIndex(Boolean));
  const workoutDay = program.days[workoutIndex]!;
  const workout = workoutDay.name;
  const workoutExercises =
    program.id === 'hybrid' && Object.hasOwn(plans, workout)
      ? weeklyExercises(workout, clock)
      : workoutDay.exercises;
  const canEdit = ready && !blocked;
  const steps = data.steps[today] ?? 0;

  const weekStart = new Date(clock);
  weekStart.setDate(clock.getDate() - dayIndex);
  weekStart.setHours(0, 0, 0, 0);
  const weekSessions = data.sessions.filter(s => s.date >= dateKey(weekStart) && s.date <= today).length;
  const totalVolume = data.sessions.reduce((n, s) => n + volume(s), 0);
  const last = [...data.sessions].reverse().find(s => s.name === workout);
  const prWall = useMemo(() => allPersonalRecords(data.sessions), [data.sessions]);

  const chart = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(clock);
    d.setDate(d.getDate() - 6 + i);
    const key = dateKey(d);
    const dayVolKg = data.sessions.filter(s => s.date === key).reduce((n, s) => n + volume(s), 0);
    return {
      day: d.toLocaleDateString('en', { weekday: 'short' }),
      volume: Math.round(kgToDisplay(dayVolKg, unit)),
      steps: data.steps[key] ?? 0,
    };
  });

  const tieredAchievements = useMemo(
    () => computeTieredAchievements(data.sessions, data.steps, stepGoal, muscleLookup, clock),
    [data.sessions, data.steps, stepGoal, muscleLookup, clock]
  );
  const unlockedAchievements = tieredAchievements.filter(a => a.tierIndex > 0).length;

  const weeklyStreak = useMemo(
    () => computeWeeklyConsistencyStreak(data.sessions, program.days.filter(Boolean).length, clock),
    [data.sessions, program.days, clock]
  );

  const cycleStatus = useMemo(
    () => getCycleStatus(data.preferences?.cycle, clock),
    [data.preferences?.cycle, clock]
  );

  const showBackupNudge = useMemo(
    () => needsBackupReminder(data.sessions.length, data.lastBackupAt, clock),
    [data.sessions.length, data.lastBackupAt, clock]
  );

  const weeklyRecap = useMemo(
    () =>
      computeWeeklyRecap(
        data.sessions,
        data.steps,
        stepGoal,
        program.days.filter(Boolean).length,
        muscleLookup,
        clock
      ),
    [data.sessions, data.steps, stepGoal, program.days, muscleLookup, clock]
  );

  function openRoutineCustomization(view: 'single' | 'all' = 'single') {
    setSessionView(view);
    if (tab !== 'Training') {
      setTab('Training');
    } else {
      const picker = document.getElementById('workout-selection');
      picker?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
      picker?.focus({ preventScroll: true });
    }
  }

  function quickStartHero() {
    if (blocked) return;
    if (data.draft) {
      setSessionView('single');
      setLogging(true);
      return;
    }
    setSessionView('single');
    proceedWorkout(workoutExercises);
  }

  function proceedWorkout(exercises: string[]) {
    if (blocked) return;
    const draft = createSelectedDraft(
      workout,
      exercises,
      data.sessions,
      new Date(),
      program.id !== 'hybrid',
      customExercises.map(c => c.name)
    );
    draft.startedAt = new Date().toISOString();
    if (settings.skipWarmups && draft.warmups) {
      draft.activeIndex = draft.warmups.length;
    }
    update({ ...data, draft });
    setLogging(true);
  }

  function startFreestyleWorkout(sessionName: string, exercises: string[]) {
    if (blocked) return;
    const draft = createSelectedDraft(
      sessionName,
      exercises,
      data.sessions,
      new Date(),
      true,
      customExercises.map(c => c.name)
    );
    draft.startedAt = new Date().toISOString();
    if (settings.skipWarmups && draft.warmups) {
      draft.activeIndex = draft.warmups.length;
    }
    update({ ...data, draft });
    setLogging(true);
  }

  function addCustomExercise(ex: CustomExercise) {
    if (blocked) return;
    update({ ...data, customExercises: [...customExercises, ex] });
  }

  function deleteCustomExercise(name: string) {
    if (blocked) return;
    const usedInCustomSplit = (data.preferences?.customPrograms ?? []).some(p =>
      p.days.some(d => d?.exercises.includes(name))
    );
    if (usedInCustomSplit) {
      setNotice(`“${name}” is used in one of your custom splits. Remove it from that split first.`);
      setViewExercise(null);
      return;
    }
    setNotice('');
    update({ ...data, customExercises: customExercises.filter(c => c.name !== name) });
    setViewExercise(null);
  }

  function discardDraft() {
    if (blocked || !data.draft) return;
    const removedDraft = data.draft;
    update({ ...data, draft: null });
    setConfirmDiscardDraft(false);
    showUndo('Workout draft discarded', () => {
      update({ ...data, draft: removedDraft });
    });
  }

  function resumeWorkout() {
    if (!blocked) setLogging(true);
  }

  function saveProfile(profile: Profile) {
    if (blocked) return;
    const nextLog =
      profile.weightKg !== undefined
        ? upsertBodyWeight(data.bodyWeightLog, dateKey(), profile.weightKg)
        : data.bodyWeightLog;
    update({ ...data, profile, ...(nextLog ? { bodyWeightLog: nextLog } : {}) });
    setProfileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function savePreferences(preferences: Preferences, extraCustomExercises?: CustomExercise[]) {
    if (blocked) return;
    const mergedCustom = extraCustomExercises?.length
      ? [
          ...customExercises,
          ...extraCustomExercises.filter(
            inc => !customExercises.some(ex => ex.name.toLowerCase() === inc.name.toLowerCase())
          ),
        ]
      : data.customExercises;
    update({
      ...data,
      preferences,
      ...(mergedCustom ? { customExercises: mergedCustom } : {}),
    });
    setSelected(null);
    setPlanOpen(false);
  }

  function acceptIncomingSplit() {
    if (!incomingSplit || blocked) return;
    savePreferences(
      {
        programId: incomingSplit.program.id,
        customPrograms: [...(data.preferences?.customPrograms ?? []), incomingSplit.program],
        ...(data.preferences?.answers ? { answers: data.preferences.answers } : {}),
        ...(data.preferences?.cycle ? { cycle: data.preferences.cycle } : {}),
      },
      incomingSplit.customExercises
    );
    setIncomingSplit(null);
    if (typeof window !== 'undefined' && window.location.hash.includes('split=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  function saveSettings(nextSettings: AppSettings) {
    if (blocked) return;
    update({ ...data, settings: nextSettings });
  }

  function restoreBackup(next: typeof data) {
    if (!restore(next)) return false;
    setSelected(null);
    setLogging(false);
    setStepsOpen(false);
    setCelebrationState(null);
    setEditingSession(null);
    setShareTarget(null);
    setViewExercise(null);
    setPlanOpen(false);
    setProfileOpen(false);
    setBackupOpen(false);
    setSettingsOpen(false);
    setCustomExerciseOpen(false);
    setFreestyleOpen(false);
    setRecapOpen(false);
    setTab('Overview');
    window.scrollTo({ top: 0, behavior: 'instant' });
    return true;
  }

  function importHealth(incoming: HealthSnapshot, importSteps: boolean) {
    const nextSteps = { ...data.steps };
    if (importSteps) {
      for (const [date, day] of Object.entries(incoming.days)) {
        if (day.steps !== undefined) nextSteps[date] = day.steps;
      }
    }
    return update({ ...data, steps: nextSteps, health: mergeHealth(data.health, incoming) });
  }

  function exportData() {
    const stamped = { ...data, lastBackupAt: dateKey() };
    downloadText(serializeBackup(stamped), `form-backup-${dateKey()}.json`);
    if (!blocked) {
      update(stamped, { defer: true });
    }
  }

  function finish() {
    if (!data.draft || blocked) return;
    const exercises = data.draft.exercises
      .map(e => ({
        ...e,
        note: e.note?.trim() || undefined,
        sets: e.sets.filter(s => s.done),
      }))
      .filter(e => e.sets.length);
    if (!exercises.length) return;

    const startedMs = data.draft.startedAt ? Date.parse(data.draft.startedAt) : NaN;
    const durationMinutes = Number.isFinite(startedMs)
      ? Math.max(1, Math.min(1440, Math.round((Date.now() - startedMs) / 60000)))
      : undefined;

    const newSession: Session = {
      id: crypto.randomUUID(),
      date: dateKey(),
      name: data.draft.name,
      exercises,
      warmups: data.draft.warmups,
      rotation: data.draft.rotation,
      ...(data.draft.note?.trim() ? { note: data.draft.note.trim() } : {}),
      ...(durationMinutes !== undefined ? { durationMinutes } : {}),
    };

    const nextNotes = { ...(data.exerciseNotes ?? {}) };
    for (const ex of exercises) {
      if (ex.note) nextNotes[ex.name] = ex.note;
    }

    const prs = detectSessionPRs(newSession, data.sessions);
    const persisted = update({
      ...data,
      sessions: [...data.sessions, newSession],
      draft: null,
      ...(Object.keys(nextNotes).length > 0 ? { exerciseNotes: nextNotes } : {}),
    });
    setLogging(false);
    if (persisted) {
      setCelebrationState({ session: newSession, prs });
    }
  }

  function saveEditedSession(updated: Session) {
    if (blocked) return;
    const nextNotes = { ...(data.exerciseNotes ?? {}) };
    for (const ex of updated.exercises) {
      if (ex.note) nextNotes[ex.name] = ex.note;
    }
    update({
      ...data,
      sessions: data.sessions.map(s => (s.id === updated.id ? updated : s)),
      ...(Object.keys(nextNotes).length > 0 ? { exerciseNotes: nextNotes } : {}),
    });
    setEditingSession(null);
  }

  function deleteSession(sessionId: string) {
    if (blocked) return;
    const removed = data.sessions.find(s => s.id === sessionId);
    const remaining = data.sessions.filter(s => s.id !== sessionId);
    update({ ...data, sessions: remaining });
    setEditingSession(null);
    if (removed) {
      showUndo(`Deleted “${removed.name}”`, () => {
        update({
          ...data,
          sessions: [...remaining, removed].sort((a, b) => a.date.localeCompare(b.date)),
        });
      });
    }
  }

  function logBodyWeight(date: string, weightKg: number) {
    if (blocked) return;
    const nextLog = upsertBodyWeight(data.bodyWeightLog, date, weightKg);
    const nextProfile = data.profile ? { ...data.profile, weightKg } : undefined;
    update({
      ...data,
      bodyWeightLog: nextLog,
      ...(nextProfile ? { profile: nextProfile } : {}),
    });
  }

  function deleteBodyWeight(date: string) {
    if (blocked) return;
    update({ ...data, bodyWeightLog: (data.bodyWeightLog ?? []).filter(e => e.date !== date) });
  }

  if (!ready || !now) {
    return (
      <div className="app-loading" role="status">
        <span className="brand">form®</span>
        <p>Loading your training space…</p>
      </div>
    );
  }

  if (!data.preferences && !blocked) {
    return (
      <MotionConfig reducedMotion="user">
        {data.profile ? (
          <ProgramSetup
            firstTime
            data={data}
            onSave={savePreferences}
            onRestore={restoreBackup}
            onEditProfile={() => setProfileOpen(true)}
          />
        ) : (
          <ProfileEditor firstTime data={data} onRestore={restoreBackup} onSave={saveProfile} />
        )}
        {profileOpen && (
          <Sheet title="Your profile" onClose={() => setProfileOpen(false)}>
            <ProfileEditor profile={data.profile} defaultWeightUnit={unit} onSave={saveProfile} />
          </Sheet>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <aside className="sidebar glass-surface">
          <a className="brand" href="/">
            f<span>o</span>rm<span className="brand-dot">®</span>
          </a>
          <div className="workspace-label">YOUR PERSONAL TRAINING SPACE</div>
          <nav>
            {tabs.map(t => (
              <button
                key={t.name}
                className={tab === t.name ? 'nav-item active' : 'nav-item'}
                onClick={() => setTab(t.name)}
              >
                <t.icon size={19} />
                {t.name}
                {tab === t.name && <span className="nav-dot" />}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="small-orbit">
              <Activity />
            </div>
            <h3>Show up for yourself.</h3>
            <p>Small steps. Stronger every day.</p>
            <div className="local-status">
              <span /> LOCAL STORAGE · PRIVATE
            </div>
          </div>
          <button
            className="profile profile-button"
            disabled={!canEdit}
            onClick={() => setProfileOpen(true)}
            aria-label="Edit your profile"
          >
            <div className="avatar">{data.profile ? profileInitials(data.profile.name) : 'Y'}</div>
            <div>
              <b>{data.profile?.name ?? 'Your training space'}</b>
              <small>Edit your profile</small>
            </div>
            <span className="profile-dot" />
          </button>
        </aside>

        <main>
          <header className="topbar glass-topbar">
            <span className="breadcrumb">
              My space <ChevronRight size={14} />
              <b>{tab}</b>
            </span>
            <span className="top-date">
              {clock.toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}
            </span>
            <button
              className="icon-button"
              onClick={() => setBackupOpen(true)}
              aria-label="Backup and transfer data"
              title="Backup & transfer"
            >
              <ArrowDownToLine size={18} />
            </button>
            <button
              className="icon-button"
              disabled={blocked}
              aria-label="Change training split"
              title="Change training split"
              onClick={() => setPlanOpen(true)}
            >
              <SlidersHorizontal size={18} />
            </button>
            <button
              className="icon-button"
              disabled={!canEdit}
              aria-label="Preferences and settings"
              title="Preferences & settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={18} />
            </button>
            <button
              className="icon-button"
              disabled={!canEdit}
              aria-label="Your profile"
              title="Your profile"
              onClick={() => setProfileOpen(true)}
            >
              <UserRound size={18} />
            </button>
          </header>

          <motion.div
            key={tab}
            className="main-content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="page-heading">
              <div>
                <div className="eyebrow">
                  <span />{' '}
                  {data.profile ? `GOOD TO SEE YOU, ${data.profile.name}` : 'THE ONLY WAY IS FORWARD'}
                </div>
                <h1>
                  {tab === 'Overview'
                    ? 'Build your better.'
                    : tab === 'Training'
                      ? 'Make every rep count.'
                      : tab === 'Activity'
                        ? 'Find your stride.'
                        : tab === 'Library'
                          ? 'Know your movement.'
                          : 'Earned. Never given.'}
                </h1>
                <p>
                  {tab === 'Overview'
                    ? `${data.profile ? `${data.profile.name}, your` : 'Your'} pace. Your progress. A little stronger every day.`
                    : tab === 'Training'
                      ? 'A simple plan. A consistent practice. Your next chapter.'
                      : tab === 'Activity'
                        ? 'Every step is a step in the right direction.'
                        : tab === 'Library'
                          ? 'Explore the gallery. Learn the technique. Follow your progress.'
                          : 'Celebrate the small wins and personal records that build something bigger.'}
                </p>
              </div>
              <div className="week-label">
                <span className="live-dot" /> WEEK IN PROGRESS
              </div>
            </div>

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            {notice && (
              <div className="notice-banner" role="status">
                <span>{notice}</span>
                <button type="button" className="icon-btn-tiny" aria-label="Dismiss notice" onClick={() => setNotice('')}>
                  <X size={13} />
                </button>
              </div>
            )}

            {data.draft && !blocked && (tab === 'Overview' || tab === 'Training') && (
              <section className="active-draft-banner" aria-label="Unfinished workout in progress">
                <div>
                  <span className="eyebrow">WORKOUT IN PROGRESS</span>
                  <strong>{data.draft.name}</strong>
                  <small>
                    {data.draft.exercises.flatMap(e => e.sets).filter(s => s.done).length}/
                    {data.draft.exercises.reduce((n, e) => n + e.sets.length, 0)} sets completed
                  </small>
                </div>
                <div className="active-draft-actions">
                  <button type="button" className="primary" onClick={resumeWorkout}>
                    Resume <ArrowRight size={15} />
                  </button>
                  {confirmDiscardDraft ? (
                    <button type="button" className="danger-mini-btn" onClick={discardDraft}>
                      Confirm discard
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setConfirmDiscardDraft(true)}
                    >
                      Discard
                    </button>
                  )}
                </div>
              </section>
            )}

            {blocked && (
              <section className="panel recovery-panel">
                <h3>Your records are protected.</h3>
                <p className="feature-muted">
                  {error} Export your current work before reloading saved data.
                </p>
                <DataTransfer data={data} onRestore={restoreBackup} protectedRaw={protectedRaw} />
                <button className="secondary" onClick={() => window.location.reload()}>
                  Reload saved data
                </button>
              </section>
            )}

            {saving && (
              <p className="save-status" role="status">
                Saving changes…
              </p>
            )}

            {!data.profile && !blocked && tab === 'Overview' && (
              <section className="panel profile-invitation">
                <div>
                  <h3>Make this space yours.</h3>
                  <p className="feature-muted">
                    Add your name and any optional profile details. Your existing progress stays right here.
                  </p>
                </div>
                <button className="secondary" onClick={() => setProfileOpen(true)}>
                  Add your profile <UserRound size={17} />
                </button>
              </section>
            )}

            {tab === 'Library' && (
              <ExerciseGallery
                customExercises={customExercises}
                onCreateCustom={canEdit ? () => setCustomExerciseOpen(true) : undefined}
                onView={setViewExercise}
              />
            )}

            {tab === 'Overview' && (
              <>
                <div className="dashboard-grid">
                  <section className="workout-card">
                    <div className="hero-orbits" aria-hidden="true">
                      <div />
                      <div />
                      <div />
                      <Dumbbell />
                    </div>
                    <div className="hero-top">
                      <span className="pill">
                        <span />{' '}
                        {selected !== null
                          ? 'SELECTED SESSION'
                          : scheduled === 'Rest'
                            ? 'RECOVERY DAY · OPTIONAL SESSION'
                            : 'TODAY’S WORKOUT'}
                      </span>
                      <span className="session-number">
                        {String(workoutIndex + 1).padStart(2, '0')} / 07
                      </span>
                    </div>
                    <div className="hero-content">
                      <div className="hero-kicker">{program.name}</div>
                      <h2>
                        {workout}
                        <br />
                        <span>{workout === 'Upper' || workout === 'Lower' ? 'body.' : 'day.'}</span>
                      </h2>
                      <p>{program.description}</p>
                      <div className="hero-meta">
                        <span>
                          <Dumbbell size={15} />
                          {workoutExercises.length} exercises
                        </span>
                        <span>
                          <Target size={15} />
                          {settings.skipWarmups
                            ? `${workoutExercises.length * 3} sets`
                            : `3 warm-ups + ${workoutExercises.length * 3} sets`}
                        </span>
                      </div>
                      <div className="hero-cta-row">
                        <button
                          className="primary"
                          disabled={!canEdit}
                          onClick={quickStartHero}
                        >
                          {data.draft ? `Resume ${data.draft.name}` : 'Start today’s workout'}
                          <ArrowRight size={19} />
                        </button>
                        <button
                          type="button"
                          className="freestyle-hero-btn"
                          disabled={!canEdit}
                          onClick={() => setFreestyleOpen(true)}
                        >
                          <Plus size={15} /> Freestyle workout
                        </button>
                      </div>
                      <button
                        className="hero-all-exercises"
                        disabled={!canEdit}
                        onClick={() => openRoutineCustomization('single')}
                      >
                        Customize or swap exercises <ChevronRight size={15} />
                      </button>
                    </div>
                    <div className="hero-footer">
                      <span>
                        <span className="live-dot" />
                        {last ? `Last session · ${last.date}` : 'Your next personal best starts here'}
                      </span>
                      <span>LET’S GO ↗</span>
                    </div>
                  </section>

                  <section className="steps-card">
                    <div className="card-top">
                      <span>
                        <Footprints size={18} />
                        Daily movement
                      </span>
                      <button
                        className="icon-button"
                        aria-label="Log steps"
                        disabled={!canEdit}
                        onClick={() => {
                          setStepDate(today);
                          setStepInput(String(steps));
                          setStepsOpen(true);
                        }}
                      >
                        <Plus size={20} />
                      </button>
                    </div>
                    <div
                      className="step-ring"
                      style={{ '--progress': `${Math.min(steps / stepGoal, 1) * 360}deg` } as React.CSSProperties}
                    >
                      <div>
                        <Footprints size={25} />
                        <strong>{steps.toLocaleString()}</strong>
                        <span>of {stepGoal.toLocaleString()} steps</span>
                      </div>
                    </div>
                    <div className="steps-caption">
                      <span className="live-dot" />
                      {steps >= stepGoal
                        ? 'Daily goal. Done and dusted.'
                        : 'A little movement goes a long way.'}
                    </div>
                    <div className="mini-bars">
                      {chart.map((d, i) => (
                        <div key={i}>
                          <span style={{ height: `${Math.max(4, Math.min(d.steps / stepGoal, 1) * 38)}px` }} />
                          <small>{d.day.charAt(0)}</small>
                        </div>
                      ))}
                    </div>
                    <p className="manual-note">Manual or imported · Tap + to update</p>
                  </section>
                </div>

                <section className="stats-row">
                  <Stat
                    icon={<Dumbbell />}
                    label="WORKOUTS THIS WEEK"
                    value={`${weekSessions}`}
                    suffix={`/ ${program.days.filter(Boolean).length}`}
                    note={weekSessions ? 'Keep the momentum going' : 'A fresh week of possibilities'}
                  />
                  <Stat
                    icon={<Flame />}
                    label="WEEKLY STREAK"
                    value={`${weeklyStreak}`}
                    suffix={weeklyStreak === 1 ? 'week' : 'weeks'}
                    note="Rest-day safe consistency"
                  />
                  <Stat
                    icon={<TrendingUp />}
                    label="TOTAL VOLUME"
                    value={formatVolumeNumber(totalVolume, unit)}
                    suffix={unit}
                    note={`${unlockedAchievements}/${tieredAchievements.length} milestones`}
                  />
                </section>

                {showBackupNudge && !blocked && (
                  <button
                    type="button"
                    className="backup-nudge-card"
                    onClick={exportData}
                  >
                    <span className="backup-nudge-icon">
                      <ShieldCheck size={18} />
                    </span>
                    <div className="backup-nudge-body">
                      <strong>Protect your training history</strong>
                      <small>
                        {data.lastBackupAt
                          ? `Last backup ${data.lastBackupAt}. Click to export a fresh JSON copy.`
                          : `${data.sessions.length} workouts stored in this browser. Export a 2-second backup.`}
                      </small>
                    </div>
                    <ArrowDownToLine size={16} color="#c5f467" />
                  </button>
                )}
              </>
            )}

            {tab === 'Training' && (
              <>
                <section className="active-program panel">
                  <div>
                    <span className="eyebrow">YOUR TRAINING PLAN</span>
                    <h3>{program.name}</h3>
                    <p>
                      {program.days.filter(Boolean).length} training days ·{' '}
                      {7 - program.days.filter(Boolean).length} recovery days
                    </p>
                    {cycleStatus && (
                      <div className={`cycle-banner ${cycleStatus.isDeload ? 'deload' : ''}`}>
                        <strong>
                          WEEK {cycleStatus.currentWeek} OF {cycleStatus.totalWeeks} ·{' '}
                          {cycleStatus.phase.toUpperCase()}
                        </strong>
                        <span>{cycleStatus.guidance}</span>
                      </div>
                    )}
                  </div>
                  <div className="training-plan-actions">
                    <button
                      type="button"
                      className="freestyle-hero-btn"
                      disabled={!canEdit}
                      onClick={() => setFreestyleOpen(true)}
                    >
                      <Plus size={15} /> Freestyle
                    </button>
                    <button
                      className="secondary"
                      disabled={!canEdit}
                      onClick={() => setPlanOpen(true)}
                    >
                      Change split <SlidersHorizontal size={17} />
                    </button>
                  </div>
                </section>

                <section className="week-strip" aria-label="Weekly workout plan">
                  {schedule.map((name, i) => {
                    const date = new Date(weekStart);
                    date.setDate(date.getDate() + i);
                    const completed = data.sessions.some(s => s.date === dateKey(date));
                    return (
                      <button
                        key={i}
                        className={`day ${i === dayIndex ? 'today' : ''} ${workoutIndex === i && name !== 'Rest' ? 'chosen' : ''}`}
                        onClick={() => {
                          if (name !== 'Rest') setSelected(i);
                        }}
                        disabled={name === 'Rest'}
                      >
                        <span className="day-top">
                          {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'][i]}
                          {i === dayIndex && <span className="today-label">TODAY</span>}
                        </span>
                        <div className="day-date">
                          {date.getDate()}
                          <span>
                            {completed ? <Check size={17} /> : name === 'Rest' ? '—' : <Dumbbell size={17} />}
                          </span>
                        </div>
                        <span className="day-name">{name === 'Rest' ? 'Recovery' : name}</span>
                      </button>
                    );
                  })}
                </section>

                <WorkoutSelection
                  key={`${program.id}:${workoutIndex}:${today}`}
                  name={workout}
                  initialExercises={workoutExercises}
                  days={program.days}
                  activeDay={workoutIndex}
                  ready={canEdit}
                  draft={data.draft}
                  onDayChange={setSelected}
                  onProceed={proceedWorkout}
                  onResume={resumeWorkout}
                  onView={setViewExercise}
                />

                <div className="premium-visual-grid">
                  <MuscleHeatmapCard sessions={data.sessions} muscleLookup={muscleLookup} />
                  <ConsistencyHeatmap sessions={data.sessions} stepsByDate={data.steps} stepGoal={stepGoal} />
                </div>
              </>
            )}

            {tab === 'Activity' && (
              <>
                <AppleHealth health={data.health} ready={canEdit} onImport={importHealth} />
                <div className="premium-visual-grid" style={{ marginTop: 22 }}>
                  <ConsistencyHeatmap sessions={data.sessions} stepsByDate={data.steps} stepGoal={stepGoal} />
                  <BodyWeightCard
                    entries={data.bodyWeightLog ?? []}
                    profileWeightKg={data.profile?.weightKg}
                    unit={unit}
                    canEdit={canEdit}
                    onLog={logBodyWeight}
                    onDelete={deleteBodyWeight}
                  />
                </div>
              </>
            )}

            {(tab === 'Activity' || tab === 'Training') && (
              <div className="bottom-grid" style={{ marginTop: 22 }}>
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <h3>{tab === 'Activity' ? 'Steps over time' : 'The work adds up.'}</h3>
                      <p>
                        {tab === 'Activity'
                          ? 'Daily steps · manual entries & imports'
                          : `Training volume (${unit}) · last 7 days`}
                      </p>
                    </div>
                    <span className="tag">THIS WEEK</span>
                  </div>
                  <div className="chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chart} margin={{ top: 12, right: 12, left: -22, bottom: 0 }}>
                        <defs>
                          <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#c5f467" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#c5f467" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#2a2d2a" vertical={false} strokeDasharray="3 5" />
                        <XAxis
                          dataKey="day"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#92958d', fontSize: 11 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: '#92958d', fontSize: 10 }}
                        />
                        <Tooltip
                          contentStyle={{
                            background: '#242822',
                            border: '1px solid #454d3e',
                            borderRadius: 10,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey={tab === 'Activity' ? 'steps' : 'volume'}
                          name={tab === 'Activity' ? 'Steps' : `Volume (${unit})`}
                          stroke="#c5f467"
                          fill="url(#chartFill)"
                          strokeWidth={2}
                          isAnimationActive={!reduceMotion}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  {data.sessions.length === 0 && tab !== 'Activity' && (
                    <p className="chart-note">
                      Your story starts with one workout. Log it to see your progress.
                    </p>
                  )}
                  {tab === 'Activity' && (
                    <button
                      className="text-button"
                      disabled={!canEdit}
                      onClick={() => {
                        setStepDate(today);
                        setStepInput(String(steps));
                        setStepsOpen(true);
                      }}
                    >
                      Log daily steps <Plus size={16} />
                    </button>
                  )}
                </section>

                <section className="panel recent">
                  <div className="section-heading">
                    <div>
                      <h3>Recent sessions</h3>
                      <p>Inspect, edit, or share any workout in 3D.</p>
                    </div>
                    <Activity size={19} />
                  </div>
                  {data.sessions.length ? (
                    [...data.sessions]
                      .reverse()
                      .slice(0, tab === 'Training' ? 20 : 3)
                      .map(s => {
                        const prior = data.sessions.filter(p => p.id !== s.id && p.date <= s.date);
                        return (
                          <details key={s.id} className="session">
                            <summary>
                              <span className="session-icon">
                                <Dumbbell size={18} />
                              </span>
                              <span>
                                <b>{s.name}</b>
                                <small>
                                  {s.date} · {s.exercises.length} exercises
                                  {s.durationMinutes ? ` · ${s.durationMinutes}m` : ''}
                                </small>
                              </span>
                              <span className="session-volume">{formatVolume(volume(s), unit)}</span>
                            </summary>
                            <div className="session-details">
                              {s.note && <p className="session-note-quote">“{s.note}”</p>}
                              {s.exercises.map(e => (
                                <p key={e.name}>
                                  <button
                                    className="history-exercise"
                                    onClick={() => setViewExercise(e.name)}
                                  >
                                    {e.name} <ChevronRight size={13} />
                                  </button>
                                  <br />
                                  {e.sets
                                    .map(
                                      st =>
                                        `${formatWeight(st.weight, unit)} × ${st.reps}${
                                          st.tag === 'drop' ? ' (D)' : st.tag === 'failure' ? ' (F)' : ''
                                        }`
                                    )
                                    .join(' · ')}
                                  {e.note && <span className="session-ex-note"> · Note: {e.note}</span>}
                                </p>
                              ))}
                              <div className="session-card-actions">
                                <button
                                  type="button"
                                  className="rest-mini-btn"
                                  disabled={!canEdit}
                                  onClick={() => setEditingSession(s)}
                                >
                                  <Pencil size={13} /> Edit / Delete
                                </button>
                                <button
                                  type="button"
                                  className="rest-mini-btn lime"
                                  onClick={() =>
                                    setShareTarget({ session: s, prs: detectSessionPRs(s, prior) })
                                  }
                                >
                                  <Share2 size={13} /> Share 3D Card
                                </button>
                              </div>
                            </div>
                          </details>
                        );
                      })
                  ) : (
                    <div className="empty-history">
                      <div>
                        <Dumbbell size={25} />
                      </div>
                      <h4>A clean slate. A strong start.</h4>
                      <p>
                        Your completed workouts will live here.
                        <br />
                        Let’s make the first one count.
                      </p>
                      <button
                        className="text-button"
                        disabled={!canEdit}
                        onClick={quickStartHero}
                      >
                        Start your first workout <ArrowRight size={16} />
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === 'Achievements' && (
              <>
                <div style={{ marginBottom: 22 }}>
                  <ConsistencyHeatmap
                    sessions={data.sessions}
                    stepsByDate={data.steps}
                    stepGoal={stepGoal}
                  />
                </div>
                {prWall.length > 0 && (
                  <section className="panel" style={{ marginBottom: 22 }}>
                    <div className="section-heading">
                      <div>
                        <h3>Personal records & Est. 1RM</h3>
                        <p>Top lifts ranked by Epley estimated 1-rep max.</p>
                      </div>
                      <Trophy size={19} color="#c5f467" />
                    </div>
                    <div className="pr-wall-grid">
                      {prWall.slice(0, 12).map(rec => (
                        <button
                          type="button"
                          key={rec.name}
                          className="pr-wall-item"
                          onClick={() => setViewExercise(rec.name)}
                        >
                          <div>
                            <b>{rec.name}</b>
                            <small>
                              Best: {formatWeight(rec.bestWeightKg, unit)} × {rec.bestWeightReps} ·{' '}
                              {rec.bestWeightDate}
                            </small>
                          </div>
                          <span className="pr-1rm-pill">
                            <strong>{formatWeight(rec.best1RMKg, unit)}</strong>
                            <small>EST 1RM</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}

            {(tab === 'Achievements' || tab === 'Overview') && (
              <>
                <button
                  type="button"
                  className="weekly-recap-banner"
                  onClick={() => setRecapOpen(true)}
                >
                  <span className="recap-icon-box">
                    <Sparkles size={20} />
                  </span>
                  <div className="recap-banner-text">
                    <span className="eyebrow">WEEKLY WRAPPED · {weeklyRecap.rangeLabel.toUpperCase()}</span>
                    <strong>Open your 3D Weekly Recap Card</strong>
                    <small>
                      {weeklyRecap.workoutsCount} workout{weeklyRecap.workoutsCount === 1 ? '' : 's'} ·{' '}
                      {formatVolume(weeklyRecap.volumeKg, unit)} · {weeklyRecap.totalSteps.toLocaleString()} steps
                    </small>
                  </div>
                  <ChevronRight size={18} color="#c5f467" />
                </button>

                <section className="achievement-section">
                  <div className="section-heading">
                    <h3>Tiered milestones</h3>
                    {tab !== 'Achievements' && (
                      <button className="text-button" onClick={() => setTab('Achievements')}>
                        All {tieredAchievements.length} achievements <ArrowRight size={16} />
                      </button>
                    )}
                  </div>
                  <div className="badge-grid">
                    {(tab === 'Achievements' ? tieredAchievements : tieredAchievements.slice(0, 4)).map(a => {
                      const earned = a.tierIndex > 0;
                      const accent = tierColors[a.tier];
                      const isTonnage = a.id === 'tonnage-club';
                      const curStr = isTonnage
                        ? Math.round(kgToDisplay(a.current, unit)).toLocaleString()
                        : a.current.toLocaleString();
                      const nextStr = isTonnage
                        ? Math.round(kgToDisplay(a.nextTarget, unit)).toLocaleString()
                        : a.nextTarget.toLocaleString();
                      const unitStr = isTonnage ? unit : a.unit;
                      const Icon =
                        a.id === 'iron-habit'
                          ? Zap
                          : a.id === 'daily-stride' || a.id === 'consistent-mover'
                            ? Footprints
                            : a.id === 'weekly-warrior' || a.id === 'complete-athlete'
                              ? Flame
                              : a.id === 'pr-hunter'
                                ? Award
                                : Trophy;
                      return (
                        <div
                          key={a.id}
                          className={`badge tiered-badge ${earned ? 'earned' : ''}`}
                          style={earned ? { borderColor: `${accent}66` } : undefined}
                        >
                          <div className="tiered-badge-top">
                            <div className="badge-icon" style={{ color: earned ? accent : undefined }}>
                              <Icon size={22} />
                            </div>
                            <span
                              className="tier-pill"
                              style={{ color: accent, borderColor: `${accent}66`, background: `${accent}18` }}
                            >
                              {a.tier.toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <h4>{a.name}</h4>
                            <p>{a.detail}</p>
                          </div>
                          <div className="tier-progress-track">
                            <div
                              className="tier-progress-fill"
                              style={{
                                width: `${Math.max(4, Math.round(a.progress * 100))}%`,
                                background: accent,
                              }}
                            />
                          </div>
                          <span className="tier-progress-label">
                            {curStr} / {nextStr} {unitStr}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {tab === 'Training' && (
              <section className="panel transfer-panel" style={{ marginTop: 22 }}>
                <DataTransfer data={data} onRestore={restoreBackup} onExport={exportData} />
              </section>
            )}

            <footer>
              <span className="footer-brand">form®</span>
              <span>Built by you. One rep at a time. · Created by Mukesh Kannan for free</span>
              <span className="footer-right">ALL PROGRESS IS PERSONAL ↗</span>
            </footer>
          </motion.div>
        </main>

        {undoToast && (
          <div className="undo-toast" role="status" aria-live="polite">
            <span>{undoToast.label}</span>
            <button
              type="button"
              className="undo-toast-btn"
              onClick={() => {
                undoToast.onUndo();
                setUndoToast(null);
              }}
            >
              <RotateCcw size={13} /> Undo
            </button>
          </div>
        )}

        <nav className="mobile-nav" aria-label="Main navigation">
          {tabs.map(t => (
            <button
              key={t.name}
              className={tab === t.name ? 'active' : ''}
              aria-current={tab === t.name ? 'page' : undefined}
              onClick={() => setTab(t.name)}
            >
              {tab === t.name && (
                <motion.span
                  className="tab-highlight"
                  layoutId="mobile-active-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <t.icon size={20} />
              <span>{t.name}</span>
            </button>
          ))}
        </nav>

        {planOpen && (
          <Sheet title="Training splits" wide onClose={() => setPlanOpen(false)}>
            <ProgramSetup
              data={data}
              onSave={savePreferences}
              onRestore={restoreBackup}
              onEditProfile={() => setProfileOpen(true)}
              onClose={() => setPlanOpen(false)}
            />
          </Sheet>
        )}

        {profileOpen && (
          <Sheet title="Your profile" onClose={() => setProfileOpen(false)}>
            <ProfileEditor profile={data.profile} defaultWeightUnit={unit} onSave={saveProfile} />
          </Sheet>
        )}

        {backupOpen && (
          <Sheet title="Backup and transfer" onClose={() => setBackupOpen(false)}>
            <DataTransfer
              data={data}
              onRestore={restoreBackup}
              onExport={exportData}
              protectedRaw={protectedRaw}
            />
          </Sheet>
        )}

        {settingsOpen && (
          <SettingsModal
            settings={settings}
            onSave={saveSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {customExerciseOpen && (
          <CustomExerciseModal
            existingCustom={customExercises}
            onCreate={addCustomExercise}
            onClose={() => setCustomExerciseOpen(false)}
          />
        )}

        {freestyleOpen && (
          <FreestyleWorkoutModal
            customExercises={customExercises}
            onViewExercise={setViewExercise}
            onStart={startFreestyleWorkout}
            onClose={() => setFreestyleOpen(false)}
          />
        )}

        {editingSession && (
          <SessionEditorModal
            session={editingSession}
            unit={unit}
            onSave={saveEditedSession}
            onDelete={deleteSession}
            onClose={() => setEditingSession(null)}
          />
        )}

        {viewExercise && (
          <ExerciseDetails
            name={viewExercise}
            sessions={data.sessions}
            customExercises={customExercises}
            unit={unit}
            onDeleteCustom={canEdit ? deleteCustomExercise : undefined}
            onClose={() => setViewExercise(null)}
          />
        )}

        <AnimatePresence>
          {logging && data.draft && (
            <motion.div
              className="modal-backdrop session-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <WorkoutSession
                draft={data.draft}
                sessions={data.sessions}
                customExercises={customExercises}
                settings={settings}
                exerciseNotes={data.exerciseNotes}
                userName={data.profile?.name}
                initialView={sessionView}
                onChange={draft => update({ ...data, draft }, { defer: true })}
                onClose={() => setLogging(false)}
                onFinish={finish}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {stepsOpen && (
          <div className="modal-backdrop" onClick={() => setStepsOpen(false)}>
            <form
              className="modal small-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="steps-title"
              onClick={e => e.stopPropagation()}
              onSubmit={e => {
                e.preventDefault();
                const n = Number(stepInput);
                if (
                  blocked ||
                  !validDay(stepDate) ||
                  stepDate > dateKey() ||
                  !Number.isInteger(n) ||
                  n < 0 ||
                  n > 100000
                ) {
                  return;
                }
                update({ ...data, steps: { ...data.steps, [stepDate]: n } });
                setStepsOpen(false);
              }}
            >
              <div className="modal-header">
                <h2 id="steps-title">Every step counts.</h2>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close steps"
                  onClick={() => setStepsOpen(false)}
                >
                  <X />
                </button>
              </div>
              <p className="muted">
                Enter the total from your phone or watch. This replaces the total for the selected day.
              </p>
              <label>
                Date
                <input
                  type="date"
                  max={today}
                  required
                  value={stepDate}
                  onChange={e => {
                    setStepDate(e.target.value);
                    setStepInput(String(data.steps[e.target.value] ?? 0));
                  }}
                />
              </label>
              <label>
                Daily steps
                <input
                  autoFocus
                  type="number"
                  inputMode="numeric"
                  required
                  min="0"
                  max="100000"
                  step="1"
                  value={stepInput}
                  onChange={e => setStepInput(e.target.value)}
                />
              </label>
              <button className="primary">
                Save steps <Check size={18} />
              </button>
            </form>
          </div>
        )}

        {celebrationState && (
          <div className="modal-backdrop" onClick={() => setCelebrationState(null)}>
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="celebration-title"
              className="modal small-modal celebration"
              onClick={e => e.stopPropagation()}
              initial={{ scale: reduceMotion ? 1 : 0.82, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            >
              <div className="celebration-icon">
                <Trophy size={48} />
              </div>
              <div className="eyebrow">YOU SHOWED UP. YOU DID THE WORK.</div>
              <h2 id="celebration-title">Stronger than yesterday.</h2>
              {data.profile && <p className="personal-celebration">Nice work, {data.profile.name}.</p>}
              <p>
                Workout saved. That’s {data.sessions.length} session
                {data.sessions.length === 1 ? '' : 's'} of investing in yourself.
              </p>
              {celebrationState.prs.length > 0 && (
                <div className="celebration-prs">
                  <strong>
                    <Trophy size={14} /> {celebrationState.prs.length} New Personal Record
                    {celebrationState.prs.length === 1 ? '' : 's'}!
                  </strong>
                  {celebrationState.prs.slice(0, 3).map(pr => (
                    <span key={`${pr.exercise}-${pr.kind}`}>
                      {pr.exercise}: {formatWeight(pr.valueKg, unit)}
                    </span>
                  ))}
                </div>
              )}
              <div className="celebration-actions">
                <button
                  type="button"
                  className="secondary full-width"
                  onClick={() => {
                    const target = celebrationState;
                    setCelebrationState(null);
                    setShareTarget(target);
                  }}
                >
                  <Share2 size={16} /> Share 3D Workout Card
                </button>
                <button
                  autoFocus
                  className="primary full-width"
                  onClick={() => setCelebrationState(null)}
                >
                  Keep the good energy <ArrowRight size={18} />
                </button>
              </div>
            </motion.section>
          </div>
        )}

        {shareTarget && (
          <ShareWorkoutCard3D
            session={shareTarget.session}
            prs={shareTarget.prs}
            userName={data.profile?.name}
            unit={unit}
            onClose={() => setShareTarget(null)}
          />
        )}

        {recapOpen && (
          <WeeklyRecapCard3D
            recap={weeklyRecap}
            userName={data.profile?.name}
            unit={unit}
            onClose={() => setRecapOpen(false)}
          />
        )}

        {incomingSplit && (
          <Sheet
            title="Import shared training split"
            onClose={() => {
              setIncomingSplit(null);
              if (typeof window !== 'undefined' && window.location.hash.includes('split=')) {
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
              }
            }}
          >
            <div className="premium-stack">
              <div className="eyebrow">SHARED VIA LINK · ZERO ACCOUNT</div>
              <h2 className="premium-h2">{incomingSplit.program.name}</h2>
              <p className="feature-muted">{incomingSplit.program.description}</p>
              <div className="shared-days-list">
                {incomingSplit.program.days.map((d, i) =>
                  d ? (
                    <div key={i} className="bw-row">
                      <span>{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]} · {d.name}</span>
                      <strong>{d.exercises.length} exercises</strong>
                    </div>
                  ) : null
                )}
              </div>
              {incomingSplit.customExercises.length > 0 && (
                <p className="feature-muted">
                  Includes {incomingSplit.customExercises.length} custom exercise
                  {incomingSplit.customExercises.length === 1 ? '' : 's'}.
                </p>
              )}
              <button type="button" className="primary full-width" onClick={acceptIncomingSplit}>
                Import &amp; use this split <Check size={17} />
              </button>
            </div>
          </Sheet>
        )}
      </div>
    </MotionConfig>
  );
}

function Stat({
  icon,
  label,
  value,
  suffix,
  note,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  suffix: string;
  note: string;
}) {
  return (
    <div className="stat">
      <div className="stat-label">
        {label}
        {icon}
      </div>
      <strong>
        {value}
        <span>{suffix}</span>
      </strong>
      <small>{note}</small>
    </div>
  );
}
