import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Dumbbell,
  Plus,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import {
  activeProgram,
  decodeSharedSplit,
  encodeSharedSplit,
  isProgram,
  programs,
  recommendProgram,
  type Answers,
  type Preferences,
  type Program,
  type ProgramDay,
  type ProgressionCycle,
} from '../lib/programs';
import { deepClone, generateId } from '../lib/id';
import { dateKey, type CustomExercise, type Store } from '../lib/training';
import { triggerHaptic } from '../lib/native-files';
import { ExerciseDetails, ExerciseGallery } from './ExerciseLibrary';
import DataTransfer from './DataTransfer';
import { ProfileSummary } from './ProfileEditor';
import { colors } from '../theme';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const questions = [
  {
    key: 'experience',
    title: 'Where are you starting?',
    note: 'We’ll use this to keep the weekly schedule manageable.',
    options: [
      ['new', 'New to training', 'I’m building the habit.'],
      ['some', 'Some experience', 'I train, but want more structure.'],
      ['experienced', 'Training consistently', 'I’m comfortable with a regular routine.'],
    ],
  },
  {
    key: 'days',
    title: 'How many days can you train?',
    note: 'Choose a schedule you can repeat most weeks.',
    options: [2, 3, 4, 5, 6].map(n => [String(n), `${n} days`, 'per week']),
  },
  {
    key: 'goal',
    title: 'What are you working toward?',
    note: 'Your plan stays flexible as your priorities change.',
    options: [
      ['general', 'General fitness', 'Build consistency and feel stronger.'],
      ['muscle', 'Build muscle', 'A structured routine for muscle-focused training.'],
      ['strength', 'Build strength', 'Repeat the main movements regularly.'],
    ],
  },
  {
    key: 'equipment',
    title: 'What equipment do you have?',
    note: 'The current gallery has gym, dumbbell and bodyweight movements for home sessions.',
    options: [
      ['gym', 'Full gym', 'Barbells, dumbbells and machines.'],
      ['dumbbells', 'Dumbbells & a bench', 'Keep it simple with free weights.'],
      ['bodyweight', 'Bodyweight only', 'Use floor space and an optional sturdy surface.'],
    ],
  },
] as const;

type Props = {
  data: Store;
  onSave: (preferences: Preferences, extraCustomExercises?: CustomExercise[]) => void;
  onRestore: (data: Store) => Promise<boolean>;
  onClose?: () => void;
  onEditProfile?: () => void;
  firstTime?: boolean;
};

