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
