import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraft, createExerciseLog, initialStore, isStore, volume } from '../packages/form-core/training.ts';
import { exerciseInsights, encodeSharedSplit, decodeSharedSplit } from '../packages/form-core/programs.ts';
import { exerciseRecords, detectSessionPRs } from '../packages/form-core/records.ts';
import { computeMuscleHeatmap, normalizeMuscleRegion, suggestProgressiveOverload, computeWeeklyConsistencyStreak } from '../packages/form-core/coaching.ts';
import { calculatePlates, displayToKg } from '../packages/form-core/units.ts';
import { isTimedExerciseName } from '../packages/form-core/exercise-metrics.ts';

const session = (id, date, exercise) => ({ id, date, name: 'Session', exercises: [exercise] });
test('timed sets preserve duration but never create lifting volume, rep records or load prescriptions', () => {
  const exercise = { name: 'Weighted plank', kind: 'timed', sets: [{ weight: 20, reps: 60, durationSec: 60, done: true }] };
  const sessions = [session('hold', '2026-11-07', exercise)];
  assert.equal(volume(sessions[0]), 0);
  assert.equal(exerciseRecords(exercise.name, sessions), null);
  assert.deepEqual(detectSessionPRs(sessions[0], []), []);
  assert.equal(suggestProgressiveOverload(exercise.name, sessions), null);
  const stats = exerciseInsights(exercise.name, sessions);
  assert.equal(stats.history[0].reps, 0);
  assert.equal(stats.seconds, 60); assert.equal(stats.bestSeconds, 60);
  assert.equal(isTimedExerciseName('Bicycle crunch'), false);
  assert.equal(isTimedExerciseName('Mountain climber'), false);
  assert.equal(isTimedExerciseName('Plank hold'), true);
});
test('new drafts select chronological completed performance and retain timed units', () => {
  const old = session('old', '2026-11-01', { name: 'Bench press', sets: [{ weight: 30, reps: 8, done: true }] });
  const recent = session('recent', '2026-11-07', { name: 'Bench press', sets: [{ weight: 50, reps: 8, done: true }] });
  assert.equal(createDraft('Upper', [recent, old]).exercises[0].sets[0].weight, 50);
  const timed = session('time', '2026-11-07', { name: 'Plank', kind: 'timed', sets: [{ weight: 0, reps: 45, durationSec: 45, done: true }] });
  const next = createExerciseLog('Plank', [timed]); assert.equal(next.kind, 'timed'); assert.equal(next.sets[0].durationSec, 45); assert.equal(next.sets[0].done, false);
});
test('muscle summaries do not confuse abductors with abs or count muscle aliases twice', () => {
  assert.equal(normalizeMuscleRegion('abductors'), 'quads');
  const exercise = { name: 'Row', sets: [{ weight: 30, reps: 10, done: true }] };
  const stats = computeMuscleHeatmap([session('row', '2026-11-07', exercise)], { Row: ['middle back', 'upper back'] }, 7, new Date(2026, 10, 7));
  assert.equal(stats.back.sets, 1);
  assert.equal(computeWeeklyConsistencyStreak([session('future', '2026-11-08', exercise)], 1, new Date(2026, 10, 7)), 0);
});
test('plate calculation converts actual bar mass, bounds huge inputs and identifies below-bar targets', () => {
  assert.equal(calculatePlates(60, 'lbs', 15).barWeight, 33.1);
  assert.equal(calculatePlates(10, 'kg', 20).belowBar, true);
  assert.equal(calculatePlates(Infinity, 'kg').invalid, true);
  assert.equal(calculatePlates(1e100, 'kg').invalid, true);
  const pounds = calculatePlates(displayToKg(135, 'lbs'), 'lbs', displayToKg(45, 'lbs'));
  assert.equal(pounds.barWeight, 45); assert.deepEqual(pounds.perSide, [45]);
});
test('backup and shared-split custom data must satisfy the same schema', () => {
  const custom = { name: 'My exercise', muscles: ['chest'], equipment: 'bodyweight', environments: ['home'], instructions: ['Control each rep.'] };
  const program = { id: 'custom-test', name: 'Test', description: '', custom: true, days: [{ name: 'Day', exercises: [custom.name] }, null, null, null, null, null, null] };
  assert.ok(decodeSharedSplit(encodeSharedSplit(program, [custom])));
  assert.equal(decodeSharedSplit(encodeSharedSplit(program, [{ ...custom, instructions: [123] }])), null);
  assert.equal(isStore({ ...initialStore, customExercises: [custom, custom] }), false);
  assert.equal(isStore({ ...initialStore, draft: { ...createDraft('Upper', []), startedAt: 'not a date' } }), false);
});