export default function ProgramSetup({ data, onSave, onRestore, onClose, onEditProfile, firstTime = false }: Props) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'intro' | 'quiz' | 'browse' | 'custom'>(firstTime ? 'intro' : 'browse');
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>(
    data.preferences?.answers ?? { experience: 'new', days: 3, goal: 'general', equipment: 'gym' }
  );
  const [recommended, setRecommended] = useState(false);
  const [chosen, setChosen] = useState(activeProgram(data.preferences).id);
  const [expandedDay, setExpandedDay] = useState<number | null>(0);
  const [viewExercise, setViewExercise] = useState<string | null>(null);
  const [editing, setEditing] = useState<Program | undefined>();
  const [cycleWeeks, setCycleWeeks] = useState<4 | 8 | 12 | null>(data.preferences?.cycle?.weeks ?? null);
  const [cycleDeload, setCycleDeload] = useState<boolean>(data.preferences?.cycle?.deloadWeek ?? true);
  const [importOpen, setImportOpen] = useState(false);
  const [importCode, setImportCode] = useState('');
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
    triggerHaptic('success');
    const cycle = buildCycle();
    onSave({
      programId: p.id,
      customPrograms: data.preferences?.customPrograms ?? [],
      ...(recommended || data.preferences?.answers ? { answers } : {}),
      ...(cycle ? { cycle } : {}),
    });
  }

  function saveCustom(p: Program) {
    triggerHaptic('success');
    const cycle = buildCycle();
    onSave({
      programId: p.id,
      customPrograms: [...(data.preferences?.customPrograms ?? []).filter(c => c.id !== p.id), p],
      ...(recommended || data.preferences?.answers ? { answers } : {}),
      ...(cycle ? { cycle } : {}),
    });
  }

  async function shareProgramCode(p: Program) {
    try {
      const token = encodeSharedSplit(p, data.customExercises ?? []);
      await Share.share({
        message: `Try my FORM training split “${p.name}”!\n\nFORM-SPLIT:${token}`,
        title: `FORM Split · ${p.name}`,
      });
    } catch {
      // User dismissed share sheet
    }
  }

  function handleImportSplit() {
    const decoded = decodeSharedSplit(importCode, `custom-${generateId()}`);
    if (!decoded) {
      setImportError('Invalid split code or link. Paste a FORM-SPLIT code or #split link.');
      return;
    }
    triggerHaptic('success');
    setImportError('');
    setImportCode('');
    setImportOpen(false);
    const cycle = buildCycle();
    onSave(
      {
        programId: decoded.program.id,
        customPrograms: [...(data.preferences?.customPrograms ?? []), decoded.program],
        ...(recommended || data.preferences?.answers ? { answers } : {}),
        ...(cycle ? { cycle } : {}),
      },
      decoded.customExercises
    );
  }

  const content = (
    <View style={styles.root}>
      {mode === 'intro' ? (
        <View style={styles.section}>
          <View style={styles.welcomeMark}>
            <Dumbbell size={32} color={colors.lime} />
          </View>
          <Text style={styles.eyebrow}>
            {data.profile ? `WELCOME, ${data.profile.name.toUpperCase()}` : 'WELCOME TO FORM'}
          </Text>
          <Text style={styles.welcomeTitle}>
            A plan that{'\n'}
            <Text style={styles.limeText}>fits your life.</Text>
          </Text>
          <Text style={styles.muted}>
            Find your rhythm. Track every rep. Build a routine you can keep coming back to.
          </Text>

          <View style={styles.welcomeOptions}>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                setStep(0);
                setMode('quiz');
              }}
            >
              <Sparkles size={18} color={colors.limeInk} />
              <Text style={styles.primaryBtnText}>Help me choose</Text>
              <ArrowRight size={18} color={colors.limeInk} />
            </Pressable>

            <Pressable style={styles.secondaryBtn} onPress={() => setMode('browse')}>
              <CalendarDays size={18} color={colors.textSoft} />
              <Text style={styles.secondaryBtnText}>Choose my own split</Text>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>

            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                setEditing(undefined);
                setMode('custom');
              }}
            >
              <Plus size={18} color={colors.textSoft} />
              <Text style={styles.secondaryBtnText}>Build a custom split</Text>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          </View>

          <ProfileSummary profile={data.profile} />
          {onEditProfile ? (
            <Pressable style={styles.textBtn} onPress={onEditProfile}>
              <Text style={styles.textBtnLabel}>Edit my profile</Text>
            </Pressable>
          ) : null}

          <Text style={styles.smallMuted}>
            Created by Mukesh Kannan for free · Everything stays on your phone. No account needed.
          </Text>
          <View style={styles.dividerTop}>
            <DataTransfer data={data} onRestore={onRestore} />
          </View>
        </View>
      ) : mode === 'quiz' ? (
        <View style={styles.section}>
          <Pressable
            style={styles.textBtn}
            onPress={() => (step ? setStep(step - 1) : setMode(firstTime ? 'intro' : 'browse'))}
          >
            <ArrowLeft size={16} color={colors.lime} />
            <Text style={styles.textBtnLabel}>Back</Text>
          </Pressable>

          <ProfileSummary profile={data.profile} />

          <View style={styles.quizProgress}>
            {questions.map((_, i) => (
              <View key={i} style={[styles.quizBar, i <= step && styles.quizBarComplete]} />
            ))}
          </View>

          <Text style={styles.eyebrow}>A LITTLE ABOUT YOUR ROUTINE · {step + 1} / 4</Text>
          <Text style={styles.h2}>{questions[step].title}</Text>
          <Text style={styles.muted}>{questions[step].note}</Text>

          <View style={styles.quizOptions}>
            {questions[step].options.map(([value, title, note]) => {
              const key = questions[step].key as keyof Answers;
              const selected = String(answers[key]) === value;
              return (
                <Pressable
                  key={value}
                  style={[styles.quizCard, selected && styles.quizCardSelected]}
                  onPress={() => {
                    triggerHaptic('light');
                    setAnswers({
                      ...answers,
                      [key]: key === 'days' ? Number(value) : value,
                    } as Answers);
                  }}
                >
                  <View style={styles.flex1}>
                    <Text style={styles.quizCardTitle}>{title}</Text>
                    <Text style={styles.quizCardNote}>{note}</Text>
                  </View>
                  {selected ? <Check size={20} color={colors.lime} /> : <View style={styles.optionCircle} />}
                </Pressable>
              );
            })}
          </View>

          <Pressable
            style={styles.primaryBtnCenter}
            onPress={() => {
              if (step < 3) {
                setStep(step + 1);
              } else {
                setRecommended(true);
                setChosen(recommendProgram(answers, data.profile).id);
                setMode('browse');
              }
            }}
          >
            <Text style={styles.primaryBtnText}>{step === 3 ? 'See my recommended plan' : 'Continue'}</Text>
            <ArrowRight size={18} color={colors.limeInk} />
          </Pressable>
        </View>
      ) : mode === 'custom' ? (
        <CustomBuilder
          initial={editing}
          customExercises={data.customExercises ?? []}
          onBack={() => setMode('browse')}
          onSave={saveCustom}
          onView={setViewExercise}
        />
      ) : (
        <View style={styles.section}>
          <Text style={styles.eyebrow}>YOUR ROUTINE. YOUR RULES.</Text>
          <Text style={styles.h2}>Find your split.</Text>
          <Text style={styles.muted}>
            Choose a weekly rhythm. You can change it any time without losing your history or current workout.
          </Text>

          <ProfileSummary profile={data.profile} />

          <View style={styles.actionChips}>
            <Pressable
              style={styles.chipBtn}
              onPress={() => {
                setStep(0);
                setMode('quiz');
              }}
            >
              <Sparkles size={15} color={colors.lime} />
              <Text style={styles.chipText}>Help me choose</Text>
            </Pressable>
            <Pressable
              style={styles.chipBtn}
              onPress={() => {
                setEditing(undefined);
                setMode('custom');
              }}
            >
              <Plus size={15} color={colors.lime} />
              <Text style={styles.chipText}>Build my own</Text>
            </Pressable>
            <Pressable
              style={styles.chipBtn}
              onPress={() => {
                setImportError('');
                setImportOpen(v => !v);
              }}
            >
              <Download size={15} color={colors.lime} />
              <Text style={styles.chipText}>Import split</Text>
            </Pressable>
            {onEditProfile ? (
              <Pressable style={styles.textBtnInline} onPress={onEditProfile}>
                <Text style={styles.textBtnLabel}>Edit profile</Text>
              </Pressable>
            ) : null}
            {firstTime ? (
              <Pressable style={styles.textBtnInline} onPress={() => setMode('intro')}>
                <Text style={styles.textBtnLabel}>Back</Text>
              </Pressable>
            ) : null}
          </View>

          {importOpen ? (
            <View style={styles.importBox}>
              <Text style={styles.eyebrow}>IMPORT SHARED SPLIT</Text>
              <TextInput
                style={styles.input}
                placeholder="Paste FORM-SPLIT:... code or share link"
                placeholderTextColor="#6e6e75"
                value={importCode}
                onChangeText={t => {
                  setImportCode(t);
                  setImportError('');
                }}
                multiline
              />
              {importError ? <Text style={styles.errorText}>{importError}</Text> : null}
              <Pressable style={styles.primaryBtnCenter} onPress={handleImportSplit}>
                <Download size={16} color={colors.limeInk} />
                <Text style={styles.primaryBtnText}>Import & activate split</Text>
              </Pressable>
            </View>
          ) : null}

          {recommended ? (
            <View style={styles.recBox}>
              <Sparkles size={20} color={colors.lime} />
              <View style={styles.flex1}>
                <Text style={styles.recTitle}>Suggested for your routine</Text>
                {recommendation.context ? <Text style={styles.recContext}>{recommendation.context}</Text> : null}
                <Text style={styles.recReason}>{recommendation.reason}</Text>
                <Text style={styles.recSmall}>
                  Your training answers guide this starting schedule. Optional body measurements stay in your profile;
                  they do not prescribe a split. You can choose another plan.
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.programList}>
            {available.map(p => {
              const selected = chosen === p.id;
              return (
                <Pressable
                  key={p.id}
                  style={[styles.programOption, selected && styles.programOptionSelected]}
                  onPress={() => {
                    triggerHaptic('light');
                    setChosen(p.id);
                  }}
                >
                  <View style={styles.flex1}>
                    <Text style={styles.programName}>{p.name}</Text>
                    <Text style={styles.programMeta}>
                      {p.days.filter(Boolean).length} training days ·{' '}
                      {p.custom
                        ? 'Your custom split'
                        : recommended && recommendation.id === p.id
                          ? 'Suggested for you'
                          : 'Monday–Sunday'}
                    </Text>
                  </View>
                  {selected ? <Check size={19} color={colors.lime} /> : <ChevronRight size={18} color={colors.muted} />}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.previewCard}>
            <Text style={styles.eyebrow}>THE WEEK AHEAD</Text>
            <Text style={styles.previewName}>{program.name}</Text>
            <Text style={styles.muted}>{program.description}</Text>

            <View style={styles.weekList}>
              {program.days.map((d, i) => {
                const isOpen = expandedDay === i && !!d;
                return (
                  <View key={i} style={styles.weekRowWrap}>
                    <Pressable
                      style={styles.weekRow}
                      disabled={!d}
                      onPress={() => setExpandedDay(isOpen ? null : i)}
                    >
                      <Text style={styles.weekday}>{weekdays[i].slice(0, 3).toUpperCase()}</Text>
                      <Text style={styles.weekDayName}>{d?.name ?? 'Recovery'}</Text>
                      <Text style={styles.weekDayMeta}>{d ? `${d.exercises.length} exercises` : 'Rest day'}</Text>
                      {d ? (
                        isOpen ? (
                          <ChevronDown size={15} color={colors.lime} />
                        ) : (
                          <ChevronRight size={15} color={colors.muted} />
                        )
                      ) : null}
                    </Pressable>
                    {isOpen && d ? (
                      <View style={styles.previewExercises}>
                        {d.exercises.map(exName => (
                          <Pressable
                            key={exName}
                            style={styles.previewExRow}
                            onPress={() => setViewExercise(exName)}
                          >
                            <Text style={styles.previewExName}>{exName}</Text>
                            <ChevronRight size={14} color={colors.muted} />
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View style={styles.cycleBox}>
              <Text style={styles.eyebrow}>PROGRESSION & DELOAD BLOCK (OPTIONAL)</Text>
              <View style={styles.cycleChipsRow}>
                {([null, 4, 8, 12] as const).map(w => (
                  <Pressable
                    key={String(w)}
                    style={[styles.cycleChip, cycleWeeks === w && styles.cycleChipActive]}
                    onPress={() => setCycleWeeks(w)}
                  >
                    <Text style={[styles.cycleChipText, cycleWeeks === w && { color: colors.lime }]}>
                      {w === null ? 'Off' : `${w} wks`}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {cycleWeeks ? (
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Include recovery deload on Week {cycleWeeks}</Text>
                  <Switch
                    value={cycleDeload}
                    onValueChange={setCycleDeload}
                    trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
                    thumbColor={cycleDeload ? colors.lime : '#a0a0a6'}
                  />
                </View>
              ) : null}
            </View>

            <View style={styles.previewActionRow}>
              <Pressable
                style={styles.textBtn}
                onPress={() => {
                  setEditing(
                    program.custom
                      ? program
                      : { ...program, id: `custom-${generateId()}`, name: `${program.name} · Custom`, custom: true }
                  );
                  setMode('custom');
                }}
              >
                <Text style={styles.textBtnLabel}>
                  {program.custom ? 'Edit this split' : 'Customize this split'}
                </Text>
                <ArrowRight size={15} color={colors.lime} />
              </Pressable>
              <Pressable style={styles.shareSplitBtn} onPress={() => void shareProgramCode(program)}>
                <Share2 size={14} color={colors.lime} />
                <Text style={styles.textBtnLabel}>Share code</Text>
              </Pressable>
            </View>

            <Pressable style={styles.primaryBtnCenter} onPress={() => select(program)}>
              <Text style={styles.primaryBtnText}>{firstTime ? 'Use this split & start' : 'Use this split'}</Text>
              <ArrowRight size={18} color={colors.limeInk} />
            </Pressable>
          </View>

          {firstTime ? (
            <View style={styles.dividerTop}>
              <DataTransfer data={data} onRestore={onRestore} />
            </View>
          ) : null}

          {onClose ? (
            <Pressable style={styles.textBtn} onPress={onClose}>
              <Text style={styles.textBtnLabel}>Keep my current plan</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <ExerciseDetails
        name={viewExercise}
        sessions={data.sessions}
        customExercises={data.customExercises ?? []}
        onClose={() => setViewExercise(null)}
      />
    </View>
  );

  if (firstTime) {
    return (
      <ScrollView
        style={styles.onboardingRoot}
        contentContainerStyle={[
          styles.onboardingContent,
          { paddingTop: Math.max(insets.top, 20) + 16, paddingBottom: Math.max(insets.bottom, 24) + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {content}
      </ScrollView>
    );
  }

  return content;
}

function CustomBuilder({
  initial,
  customExercises = [],
  onBack,
  onSave,
  onView,
}: {
  initial?: Program;
  customExercises?: CustomExercise[];
  onBack: () => void;
  onSave: (p: Program) => void;
  onView: (name: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? 'My training split');
  const [days, setDays] = useState<(ProgramDay | null)[]>(
    initial
      ? deepClone(initial.days)
      : weekdays.map((_, i) => ([0, 2, 4].includes(i) ? { name: `Day ${i === 0 ? 1 : i === 2 ? 2 : 3}`, exercises: [] } : null))
  );
  const [active, setActive] = useState(() => {
    const idx = initial?.days.findIndex(Boolean) ?? 0;
    return idx >= 0 ? idx : 0;
  });
  const [error, setError] = useState('');

  const current = days[active];

  function updateDay(d: ProgramDay | null) {
    setDays(prev => prev.map((old, i) => (i === active ? d : old)));
    setError('');
  }

  function toggle(exercise: string) {
    if (!current) return;
    if (!current.exercises.includes(exercise) && current.exercises.length >= 12) {
      setError('Keep each session to 12 exercises or fewer.');
      return;
    }
    triggerHaptic('light');
    updateDay({
      ...current,
      exercises: current.exercises.includes(exercise)
        ? current.exercises.filter(e => e !== exercise)
        : [...current.exercises, exercise],
    });
  }

  function move(index: number, offset: number) {
    if (!current) return;
    const next = [...current.exercises];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    updateDay({ ...current, exercises: next });
  }

  function handleSave() {
    const p: Program = {
      id: initial?.id ?? `custom-${generateId()}`,
      name: name.trim(),
      description: 'Your own weekly routine, built from the FORM exercise gallery.',
      custom: true,
      days: days.map(d => (d ? { ...d, name: d.name.trim() } : null)),
    };
    if (!isProgram(p, customExercises.map(c => c.name))) {
      setError(
        'Give your split a name, choose at least one training day, and add a name and 1–12 exercises to every training day.'
      );
      return;
    }
    onSave(p);
  }

  return (
    <View style={styles.section}>
      <Pressable style={styles.textBtn} onPress={onBack}>
        <ArrowLeft size={16} color={colors.lime} />
        <Text style={styles.textBtnLabel}>Back to splits</Text>
      </Pressable>
      <Text style={styles.eyebrow}>MAKE IT YOURS</Text>
      <Text style={styles.h2}>{initial ? 'Edit your split.' : 'Build your own.'}</Text>
      <Text style={styles.muted}>
        Set training and recovery days, then pick and order movements from the gallery. Every exercise starts with three
        working sets.
      </Text>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Split name</Text>
        <TextInput
          style={styles.input}
          value={name}
          maxLength={80}
          onChangeText={setName}
          placeholder="My training split"
          placeholderTextColor="#6e6e75"
        />
      </View>

      <View style={styles.builderWeek}>
        {weekdays.map((dayName, i) => {
          const isCurrent = active === i;
          return (
            <Pressable
              key={dayName}
              style={[styles.builderDayTab, isCurrent && styles.builderDayTabActive]}
              onPress={() => setActive(i)}
            >
              <Text style={[styles.builderDayTabTitle, isCurrent && styles.limeText]}>{dayName.slice(0, 3)}</Text>
              <Text style={styles.builderDayTabSub}>{days[i] ? `${days[i]!.exercises.length}` : 'Rest'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.builderPanel}>
        <View style={styles.builderHeader}>
          <Text style={styles.builderDayHeading}>{weekdays[active]}</Text>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Training day</Text>
            <Switch
              value={current !== null}
              onValueChange={val => updateDay(val ? { name: weekdays[active], exercises: [] } : null)}
              trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
              thumbColor={current !== null ? colors.lime : '#a0a0a6'}
            />
          </View>
        </View>

        {current ? (
          <View style={styles.builderBody}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Session name</Text>
              <TextInput
                style={styles.input}
                maxLength={60}
                value={current.name}
                onChangeText={text => updateDay({ ...current, name: text })}
              />
            </View>

            {current.exercises.length > 0 ? (
              <View style={styles.chosenList}>
                {current.exercises.map((exercise, i) => (
                  <View key={exercise} style={styles.chosenRow}>
                    <Text style={styles.chosenOrder}>{String(i + 1).padStart(2, '0')}</Text>
                    <Pressable style={styles.flex1} onPress={() => onView(exercise)}>
                      <Text style={styles.chosenName}>{exercise}</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.smallIconBtn, i === 0 && styles.disabled]}
                      disabled={i === 0}
                      onPress={() => move(i, -1)}
                    >
                      <ArrowUp size={15} color={colors.text} />
                    </Pressable>
                    <Pressable
                      style={[styles.smallIconBtn, i === current.exercises.length - 1 && styles.disabled]}
                      disabled={i === current.exercises.length - 1}
                      onPress={() => move(i, 1)}
                    >
                      <ArrowDown size={15} color={colors.text} />
                    </Pressable>
                    <Pressable style={styles.smallIconBtn} onPress={() => toggle(exercise)}>
                      <Trash2 size={15} color="#ff8e72" />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <Text style={styles.galleryHeading}>Add exercises · {current.exercises.length}/12</Text>
            <ExerciseGallery
              customExercises={customExercises}
              onView={onView}
              selected={current.exercises}
              onToggle={toggle}
            />
          </View>
        ) : (
          <Text style={styles.muted}>A day to recover. Turn on “Training day” to add a session here.</Text>
        )}
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.builderSave}>
        <Text style={styles.smallMuted}>
          {days.filter(Boolean).length} training days · {days.reduce((n, d) => n + (d?.exercises.length ?? 0), 0)}{' '}
          exercises
        </Text>
        <Pressable style={styles.primaryBtnCenter} onPress={handleSave}>
          <Text style={styles.primaryBtnText}>Save & use this split</Text>
          <Check size={18} color={colors.limeInk} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  onboardingRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  onboardingContent: {
    paddingHorizontal: 20,
  },
  root: {
    gap: 14,
  },
  section: {
    gap: 12,
  },
  welcomeMark: {
    width: 64,
    height: 64,
    borderRadius: 21,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#a4aa9d',
  },
  welcomeTitle: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -2.2,
    lineHeight: 50,
    color: colors.text,
  },
  h2: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.text,
  },
  limeText: {
    color: colors.lime,
  },
  muted: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  smallMuted: {
    fontSize: 12,
    color: colors.muted,
  },
  welcomeOptions: {
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.lime,
    minHeight: 58,
    borderRadius: 16,
    paddingHorizontal: 18,
  },
  primaryBtnCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.lime,
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 18,
  },
  primaryBtnText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    minHeight: 58,
    borderRadius: 16,
    paddingHorizontal: 18,
  },
  secondaryBtnText: {
    flex: 1,
    color: colors.textSoft,
    fontSize: 14,
    fontWeight: '600',
  },
  textBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  textBtnInline: {
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  textBtnLabel: {
    color: colors.lime,
    fontSize: 13,
    fontWeight: '600',
  },
  dividerTop: {
    marginTop: 14,
    paddingTop: 22,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  importBox: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    gap: 10,
  },
  cycleBox: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    marginTop: 6,
  },
  cycleChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  cycleChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleChipActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  cycleChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  previewActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  shareSplitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  quizProgress: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 8,
  },
  quizBar: {
    flex: 1,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#38383a',
  },
  quizBarComplete: {
    backgroundColor: colors.lime,
  },
  quizOptions: {
    gap: 10,
    marginVertical: 8,
  },
  quizCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    padding: 18,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  quizCardSelected: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  quizCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  quizCardNote: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 5,
    lineHeight: 18,
  },
  optionCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#6a6a70',
  },
  actionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  chipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 13,
    paddingHorizontal: 13,
    minHeight: 42,
  },
  chipText: {
    color: colors.textSoft,
    fontSize: 12,
    fontWeight: '600',
  },
  recBox: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    backgroundColor: 'rgba(199,250,101,0.06)',
  },
  recTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.lime,
  },
  recContext: {
    fontSize: 11,
    color: '#d8e0cd',
    marginTop: 4,
  },
  recReason: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.text,
    marginTop: 6,
  },
  recSmall: {
    fontSize: 11,
    lineHeight: 17,
    color: colors.muted,
    marginTop: 6,
  },
  programList: {
    gap: 9,
  },
  programOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  programOptionSelected: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  programName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  programMeta: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 4,
  },
  previewCard: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 22,
    padding: 18,
    gap: 10,
    marginTop: 6,
  },
  previewName: {
    fontSize: 21,
    fontWeight: '700',
    color: colors.text,
  },
  weekList: {
    marginVertical: 6,
  },
  weekRowWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
  },
  weekday: {
    fontSize: 10,
    color: colors.muted,
    width: 34,
    fontWeight: '700',
  },
  weekDayName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  weekDayMeta: {
    fontSize: 11,
    color: colors.muted,
  },
  previewExercises: {
    paddingLeft: 44,
    paddingBottom: 10,
    gap: 2,
  },
  previewExRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  previewExName: {
    fontSize: 13,
    color: colors.textSoft,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    color: colors.muted,
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 16,
  },
  builderWeek: {
    flexDirection: 'row',
    gap: 5,
  },
  builderDayTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  builderDayTabActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  builderDayTabTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
  builderDayTabSub: {
    fontSize: 9,
    color: colors.muted,
  },
  builderPanel: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 20,
    padding: 16,
    gap: 14,
  },
  builderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  builderDayHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchLabel: {
    fontSize: 12,
    color: colors.textSoft,
  },
  builderBody: {
    gap: 14,
  },
  chosenList: {
    gap: 4,
  },
  chosenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chosenOrder: {
    fontSize: 11,
    color: colors.lime,
    fontVariant: ['tabular-nums'],
    width: 22,
    fontWeight: '700',
  },
  chosenName: {
    fontSize: 13,
    color: colors.text,
    fontWeight: '500',
  },
  smallIconBtn: {
    width: 34,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 6,
  },
  builderSave: {
    gap: 10,
    marginTop: 6,
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: 12,
    padding: 13,
  },
  errorText: {
    color: colors.errorText,
    fontSize: 13,
    lineHeight: 19,
  },
  flex1: {
    flex: 1,
  },
  disabled: {
    opacity: 0.35,
  },
});
