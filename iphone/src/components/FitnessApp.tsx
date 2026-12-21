import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  Flame,
  Footprints,
  LayoutDashboard,
  RefreshCw,
  SlidersHorizontal,
  Target,
  Trophy,
  UserRound,
  Zap,
} from 'lucide-react-native';
import { useLocalStore } from '../hooks/useLocalStore';
import { useNativeSteps } from '../hooks/useNativeSteps';
import { serializeBackup } from '../lib/backup';
import { generateId } from '../lib/id';
import { shareJsonFile, triggerHaptic } from '../lib/native-files';
import { mergeSensorSteps } from '../lib/native-steps';
import type { Profile } from '../lib/profile';
import { activeProgram, type Preferences } from '../lib/programs';
import { dateKey, plans, volume, weeklyExercises } from '../lib/training';
import { createSelectedDraft } from '../lib/workout-selection';
import CelebrationModal from './CelebrationModal';
import { MiniStepBars, StepRing, TrendAreaChart } from './Charts';
import DataTransfer from './DataTransfer';
import { ExerciseDetails, ExerciseGallery } from './ExerciseLibrary';
import NativeActivityCard from './NativeActivityCard';
import ProfileEditor from './ProfileEditor';
import ProgramSetup from './ProgramSetup';
import SheetModal from './SheetModal';
import WorkoutSelection from './WorkoutSelection';
import WorkoutSession from './WorkoutSession';
import { colors } from '../theme';

const tabs = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Training', icon: Dumbbell },
  { name: 'Activity', icon: Footprints },
  { name: 'Achievements', icon: Trophy },
  { name: 'Library', icon: BookOpen },
] as const;

type TabName = (typeof tabs)[number]['name'];

