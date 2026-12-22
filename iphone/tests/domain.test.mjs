import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  alternatePlans,
  createDraft,
  dateKey,
  initialStore,
  isStore,
  plans,
  rotationForDate,
  volume,
  weeklyExercises,
} from '../src/lib/training';
import {
  activeProgram,
  decodeSharedSplit,
  encodeSharedSplit,
  exerciseInsights,
  exerciseNames,
  isPreferences,
  isProgram,
  programs,
  recommendProgram,
} from '../src/lib/programs';
import { ageOnDate, isProfile, profileFacts, profileInitials } from '../src/lib/profile';
import { alternativesFor, createSelectedDraft } from '../src/lib/workout-selection';
import { parseBackup, serializeBackup } from '../src/lib/backup';
import {
  createHealthXmlParser,
  isHealthSnapshot,
  mergeHealth,
  parseHealthChunked,
  parseHealthExport,
  parseHealthSummary,
} from '../src/lib/health-import';
import { createUtf8StreamDecoder } from '../src/lib/utf8';
import { homeExerciseNames } from '../src/lib/exercise-names';
import {
  estimateMovementMetrics,
  last7DayWindows,
  mergeSensorSteps,
  stepGoalStreak,
} from '../src/lib/native-steps';
import {
  calculatePlates,
  defaultSettings,
  displayToKg,
  formatWeight,
  kgToDisplay,
  resolveSettings,
} from '../src/lib/units';
import {
  allPersonalRecords,
  buildConsistencyHeatmap,
  detectSessionPRs,
  estimated1RM,
} from '../src/lib/records';
import {
  computeMuscleHeatmap,
  computeTieredAchievements,
  computeWeeklyConsistencyStreak,
  computeWeeklyRecap,
  getCycleStatus,
  isTimedExerciseName,
  needsBackupReminder,
  normalizeMuscleRegion,
  suggestProgressiveOverload,
} from '../src/lib/coaching';
import { upsertBodyWeight } from '../src/lib/training';

test('training volume, dates, weekly rotation, and draft snapshots match web rules', () => {
  assert.equal(
    volume({
      exercises: [
        {
          name: 'Bench press',
          sets: [
            { weight: 40, reps: 10, done: true },
            { weight: 80, reps: 10, done: false },
            { weight: 0, reps: 15, done: true },
          ],
        },
      ],
    }),
    400
  );
  assert.equal(dateKey(new Date(2026, 8, 13, 0, 1)), '2026-09-13');
  assert.equal(rotationForDate(new Date(2026, 8, 7)), 'A');
  assert.equal(rotationForDate(new Date(2026, 8, 14)), 'B');
  for (const name of Object.keys(plans)) {
    const a = weeklyExercises(name, new Date(2026, 8, 7));
    const b = weeklyExercises(name, new Date(2026, 8, 14));
    assert.equal(a.length, 5);
    assert.equal(b.length, 5);
    assert.equal(a[0], b[0]);
    assert.notDeepEqual(a, b);
  }
  const draft = createDraft('Upper', []);
  assert.equal(draft.warmups?.length, 3);
  assert.equal(isStore({ ...initialStore, draft }), true);
});

