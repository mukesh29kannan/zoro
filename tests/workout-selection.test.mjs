import test from 'node:test';
import assert from 'node:assert/strict';
import { alternativesFor, createSelectedDraft } from '../src/lib/workout-selection.ts';
import { plans, isStore, initialStore } from '../src/lib/training.ts';

test('leg substitutions exclude duplicates already in the session', () => {
  const selected = plans.Legs.exercises;
  assert.ok(alternativesFor('Back squat', selected).includes('Goblet squat'));
  assert.ok(!alternativesFor('Back squat', selected).includes('Leg extension'));
  assert.deepEqual(alternativesFor('Leg curl', selected), ['Leg curl', 'Seated leg curl']);
});
test('chosen exercises reach the logger unchanged, with matching warm-ups and history', () => {
  const exercises = ['Goblet squat', 'Hip thrust', 'Seated leg curl', 'Leg extension', 'Standing calf raise'];
  const sessions = [{ id: 'old', name: 'Lower', date: '2026-10-26', exercises: [{ name: 'Goblet squat', sets: [{ weight: 18, reps: 12, done: true }] }] }];
  const draft = createSelectedDraft('Legs', exercises, sessions);
  assert.deepEqual(draft.exercises.map(e => e.name), exercises);
  assert.equal(draft.warmups[2].guideName, 'Goblet squat');
  assert.equal(draft.warmups[1].name, 'Bodyweight squat');
  assert.deepEqual(draft.exercises[0].sets[0], { weight: 18, reps: 12, done: false });
  assert.ok(isStore({ ...initialStore, draft }));
  assert.equal(sessions[0].exercises[0].sets[0].done, true);
});
test('switching to Push creates the correct routine and upper-body preparation', () => {
  const draft = createSelectedDraft('Push', plans.Push.exercises, []);
  assert.equal(draft.name, 'Push');
  assert.deepEqual(draft.exercises.map(e => e.name), plans.Push.exercises);
  assert.equal(draft.warmups[1].name, 'Arm circles');
});
test('invalid selections cannot replace a session draft', () => {
  assert.throws(() => createSelectedDraft('Unknown', plans.Legs.exercises, []));
  assert.throws(() => createSelectedDraft('Legs', Array(5).fill('Back squat'), []));
  assert.throws(() => createSelectedDraft('Legs', ['Unknown', ...plans.Legs.exercises.slice(1)], []));
});