export default function FitnessApp() {
  const insets = useSafeAreaInsets();
  const { data, update, updateWith, restore, reload, ready, error, saving, blocked, protectedRaw } = useLocalStore();

  const [tab, setTab] = useState<TabName>('Overview');
  const [profileOpen, setProfileOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [viewExercise, setViewExercise] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [logging, setLogging] = useState(false);
  const [sessionView, setSessionView] = useState<'single' | 'all'>('single');
  const [celebrate, setCelebrate] = useState(false);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  const handleStepsSynced = useCallback(
    (incoming: Record<string, number>) => {
      updateWith(
        prev => {
          const { steps, changed } = mergeSensorSteps(prev.steps, incoming);
          return changed ? { ...prev, steps } : null;
        },
        { defer: true }
      );
    },
    [updateWith]
  );

  const today = dateKey(now);
  const steps = data.steps[today] ?? 0;

  const stepSensor = useNativeSteps({
    enabled: ready && !blocked,
    todaySavedSteps: steps,
    onSync: handleStepsSynced,
  });

  const mainScrollRef = useRef<ScrollView>(null);
  const selectionY = useRef<number>(0);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 30000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (blocked) {
      setLogging(false);
      setCelebrate(false);
    }
  }, [blocked]);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [tab, data.preferences?.programId]);

  const dayIndex = (now.getDay() + 6) % 7;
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
    program.id === 'hybrid' && Object.prototype.hasOwnProperty.call(plans, workout)
      ? weeklyExercises(workout, now)
      : workoutDay.exercises;
  const canEdit = ready && !blocked;

  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - dayIndex);
  weekStart.setHours(0, 0, 0, 0);
  const weekStartKey = dateKey(weekStart);

  const weekSessions = data.sessions.filter(s => s.date >= weekStartKey && s.date <= today).length;
  const totalVolume = data.sessions.reduce((n, s) => n + volume(s), 0);
  const last = [...data.sessions].reverse().find(s => s.name === workout);

  const chart = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - 6 + i);
    const key = dateKey(d);
    return {
      day: d.toLocaleDateString('en', { weekday: 'short' }),
      volume: data.sessions.filter(s => s.date === key).reduce((n, s) => n + volume(s), 0),
      steps: data.steps[key] ?? 0,
    };
  });

  const weekStepsTotal = chart.reduce((sum, d) => sum + d.steps, 0);

  const badges = [
    { name: 'First rep', detail: 'Complete your first workout', icon: Zap, earned: data.sessions.length >= 1 },
    {
      name: 'In your stride',
      detail: 'Reach 10,000 steps in a day',
      icon: Footprints,
      earned: Object.values(data.steps).some(s => s >= 10000),
    },
    { name: 'Consistency club', detail: 'Complete 5 workouts', icon: Flame, earned: data.sessions.length >= 5 },
    { name: 'Heavy hitter', detail: 'Lift 10,000 kg total volume', icon: Trophy, earned: totalVolume >= 10000 },
  ];

  function scrollToSelection(view: 'single' | 'all' = 'single') {
    setSessionView(view);
    if (tab !== 'Overview' && tab !== 'Training') {
      setTab('Overview');
    } else if (selectionY.current > 0) {
      mainScrollRef.current?.scrollTo({ y: Math.max(0, selectionY.current - 12), animated: true });
    }
  }

  function proceedWorkout(exercises: string[]) {
    if (blocked) return;
    update({
      ...data,
      draft: createSelectedDraft(workout, exercises, data.sessions, new Date(), program.id !== 'hybrid'),
    });
    setLogging(true);
  }

  function resumeWorkout() {
    if (!blocked) setLogging(true);
  }

  function saveProfile(profile: Profile) {
    if (blocked) return;
    update({ ...data, profile });
    setProfileOpen(false);
  }

  function savePreferences(preferences: Preferences) {
    if (blocked) return;
    update({ ...data, preferences });
    setSelected(null);
    setPlanOpen(false);
  }

  async function restoreBackup(next: typeof data): Promise<boolean> {
    const ok = await restore(next);
    if (!ok) return false;
    setSelected(null);
    setLogging(false);
    setCelebrate(false);
    setViewExercise(null);
    setPlanOpen(false);
    setProfileOpen(false);
    setBackupOpen(false);
    setTab('Overview');
    return true;
  }

  async function exportData() {
    await shareJsonFile(serializeBackup(data), `form-backup-${dateKey()}.json`);
  }

  function finishWorkout() {
    if (!data.draft || blocked) return;
    const exercises = data.draft.exercises
      .map(e => ({ ...e, sets: e.sets.filter(s => s.done) }))
      .filter(e => e.sets.length);
    if (!exercises.length) return;
    const persisted = update({
      ...data,
      sessions: [
        ...data.sessions,
        {
          id: generateId(),
          date: dateKey(),
          name: data.draft.name,
          exercises,
          warmups: data.draft.warmups,
          rotation: data.draft.rotation,
        },
      ],
      draft: null,
    });
    setLogging(false);
    setCelebrate(persisted);
  }

  if (!ready) {
    return (
      <View style={styles.loadingScreen}>
        <Text style={styles.loadingBrand}>
          f<Text style={{ color: colors.lime }}>o</Text>rm<Text style={styles.brandDot}>®</Text>
        </Text>
        <Text style={styles.loadingSub}>Loading your training space…</Text>
      </View>
    );
  }

  if (!data.preferences && !blocked) {
    return (
      <View style={styles.root}>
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
        <SheetModal visible={profileOpen} title="Your profile" onClose={() => setProfileOpen(false)}>
          <ProfileEditor profile={data.profile} onSave={saveProfile} />
        </SheetModal>
        {error ? (
          <View style={styles.floatingError}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  const pageHeadingTitle =
    tab === 'Overview'
      ? 'Build your better.'
      : tab === 'Training'
        ? 'Make every rep count.'
        : tab === 'Activity'
          ? 'Find your stride.'
          : tab === 'Library'
            ? 'Know your movement.'
            : 'Earned. Never given.';

  const pageHeadingSub =
    tab === 'Overview'
      ? `${data.profile ? `${data.profile.name}, your` : 'Your'} pace. Your progress. A little stronger every day.`
      : tab === 'Training'
        ? 'A simple plan. A consistent practice. Your next chapter.'
        : tab === 'Activity'
          ? 'Every step is a step in the right direction.'
          : tab === 'Library'
            ? 'Explore the gallery. Learn the technique. Follow your progress.'
            : 'Celebrate the small wins that build something bigger.';

  return (
    <View style={styles.root}>
      {/* Sticky Top Header */}
      <View style={[styles.topbar, { paddingTop: Math.max(insets.top, 10) }]}>
        <View style={styles.brandRow}>
          <Text style={styles.brand}>
            f<Text style={{ color: colors.lime }}>o</Text>rm
            <Text style={styles.brandSup}>®</Text>
          </Text>
        </View>
        <View style={styles.topbarActions}>
          <Pressable
            style={styles.iconBtn}
            accessibilityLabel="Backup and transfer data"
            onPress={() => setBackupOpen(true)}
          >
            <ArrowDownToLine size={18} color={colors.text} />
          </Pressable>
          <Pressable
            style={[styles.iconBtn, blocked && styles.disabled]}
            disabled={blocked}
            accessibilityLabel="Change training split"
            onPress={() => setPlanOpen(true)}
          >
            <SlidersHorizontal size={18} color={colors.text} />
          </Pressable>
          <Pressable
            style={[styles.iconBtn, !canEdit && styles.disabled]}
            disabled={!canEdit}
            accessibilityLabel="Your profile"
            onPress={() => setProfileOpen(true)}
          >
            <UserRound size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={mainScrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          styles.mainContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 104 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Heading */}
        <View style={styles.pageHeading}>
          <View style={styles.eyebrowRow}>
            <View style={styles.liveDot} />
            <Text style={styles.eyebrow}>
              {data.profile ? `GOOD TO SEE YOU, ${data.profile.name.toUpperCase()}` : 'THE ONLY WAY IS FORWARD'}
            </Text>
          </View>
          <Text style={styles.h1}>{pageHeadingTitle}</Text>
          <Text style={styles.pageSub}>{pageHeadingSub}</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {blocked ? (
          <View style={[styles.panel, styles.recoveryPanel]}>
            <Text style={styles.panelTitle}>Your records are protected.</Text>
            <Text style={styles.muted}>
              {error} Export your current work before reloading saved data.
            </Text>
            <DataTransfer data={data} onRestore={restoreBackup} protectedRaw={protectedRaw} />
            <Pressable style={styles.secondaryBtnFull} onPress={() => void reload()}>
              <Text style={styles.secondaryText}>Reload saved data</Text>
            </Pressable>
          </View>
        ) : null}

        {saving ? <Text style={styles.saveStatus}>Saving changes…</Text> : null}

        {!data.profile && !blocked && tab === 'Overview' ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Make this space yours.</Text>
            <Text style={styles.muted}>
              Add your name and any optional profile details. Your existing progress stays right here.
            </Text>
            <Pressable style={styles.secondaryBtnFull} onPress={() => setProfileOpen(true)}>
              <Text style={styles.secondaryText}>Add your profile</Text>
              <UserRound size={16} color={colors.textSoft} />
            </Pressable>
          </View>
        ) : null}

        {tab === 'Library' ? <ExerciseGallery onView={setViewExercise} /> : null}

        {tab === 'Overview' || tab === 'Training' ? (
          <>
            {/* Active Training Plan */}
            <View style={styles.panel}>
              <Text style={styles.eyebrow}>YOUR TRAINING PLAN</Text>
              <Text style={styles.planName}>{program.name}</Text>
              <Text style={styles.muted}>
                {program.days.filter(Boolean).length} training days · {7 - program.days.filter(Boolean).length} recovery
                days
              </Text>
              <Pressable
                style={[styles.secondaryBtnFull, !canEdit && styles.disabled]}
                disabled={!canEdit}
                onPress={() => setPlanOpen(true)}
              >
                <Text style={styles.secondaryText}>Change split</Text>
                <SlidersHorizontal size={16} color={colors.textSoft} />
              </Pressable>
            </View>

            {/* 7-Day Week Strip */}
            <View style={styles.weekStrip}>
              {schedule.map((dayName, i) => {
                const date = new Date(weekStart);
                date.setDate(date.getDate() + i);
                const isToday = i === dayIndex;
                const isChosen = workoutIndex === i && dayName !== 'Rest';
                const completed = data.sessions.some(s => s.date === dateKey(date));
                const isRest = dayName === 'Rest';
                return (
                  <Pressable
                    key={i}
                    disabled={isRest}
                    style={[
                      styles.dayCell,
                      isToday && styles.dayToday,
                      isChosen && styles.dayChosen,
                      isRest && styles.dayRest,
                    ]}
                    onPress={() => {
                      if (!isRest) {
                        triggerHaptic('light');
                        setSelected(i);
                      }
                    }}
                  >
                    <Text style={styles.dayTop}>{['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'][i]}</Text>
                    <Text style={[styles.dayDate, isToday && { color: colors.lime }]}>{date.getDate()}</Text>
                    <View style={styles.dayIconRow}>
                      {completed ? (
                        <Check size={14} color={colors.lime} />
                      ) : isRest ? (
                        <Text style={styles.restDash}>—</Text>
                      ) : (
                        <Dumbbell size={13} color={isChosen ? colors.lime : '#647053'} />
                      )}
                    </View>
                    <Text
                      style={[styles.dayName, isToday && { color: colors.lime }]}
                      numberOfLines={1}
                    >
                      {isRest ? 'Rest' : dayName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Hero Workout Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTop}>
                <View style={styles.heroPill}>
                  <View style={styles.liveDot} />
                  <Text style={styles.heroPillText}>
                    {selected !== null
                      ? 'SELECTED SESSION'
                      : scheduled === 'Rest'
                        ? 'RECOVERY DAY · OPTIONAL SESSION'
                        : 'TODAY’S WORKOUT'}
                  </Text>
                </View>
                <Text style={styles.sessionNum}>{String(workoutIndex + 1).padStart(2, '0')} / 07</Text>
              </View>

              <Text style={styles.heroKicker}>{program.name.toUpperCase()}</Text>
              <Text style={styles.heroTitle}>
                {workout}
                {'\n'}
                <Text style={{ color: colors.lime }}>
                  {workout === 'Upper' || workout === 'Lower' ? 'body.' : 'day.'}
                </Text>
              </Text>
              <Text style={styles.heroDesc}>{program.description}</Text>

              <View style={styles.heroMeta}>
                <View style={styles.heroMetaItem}>
                  <Dumbbell size={14} color="#aebba2" />
                  <Text style={styles.heroMetaText}>{workoutExercises.length} exercises</Text>
                </View>
                <View style={styles.heroMetaItem}>
                  <Target size={14} color="#aebba2" />
                  <Text style={styles.heroMetaText}>3 warm-ups + {workoutExercises.length * 3} sets</Text>
                </View>
              </View>

              <Pressable
                style={[styles.heroPrimaryBtn, !canEdit && styles.disabled]}
                disabled={!canEdit}
                onPress={() => scrollToSelection('single')}
              >
                <Text style={styles.heroPrimaryText}>Review & start workout</Text>
                <ArrowRight size={19} color={colors.limeInk} />
              </Pressable>

              <Pressable
                style={styles.heroAllBtn}
                disabled={!canEdit}
                onPress={() => scrollToSelection('all')}
              >
                <Text style={styles.heroAllText}>View all exercises</Text>
                <ChevronRight size={15} color="#d8eac4" />
              </Pressable>

              <View style={styles.heroFooter}>
                <View style={styles.eyebrowRow}>
                  <View style={styles.liveDot} />
                  <Text style={styles.heroFooterText}>
                    {last ? `Last session · ${last.date}` : 'Your next personal best starts here'}
                  </Text>
                </View>
                <Text style={styles.heroFooterRight}>LET’S GO ↗</Text>
              </View>
            </View>

            {/* Daily Steps Card */}
            <View style={styles.panel}>
              <View style={styles.cardTop}>
                <View style={styles.cardTopLeft}>
                  <Footprints size={18} color="#a5b48d" />
                  <Text style={styles.cardTopTitle}>Daily movement</Text>
                </View>
                <Pressable
                  style={[styles.iconBtn, stepSensor.syncing && styles.disabled]}
                  disabled={stepSensor.syncing}
                  accessibilityLabel="Sync iPhone step count"
                  onPress={() => {
                    triggerHaptic('light');
                    void stepSensor.syncNow();
                  }}
                >
                  <RefreshCw size={17} color={colors.lime} />
                </Pressable>
              </View>

              <View style={styles.stepsBody}>
                <StepRing steps={steps} size={148} />
                <View style={styles.stepsRight}>
                  <View style={styles.stepsCaptionRow}>
                    <View style={styles.liveDot} />
                    <Text style={styles.stepsCaption}>
                      {steps >= 10000 ? 'Daily goal. Done and dusted.' : 'A little movement goes a long way.'}
                    </Text>
                  </View>
                  <MiniStepBars data={chart} />
                  <Text style={styles.manualNote}>
                    {stepSensor.status === 'tracking'
                      ? Platform.OS === 'android'
                        ? 'Auto-tracked via Android step sensor'
                        : 'Auto-tracked via iPhone Motion & Fitness'
                      : stepSensor.status === 'denied'
                        ? 'Activity access needed · see Activity card'
                        : 'Automatic on phone motion sensor'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Workout Selection & Pre-Start Review */}
            <View onLayout={e => (selectionY.current = e.nativeEvent.layout.y)}>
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
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
              <StatCard
                label="WORKOUTS THIS WEEK"
                value={String(weekSessions)}
                suffix={`/ ${program.days.filter(Boolean).length}`}
                note={weekSessions ? 'Keep going' : 'Fresh week'}
              />
              <StatCard
                label="TOTAL VOLUME"
                value={totalVolume.toLocaleString()}
                suffix="kg"
                note="Every rep counts"
              />
              <StatCard
                label="ACHIEVEMENTS"
                value={String(badges.filter(b => b.earned).length).padStart(2, '0')}
                suffix="/ 4"
                note="Milestones"
              />
            </View>
          </>
        ) : null}

        {tab === 'Overview' || tab === 'Activity' ? (
          <NativeActivityCard
            todaySteps={steps}
            stepsByDate={data.steps}
            weekStepsTotal={weekStepsTotal}
            profile={data.profile}
            status={stepSensor.status}
            syncing={stepSensor.syncing}
            lastSyncedAt={stepSensor.lastSyncedAt}
            onSyncNow={() => void stepSensor.syncNow()}
            onRequestAccess={() => void stepSensor.requestAccess()}
          />
        ) : null}

        {tab === 'Overview' || tab === 'Activity' || tab === 'Training' ? (
          <>
            {/* Trend Chart Panel */}
            <View style={styles.panel}>
              <View style={styles.sectionHeader}>
                <View style={styles.flex1}>
                  <Text style={styles.panelTitle}>
                    {tab === 'Activity' ? 'Steps over time' : 'The work adds up.'}
                  </Text>
                  <Text style={styles.muted}>
                    {tab === 'Activity'
                      ? 'Daily steps · tracked automatically on your phone'
                      : 'Training volume · last 7 days'}
                  </Text>
                </View>
                <View style={styles.weekTag}>
                  <Text style={styles.weekTagText}>THIS WEEK</Text>
                </View>
              </View>

              <TrendAreaChart
                data={chart.map(d => ({
                  label: d.day,
                  value: tab === 'Activity' ? d.steps : d.volume,
                }))}
                unit={tab === 'Activity' ? 'steps' : 'kg'}
              />

              {data.sessions.length === 0 && tab !== 'Activity' ? (
                <Text style={styles.chartNote}>
                  Your story starts with one workout. Log it to see your progress.
                </Text>
              ) : null}
            </View>

            {/* Recent Sessions */}
            <View style={styles.panel}>
              <View style={styles.sectionHeader}>
                <View style={styles.flex1}>
                  <Text style={styles.panelTitle}>Recent sessions</Text>
                  <Text style={styles.muted}>Your effort, on the record.</Text>
                </View>
                <Activity size={19} color="#859279" />
              </View>

              {data.sessions.length > 0 ? (
                <View style={styles.sessionsList}>
                  {[...data.sessions]
                    .reverse()
                    .slice(0, tab === 'Training' ? 20 : 3)
                    .map(s => {
                      const isOpen = expandedSessionId === s.id;
                      return (
                        <View key={s.id} style={styles.sessionWrap}>
                          <Pressable
                            style={styles.sessionSummary}
                            onPress={() => setExpandedSessionId(isOpen ? null : s.id)}
                          >
                            <View style={styles.sessionIcon}>
                              <Dumbbell size={17} color={colors.lime} />
                            </View>
                            <View style={styles.flex1}>
                              <Text style={styles.sessionName}>{s.name}</Text>
                              <Text style={styles.sessionMeta}>
                                {s.date} · {s.exercises.length} exercises
                              </Text>
                            </View>
                            <Text style={styles.sessionVol}>{volume(s).toLocaleString()} kg</Text>
                            {isOpen ? (
                              <ChevronUp size={15} color={colors.muted} />
                            ) : (
                              <ChevronDown size={15} color={colors.muted} />
                            )}
                          </Pressable>

                          {isOpen ? (
                            <View style={styles.sessionDetails}>
                              {s.exercises.map(e => (
                                <View key={e.name} style={styles.sessionExRow}>
                                  <Pressable
                                    style={styles.sessionExBtn}
                                    onPress={() => setViewExercise(e.name)}
                                  >
                                    <Text style={styles.sessionExName}>{e.name}</Text>
                                    <ChevronRight size={13} color={colors.lime} />
                                  </Pressable>
                                  <Text style={styles.sessionSets}>
                                    {e.sets.map(st => `${st.weight} kg × ${st.reps}`).join(' · ')}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                </View>
              ) : (
                <View style={styles.emptyHistory}>
                  <Dumbbell size={26} color="#8f9d7b" />
                  <Text style={styles.emptyTitle}>A clean slate. A strong start.</Text>
                  <Text style={styles.emptyBody}>
                    Your completed workouts will live here.{'\n'}Let’s make the first one count.
                  </Text>
                  <Pressable
                    style={styles.textBtn}
                    disabled={!canEdit}
                    onPress={() => scrollToSelection('single')}
                  >
                    <Text style={styles.textBtnLabel}>Start your first workout</Text>
                    <ArrowRight size={15} color={colors.lime} />
                  </Pressable>
                </View>
              )}
            </View>
          </>
        ) : null}

        {tab === 'Achievements' || tab === 'Overview' ? (
          <View style={styles.achievementSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.panelTitle}>Little wins. Big energy.</Text>
              {tab !== 'Achievements' ? (
                <Pressable style={styles.textBtnInline} onPress={() => setTab('Achievements')}>
                  <Text style={styles.textBtnLabel}>All achievements</Text>
                  <ArrowRight size={14} color={colors.lime} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.badgeGrid}>
              {badges.map(b => {
                const Icon = b.icon;
                return (
                  <View key={b.name} style={[styles.badgeCard, b.earned && styles.badgeEarned]}>
                    <View style={[styles.badgeIcon, b.earned && styles.badgeIconEarned]}>
                      <Icon size={22} color={b.earned ? colors.lime : '#b3b8a9'} />
                    </View>
                    <Text style={styles.badgeName}>{b.name}</Text>
                    <Text style={styles.badgeDetail}>{b.detail}</Text>
                    <Text style={[styles.badgeStatus, b.earned && { color: colors.lime }]}>
                      {b.earned ? 'UNLOCKED' : 'IN PROGRESS'}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {tab === 'Training' ? (
          <View style={styles.panel}>
            <DataTransfer data={data} onRestore={restoreBackup} onExport={exportData} protectedRaw={protectedRaw} />
          </View>
        ) : null}

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerTopRow}>
            <Text style={styles.footerBrand}>form®</Text>
            <Text style={styles.footerText}>Built by you. One rep at a time.</Text>
          </View>
          <Text style={styles.footerCredit}>Created by Mukesh Kannan for free</Text>
        </View>
      </ScrollView>

      {/* Floating Frosted Bottom Navigation */}
      <View style={[styles.mobileNav, { bottom: Math.max(insets.bottom, 10) }]}>
        {tabs.map(t => {
          const Icon = t.icon;
          const active = tab === t.name;
          return (
            <Pressable
              key={t.name}
              style={[styles.navBtn, active && styles.navBtnActive]}
              onPress={() => {
                triggerHaptic('light');
                setTab(t.name);
              }}
            >
              <Icon size={19} color={active ? colors.lime : '#b2b2ba'} />
              <Text style={[styles.navLabel, active && styles.navLabelActive]} numberOfLines={1}>
                {t.name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Sheets & Modals */}
      <SheetModal visible={planOpen} title="Training splits" onClose={() => setPlanOpen(false)}>
        <ProgramSetup
          data={data}
          onSave={savePreferences}
          onRestore={restoreBackup}
          onEditProfile={() => {
            setPlanOpen(false);
            setProfileOpen(true);
          }}
          onClose={() => setPlanOpen(false)}
        />
      </SheetModal>

      <SheetModal visible={profileOpen} title="Your profile" onClose={() => setProfileOpen(false)}>
        <ProfileEditor profile={data.profile} onSave={saveProfile} />
      </SheetModal>

      <SheetModal visible={backupOpen} title="Backup and transfer" onClose={() => setBackupOpen(false)}>
        <DataTransfer
          data={data}
          onRestore={restoreBackup}
          onExport={exportData}
          protectedRaw={protectedRaw}
        />
      </SheetModal>

      <ExerciseDetails name={viewExercise} sessions={data.sessions} onClose={() => setViewExercise(null)} />

      {data.draft ? (
        <WorkoutSession
          visible={logging}
          draft={data.draft}
          sessions={data.sessions}
          userName={data.profile?.name}
          initialView={sessionView}
          onChange={draft => update({ ...data, draft }, { defer: true })}
          onClose={() => setLogging(false)}
          onFinish={finishWorkout}
        />
      ) : null}

      <CelebrationModal
        visible={celebrate}
        userName={data.profile?.name}
        sessionCount={data.sessions.length}
        onClose={() => setCelebrate(false)}
      />
    </View>
  );
}

function StatCard({
  label,
  value,
  suffix,
  note,
}: {
  label: string;
  value: string;
  suffix: string;
  note: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel} numberOfLines={2}>
        {label}
      </Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        <Text style={styles.statSuffix}> {suffix}</Text>
      </Text>
      <Text style={styles.statNote} numberOfLines={1}>
        {note}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  loadingBrand: {
    fontSize: 46,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -3,
  },
  loadingSub: {
    color: colors.muted,
    fontSize: 14,
  },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    backgroundColor: 'rgba(22, 22, 24, 0.94)',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brand: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -2,
  },
  brandSup: {
    fontSize: 12,
    letterSpacing: 0,
    color: colors.lime,
  },
  brandDot: {
    fontSize: 14,
    letterSpacing: 0,
  },
  topbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  mainContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 16,
  },
  pageHeading: {
    gap: 6,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.lime,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.3,
    color: '#a4aa9d',
  },
  h1: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -1.4,
    lineHeight: 39,
    marginTop: 2,
  },
  pageSub: {
    fontSize: 14,
    color: colors.muted,
    lineHeight: 21,
  },
  panel: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 26,
    padding: 18,
    gap: 10,
  },
  recoveryPanel: {
    borderColor: colors.warnBorder,
  },
  panelTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.3,
  },
  planName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.4,
  },
  muted: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  saveStatus: {
    fontSize: 12,
    color: colors.muted,
  },
  secondaryBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginTop: 4,
  },
  secondaryText: {
    color: colors.textSoft,
    fontSize: 13,
    fontWeight: '600',
  },
  weekStrip: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    padding: 5,
    gap: 3,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 2,
    minHeight: 92,
    borderRadius: 15,
  },
  dayToday: {
    backgroundColor: '#2c2c2e',
  },
  dayChosen: {
    backgroundColor: 'rgba(199,250,101,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.28)',
  },
  dayRest: {
    opacity: 0.55,
  },
  dayTop: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#909789',
  },
  dayDate: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  dayIconRow: {
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restDash: {
    color: '#647053',
    fontSize: 13,
  },
  dayName: {
    fontSize: 8,
    color: '#999f91',
    fontWeight: '600',
  },
  heroCard: {
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    backgroundColor: colors.heroBg,
    padding: 22,
    gap: 10,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  heroPillText: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#d0e4b2',
  },
  sessionNum: {
    fontSize: 11,
    color: '#90a27e',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  heroKicker: {
    fontSize: 9,
    letterSpacing: 1.6,
    color: '#a7b597',
    marginTop: 8,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 48,
    fontWeight: '800',
    color: colors.text,
    lineHeight: 50,
    letterSpacing: -2.2,
  },
  heroDesc: {
    fontSize: 13,
    color: '#a9b59e',
    lineHeight: 20,
  },
  heroMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginVertical: 6,
  },
  heroMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroMetaText: {
    fontSize: 12,
    color: '#aebba2',
  },
  heroPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.lime,
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 20,
    marginTop: 6,
  },
  heroPrimaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  heroAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
  },
  heroAllText: {
    color: '#d8eac4',
    fontSize: 13,
    fontWeight: '600',
  },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(199,250,101,0.16)',
    paddingTop: 14,
    marginTop: 4,
  },
  heroFooterText: {
    fontSize: 10,
    color: '#a6b399',
  },
  heroFooterRight: {
    fontSize: 9,
    letterSpacing: 1,
    color: '#a6b399',
    fontWeight: '700',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  cardTopTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  stepsBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 6,
  },
  stepsRight: {
    flex: 1,
    gap: 10,
  },
  stepsCaptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepsCaption: {
    flex: 1,
    fontSize: 11,
    color: '#adb79f',
    lineHeight: 16,
  },
  manualNote: {
    fontSize: 9,
    color: colors.mutedDark,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 13,
    gap: 6,
  },
  statLabel: {
    fontSize: 8,
    letterSpacing: 0.4,
    color: '#9ea592',
    fontWeight: '700',
    minHeight: 22,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
  },
  statSuffix: {
    fontSize: 11,
    fontWeight: '400',
    color: '#909b82',
  },
  statNote: {
    fontSize: 9.5,
    color: '#8b967e',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  weekTag: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  weekTagText: {
    fontSize: 8,
    letterSpacing: 1,
    color: '#9ea793',
    fontWeight: '700',
  },
  chartNote: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 6,
    lineHeight: 17,
  },
  sessionsList: {
    marginTop: 4,
  },
  sessionWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 12,
  },
  sessionSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  sessionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#2a3321',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  sessionMeta: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  sessionVol: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.lime,
    fontVariant: ['tabular-nums'],
  },
  sessionDetails: {
    paddingTop: 10,
    paddingLeft: 49,
    gap: 8,
  },
  sessionExRow: {
    gap: 2,
  },
  sessionExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  sessionExName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.lime,
  },
  sessionSets: {
    fontSize: 11,
    color: colors.muted,
    lineHeight: 17,
  },
  emptyHistory: {
    alignItems: 'center',
    paddingVertical: 22,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  emptyBody: {
    fontSize: 12,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  achievementSection: {
    gap: 12,
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  badgeCard: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    padding: 16,
    gap: 8,
  },
  badgeEarned: {
    backgroundColor: '#20291b',
    borderColor: colors.limeBorder,
  },
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIconEarned: {
    backgroundColor: colors.limeSoft,
  },
  badgeName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  badgeDetail: {
    fontSize: 11,
    color: colors.muted,
    lineHeight: 16,
  },
  badgeStatus: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#7d8c6c',
    marginTop: 2,
  },
  textBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  textBtnInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  textBtnLabel: {
    color: colors.lime,
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    gap: 5,
    paddingTop: 12,
    paddingBottom: 6,
  },
  footerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  footerBrand: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -1,
    color: '#9aa18f',
  },
  footerText: {
    fontSize: 10,
    color: '#6c7565',
  },
  footerCredit: {
    fontSize: 11,
    color: '#8f9b83',
    fontWeight: '600',
  },
  mobileNav: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    backgroundColor: 'rgba(38, 38, 40, 0.94)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 6,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  navBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  navBtnActive: {
    backgroundColor: 'rgba(199,250,101,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(199,250,101,0.20)',
  },
  navLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: '#b2b2ba',
  },
  navLabelActive: {
    color: colors.lime,
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: 12,
    padding: 13,
  },
  floatingError: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    backgroundColor: colors.errorBg,
    borderRadius: 14,
    padding: 14,
  },
  errorText: {
    color: colors.errorText,
    fontSize: 12,
    lineHeight: 18,
  },
  flex1: {
    flex: 1,
  },
  disabled: {
    opacity: 0.45,
  },
});