test('all 100 exercises and 200 bundled local photos exist inside iphone/assets', () => {
  const catalog = JSON.parse(fs.readFileSync(new URL('../src/lib/exercise-catalog.json', import.meta.url), 'utf8'));
  assert.equal(exerciseNames.length, 100);
  assert.deepEqual([...exerciseNames].sort(), Object.keys(catalog).sort());
  assert.ok(homeExerciseNames.length >= 40);
  for (const name of exerciseNames) {
    const guide = catalog[name];
    assert.ok(guide.instructions.length > 0, name);
    assert.equal(guide.images.length, 2, name);
    for (const imgPath of guide.images) {
      const rel = imgPath.replace(/^\/exercises\//, '');
      const disk = fs.readFileSync(new URL(`../assets/exercises/${rel}`, import.meta.url));
      assert.ok(disk.length > 1000, imgPath);
      assert.equal(disk[0], 0xff);
      assert.equal(disk[1], 0xd8);
    }
  }
  const allPlanned = [
    ...Object.values(plans).flatMap(p => p.exercises),
    ...Object.values(alternatePlans).flat(),
    'Easy stationary bike',
    'Arm circles',
    'Bodyweight squat',
  ];
  for (const n of allPlanned) assert.ok(catalog[n], n);
});

test('presets, custom split validation, recommendations, profile, and backup round-trip work', () => {
  for (const experience of ['new', 'some', 'experienced']) {
    for (const days of [2, 3, 4, 5, 6]) {
      for (const goal of ['general', 'muscle', 'strength']) {
        for (const equipment of ['gym', 'dumbbells', 'bodyweight']) {
          const rec = recommendProgram({ experience, days, goal, equipment });
          const p = programs.find(x => x.id === rec.id);
          assert.ok(p);
          assert.ok(p.days.filter(Boolean).length <= days);
        }
      }
    }
  }

  const custom = {
    id: 'custom-iphone',
    name: 'My iPhone split',
    description: 'Custom weekly plan',
    custom: true,
    days: [{ name: 'Day 1', exercises: ['Goblet squat', 'Push-up'] }, null, null, null, null, null, null],
  };
  assert.ok(isProgram(custom));
  assert.ok(isPreferences({ programId: custom.id, customPrograms: [custom] }));

  const profile = { name: 'Álex Kumar', dob: '2000-11-07', heightCm: 174.5, weightKg: 72.4 };
  assert.ok(isProfile(profile));
  assert.equal(ageOnDate(profile.dob, new Date(2026, 10, 7)), 26);
  assert.equal(profileInitials(profile.name), 'ÁK');
  assert.equal(profileFacts(profile, new Date(2026, 10, 7)), '26 years · 174.5 cm · 72.4 kg');

  const draft = createSelectedDraft('Day 1', custom.days[0].exercises, [], new Date(), true);
  assert.equal(draft.warmups?.some(w => w.guideName === 'Easy stationary bike'), false);
  const store = {
    ...initialStore,
    profile,
    preferences: { programId: custom.id, customPrograms: [custom] },
    draft,
    steps: { '2026-11-07': 8500 },
    sessions: [
      {
        id: 's1',
        date: '2026-11-06',
        name: 'Day 1',
        exercises: [{ name: 'Goblet squat', sets: [{ weight: 20, reps: 10, done: true }] }],
      },
    ],
  };
  const restored = parseBackup(serializeBackup(store));
  assert.deepEqual(restored, store);
  assert.equal(activeProgram(restored.preferences).id, custom.id);
  assert.equal(exerciseInsights('Goblet squat', restored.sessions).volume, 200);
  assert.ok(alternativesFor('Back squat', plans.Legs.exercises).includes('Goblet squat'));
});

test('UTF-8 streaming decoder handles multi-byte splits across chunk boundaries', () => {
  const original = 'Téléphone 📱 · Álex · 100 kg';
  const encoded = new TextEncoder().encode(original);
  const decoder = createUtf8StreamDecoder();
  let out = '';
  for (let i = 0; i < encoded.length; i++) {
    out += decoder.decodeChunk(encoded.subarray(i, i + 1));
  }
  out += decoder.finish();
  assert.equal(out, original);
});

test('Apple Health XML chunked streaming, JSON summary, validation, and merge work', async () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE HealthData []><HealthData locale="en_IN">
    <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Téléphone 📱" startDate="2026-10-29 09:00:00 +0530" endDate="2026-10-29 09:10:00 +0530" value="4200" unit="count"/>
    <Record type="HKQuantityTypeIdentifierDistanceWalkingRunning" sourceName="Téléphone 📱" startDate="2026-10-29 09:00:00 +0530" endDate="2026-10-29 09:10:00 +0530" value="2" unit="mi"/>
    <Workout workoutActivityType="HKWorkoutActivityTypeRunning" sourceName="Téléphone 📱" startDate="2026-10-29 09:00:00 +0530" endDate="2026-10-29 09:30:00 +0530" duration="1800" durationUnit="s"/>
  </HealthData>`;

  const bytes = new TextEncoder().encode(sampleXml);
  const reader = {
    size: bytes.length,
    readChunk: async (offset, length) => bytes.subarray(offset, offset + length),
  };
  const parsed = await parseHealthChunked(reader, '2026-10-01', '2026-10-29');
  assert.equal(parsed.sources['Téléphone 📱'].days['2026-10-29'].steps, 4200);
  assert.equal(parsed.sources['Téléphone 📱'].workouts[0].minutes, 30);

  const summary = parseHealthSummary('{"days":[{"date":"2026-10-29","steps":6500,"distanceKm":4.2}]}', '2026-10-01', '2026-10-29');
  assert.equal(summary.sources['Apple Health daily summary'].days['2026-10-29'].steps, 6500);

  const snap = {
    importedAt: '2026-10-29T10:00:00Z',
    source: 'Téléphone 📱',
    days: parsed.sources['Téléphone 📱'].days,
    workouts: parsed.sources['Téléphone 📱'].workouts,
  };
  assert.ok(isHealthSnapshot(snap));
  assert.equal(mergeHealth(snap, snap).workouts.length, 1);

  assert.throws(() => parseHealthExport('<!ENTITY x SYSTEM "https://example.com"><HealthData></HealthData>', '2026-01-01', '2026-12-31'));
  const stream = createHealthXmlParser('2026-10-01', '2026-10-29');
  stream.write(sampleXml);
  assert.equal(stream.finish().sources['Téléphone 📱'].days['2026-10-29'].steps, 4200);
});

test('native iPhone CoreMotion step helpers compute 7-day windows, merge cleanly, and estimate distance/streak', () => {
  const now = new Date(2026, 10, 10, 14, 30, 0);
  const windows = last7DayWindows(now);
  assert.equal(windows.length, 7);
  assert.equal(windows[0].key, '2026-11-04');
  assert.equal(windows[6].key, '2026-11-10');
  assert.equal(windows[6].isToday, true);
  assert.equal(windows[5].end.getHours(), 23);
  assert.equal(windows[6].end.getTime(), now.getTime());

  const merged = mergeSensorSteps(
    { '2026-11-09': 9500, '2026-11-10': 1200 },
    { '2026-11-09': 8000, '2026-11-10': 3400.8 }
  );
  assert.equal(merged.changed, true);
  assert.equal(merged.steps['2026-11-09'], 9500);
  assert.equal(merged.steps['2026-11-10'], 3400);

  const unchanged = mergeSensorSteps(merged.steps, { '2026-11-10': 3400 });
  assert.equal(unchanged.changed, false);

  const metrics = estimateMovementMetrics(10000, { name: 'Alex', heightCm: 175, weightKg: 70 });
  assert.ok(metrics.distanceKm > 7 && metrics.distanceKm < 8);
  assert.equal(metrics.activeKcal, 400);

  const streak = stepGoalStreak(
    { '2026-11-08': 10200, '2026-11-09': 11000, '2026-11-10': 4000 },
    now,
    10000
  );
  assert.equal(streak, 2);
});

test('units, plate calculator, PR/1RM detection, heatmap, body weight log, and extended store backup work', () => {
  assert.equal(kgToDisplay(100, 'kg'), 100);
  assert.ok(Math.abs(kgToDisplay(100, 'lbs') - 220.5) < 0.2);
  assert.ok(Math.abs(displayToKg(220.46, 'lbs') - 100) < 0.1);
  assert.equal(formatWeight(60, 'kg'), '60 kg');

  const plates = calculatePlates(100, 'kg', 20);
  assert.deepEqual(plates.perSide, [25, 15]);
  assert.equal(plates.remainder, 0);

  assert.equal(estimated1RM(100, 1), 100);
  assert.equal(estimated1RM(100, 6), 120);
  assert.equal(estimated1RM(0, 12), 0);

  const s1 = {
    id: 's1',
    date: '2026-11-01',
    name: 'Upper',
    note: 'Felt strong',
    durationMinutes: 48,
    exercises: [
      {
        name: 'Bench press',
        note: 'Pause on chest',
        sets: [
          { weight: 80, reps: 8, done: true, tag: 'normal' },
          { weight: 60, reps: 12, done: true, tag: 'drop' },
        ],
      },
    ],
  };
  const s2 = {
    id: 's2',
    date: '2026-11-05',
    name: 'Upper',
    exercises: [{ name: 'Bench press', sets: [{ weight: 85, reps: 8, done: true, tag: 'failure' }] }],
  };
  const prs = detectSessionPRs(s2, [s1]);
  assert.equal(prs.length, 1);
  assert.equal(prs[0].kind, 'weight');
  assert.equal(prs[0].valueKg, 85);

  const wall = allPersonalRecords([s1, s2]);
  assert.equal(wall[0].name, 'Bench press');
  assert.equal(wall[0].bestWeightKg, 85);

  const grid = buildConsistencyHeatmap([s1, s2], { '2026-11-01': 12000, '2026-11-02': 10500 }, 10000, new Date(2026, 10, 6), 12);
  assert.equal(grid.length, 12);
  const flat = grid.flat();
  assert.equal(flat.find(d => d.date === '2026-11-01')?.level, 3);
  assert.equal(flat.find(d => d.date === '2026-11-02')?.level, 1);
  assert.equal(flat.find(d => d.date === '2026-11-05')?.level, 2);

  let bw = upsertBodyWeight(undefined, '2026-11-01', 74.2);
  bw = upsertBodyWeight(bw, '2026-11-01', 73.8);
  bw = upsertBodyWeight(bw, '2026-11-05', 73.4);
  assert.equal(bw.length, 2);
  assert.equal(bw[0].weightKg, 73.8);

  const fullStore = {
    ...initialStore,
    sessions: [s1, s2],
    settings: resolveSettings({ ...defaultSettings, weightUnit: 'lbs', stepGoal: 12000, defaultRestSeconds: 120 }),
    bodyWeightLog: bw,
    exerciseNotes: { 'Bench press': 'Pause on chest' },
  };
  assert.ok(isStore(fullStore));
  const roundTripped = parseBackup(serializeBackup(fullStore));
  assert.deepEqual(roundTripped.settings, fullStore.settings);
  assert.deepEqual(roundTripped.bodyWeightLog, bw);
  assert.deepEqual(roundTripped.exerciseNotes, fullStore.exerciseNotes);
});

test('progressive overload, muscle heatmap, tiered achievements, weekly recap, custom exercises, and chime asset work', () => {
  const now = new Date(2026, 10, 12, 12, 0, 0);
  const sPrev = {
    id: 'prev-1',
    date: '2026-11-02',
    name: 'Push',
    exercises: [
      {
        name: 'Bench press',
        sets: [
          { weight: 80, reps: 8, done: true },
          { weight: 80, reps: 8, done: true },
        ],
      },
    ],
  };
  const sCur = {
    id: 'cur-1',
    date: '2026-11-10',
    name: 'Freestyle Upper',
    exercises: [
      {
        name: 'Bench press',
        sets: [
          { weight: 82.5, reps: 9, done: true },
          { weight: 82.5, reps: 9, done: true },
          { weight: 82.5, reps: 9, done: true },
        ],
      },
      {
        name: 'Push-up',
        sets: [
          { weight: 0, reps: 15, done: true },
          { weight: 0, reps: 15, done: true },
        ],
      },
      {
        name: 'Landmine Press',
        sets: [
          { weight: 30, reps: 6, done: true },
          { weight: 30, reps: 6, done: true },
        ],
      },
    ],
  };

  // Progressive overload: barbell >= 8 reps uniform weight -> +2.5 kg
  const benchSuggestion = suggestProgressiveOverload('Bench press', [sPrev, sCur], 'barbell');
  assert.equal(benchSuggestion?.kind, 'weight');
  assert.equal(benchSuggestion?.suggestedWeightKg, 85);

  // Progressive overload: bodyweight -> +1 rep
  const pushupSuggestion = suggestProgressiveOverload('Push-up', [sPrev, sCur], 'bodyweight');
  assert.equal(pushupSuggestion?.kind, 'reps');
  assert.equal(pushupSuggestion?.suggestedReps, 16);

  // Progressive overload: < 8 reps -> +1 rep before adding weight
  const landmineSuggestion = suggestProgressiveOverload('Landmine Press', [sPrev, sCur], 'barbell');
  assert.equal(landmineSuggestion?.kind, 'reps');
  assert.equal(landmineSuggestion?.suggestedReps, 7);

  // Muscle heatmap 7d vs 30d
  const lookup = {
    'Bench press': ['chest', 'triceps', 'shoulders'],
    'Push-up': ['chest'],
    'Landmine Press': ['shoulders', 'chest'],
  };
  assert.equal(normalizeMuscleRegion('middle back'), 'back');
  assert.equal(normalizeMuscleRegion('lower back'), 'lowerBack');
  const map7 = computeMuscleHeatmap([sPrev, sCur], lookup, 7, now);
  assert.equal(map7.chest.sets, 7); // 3 + 2 + 2 (sPrev excluded from 7d)
  assert.equal(map7.shoulders.sets, 5); // 3 + 2
  const map30 = computeMuscleHeatmap([sPrev, sCur], lookup, 30, now);
  assert.equal(map30.chest.sets, 9); // includes sPrev (+2)

  // Tiered achievements
  const achievements = computeTieredAchievements(
    [sPrev, sCur],
    { '2026-11-10': 10500, '2026-11-11': 11000 },
    10000,
    lookup,
    now
  );
  assert.equal(achievements.length, 8);
  assert.equal(achievements.find(a => a.id === 'iron-habit')?.tier, 'Bronze');
  assert.equal(achievements.find(a => a.id === 'daily-stride')?.tier, 'Bronze');
  assert.equal(achievements.find(a => a.id === 'complete-athlete')?.tier, 'Bronze');

  // Weekly recap
  const recap = computeWeeklyRecap(
    [sPrev, sCur],
    { '2026-11-10': 10500, '2026-11-11': 11000 },
    10000,
    4,
    lookup,
    now
  );
  assert.equal(recap.workoutsCount, 1);
  assert.equal(recap.stepGoalDays, 2);
  assert.equal(recap.topMuscle, 'Chest');
  assert.ok(recap.prsCount >= 1);
  assert.ok(recap.volumeDeltaKg > 0);

  // Custom exercises + freestyle draft + new settings fields round-trip
  const customExercises = [
    {
      name: 'Landmine Press',
      muscles: ['shoulders', 'chest'],
      equipment: 'barbell',
      environments: ['gym'],
      instructions: ['Press the barbell sleeve upward at an angle.'],
    },
  ];
  const freestyleDraft = createSelectedDraft(
    'Freestyle Push',
    ['Bench press', 'Landmine Press'],
    [sCur],
    now,
    true,
    customExercises.map(c => c.name)
  );
  assert.deepEqual(
    freestyleDraft.exercises.map(e => e.name),
    ['Bench press', 'Landmine Press']
  );

  const extendedSettings = resolveSettings({
    ...defaultSettings,
    restTimerSound: false,
    skipWarmups: true,
    biometricLock: true,
  });
  assert.equal(extendedSettings.restTimerSound, false);
  assert.equal(extendedSettings.skipWarmups, true);
  assert.equal(extendedSettings.biometricLock, true);

  // Weekly consistency streak & backup reminder
  const wkSessions = [
    { id: 'w1', date: '2026-10-26', name: 'A', exercises: [{ name: 'Push-up', sets: [{ weight: 0, reps: 10, done: true }] }] },
    { id: 'w2', date: '2026-10-28', name: 'B', exercises: [{ name: 'Push-up', sets: [{ weight: 0, reps: 10, done: true }] }] },
    { id: 'w3', date: '2026-11-02', name: 'A', exercises: [{ name: 'Push-up', sets: [{ weight: 0, reps: 10, done: true }] }] },
    { id: 'w4', date: '2026-11-04', name: 'B', exercises: [{ name: 'Push-up', sets: [{ weight: 0, reps: 10, done: true }] }] },
  ];
  assert.equal(computeWeeklyConsistencyStreak(wkSessions, 2, new Date(2026, 10, 12)), 2);
  assert.equal(needsBackupReminder(2, undefined, now), false);
  assert.equal(needsBackupReminder(3, undefined, now), true);
  assert.equal(needsBackupReminder(5, '2026-11-10', now), false);
  assert.equal(needsBackupReminder(5, '2026-10-20', now), true);

  const customSplitWithCustomEx = {
    id: 'custom-with-landmine',
    name: 'Custom Landmine Split',
    description: 'Uses a custom exercise',
    custom: true,
    days: [{ name: 'Push', exercises: ['Bench press', 'Landmine Press'] }, null, null, null, null, null, null],
  };
  assert.equal(isProgram(customSplitWithCustomEx), false);
  assert.equal(isProgram(customSplitWithCustomEx, ['Landmine Press']), true);

  const storeWithCustom = {
    ...initialStore,
    sessions: [sPrev, sCur],
    draft: freestyleDraft,
    customExercises,
    lastBackupAt: '2026-11-10',
    preferences: { programId: customSplitWithCustomEx.id, customPrograms: [customSplitWithCustomEx] },
    settings: extendedSettings,
  };
  assert.ok(isStore(storeWithCustom));
  const restored = parseBackup(serializeBackup(storeWithCustom));
  assert.deepEqual(restored.customExercises, customExercises);
  assert.equal(restored.lastBackupAt, '2026-11-10');
  assert.equal(restored.preferences?.programId, customSplitWithCustomEx.id);
  assert.equal(restored.settings?.biometricLock, true);
  assert.equal(restored.settings?.restTimerSound, false);
  assert.equal(restored.settings?.skipWarmups, true);

  // Verify bundled gym chime WAV asset
  const chime = fs.readFileSync(new URL('../assets/chime.wav', import.meta.url));
  assert.equal(chime.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(chime.subarray(8, 12).toString('ascii'), 'WAVE');
});

test('supersets, timed holds, shareable split links, and 4/8/12-week deload cycles work', () => {
  // Timed exercise detection & superset/timed validation in isStore
  assert.equal(isTimedExerciseName('Plank hold'), true);
  assert.equal(isTimedExerciseName('Bench press'), false);

  const timedSession = {
    id: 'ss-1',
    date: '2026-11-12',
    name: 'Core & Push',
    exercises: [
      {
        name: 'Push-up',
        supersetGroup: 'A',
        kind: 'reps',
        sets: [{ weight: 0, reps: 15, done: true }],
      },
      {
        name: 'Superman',
        supersetGroup: 'A',
        kind: 'timed',
        sets: [{ weight: 0, reps: 45, durationSec: 45, done: true }],
      },
    ],
  };
  assert.equal(isStore({ ...initialStore, sessions: [timedSession] }), true);

  // Shareable split link & FORM-SPLIT code round-trip with custom exercises
  const customEx = [
    { name: 'Ring Dip', muscles: ['chest', 'triceps'], equipment: 'bodyweight', environments: ['home', 'gym'] },
  ];
  const split = {
    id: 'custom-rings',
    name: 'Ring Strength',
    description: 'Home rings split',
    custom: true,
    days: [{ name: 'Upper', exercises: ['Push-up', 'Ring Dip'] }, null, null, null, null, null, null],
  };
  const token = encodeSharedSplit(split, customEx);
  const fromUrl = decodeSharedSplit(`https://form.app/#split=${token}`, 'custom-imported-1');
  assert.ok(fromUrl);
  assert.equal(fromUrl.program.name, 'Ring Strength');
  assert.deepEqual(fromUrl.program.days[0]?.exercises, ['Push-up', 'Ring Dip']);
  assert.equal(fromUrl.customExercises.length, 1);
  assert.equal(fromUrl.customExercises[0].name, 'Ring Dip');

  const fromCode = decodeSharedSplit(`FORM-SPLIT:${token}`, 'custom-imported-2');
  assert.ok(fromCode);
  assert.equal(decodeSharedSplit('invalid-token!!!'), null);

  // Progression & Deload cycles
  const cycle = { startDate: '2026-11-02', weeks: 4, deloadWeek: true };
  assert.equal(getCycleStatus(cycle, new Date(2026, 10, 3))?.phase, 'Build');
  assert.equal(getCycleStatus(cycle, new Date(2026, 10, 17))?.phase, 'Peak');
  assert.equal(getCycleStatus(cycle, new Date(2026, 10, 24))?.phase, 'Deload');
  assert.equal(getCycleStatus(cycle, new Date(2026, 10, 24))?.isDeload, true);
  assert.equal(getCycleStatus(cycle, new Date(2026, 11, 5))?.phase, 'Complete');

  const storeWithCycle = {
    ...initialStore,
    customExercises: customEx,
    preferences: { programId: split.id, customPrograms: [split], cycle },
  };
  assert.equal(isStore(storeWithCycle), true);
  assert.deepEqual(parseBackup(serializeBackup(storeWithCycle)).preferences?.cycle, cycle);
});
