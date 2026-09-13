import test from 'node:test';
import assert from 'node:assert/strict';
import { createDraft, dateKey, initialStore, isStore, volume, plans, alternatePlans, rotationForDate, weeklyExercises } from '../src/lib/training.ts';
import fs from 'node:fs';

test('volume excludes unfinished sets and handles bodyweight entries', () => {
  assert.equal(volume({ exercises: [{ name: 'Bench press', sets: [
    { weight: 40, reps: 10, done: true },
    { weight: 80, reps: 10, done: false },
    { weight: 0, reps: 15, done: true }
  ] }] }), 400);
});

test('a new draft reuses latest exercise performance without mutating history', () => {
  const sessions = [20, 30].map((weight, i) => ({ id: String(i), date: '2026-09-12', name: 'Upper', exercises: [{ name: 'Bench press', sets: [{ weight, reps: 8, done: true }] }] }));
  const draft = createDraft('Upper', sessions);
  assert.deepEqual(draft.exercises[0].sets[0], { weight: 30, reps: 8, done: false });
  assert.equal(draft.exercises.length, 5);
  assert.equal(draft.exercises[0].sets.length, 3);
  draft.exercises[0].sets[0].weight = 50;
  assert.equal(sessions[1].exercises[0].sets[0].weight, 30);
});

test('local date keys retain calendar date at midnight boundaries', () => {
  assert.equal(dateKey(new Date(2026, 8, 13, 0, 1)), '2026-09-13');
  assert.equal(dateKey(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
});

test('stored data validation rejects unsupported versions and malformed records', () => {
  assert.equal(isStore(initialStore), true);
  assert.equal(isStore({ ...initialStore, version: 2 }), false);
  assert.equal(isStore({ ...initialStore, steps: { '2026-09-13': -1 } }), false);
  assert.equal(isStore({ ...initialStore, sessions: [{ id: 'bad', exercises: [] }] }), false);
  assert.equal(isStore({ ...initialStore, draft: createDraft('Upper', []) }), true);
});

test('weekly rotation changes on Monday and remains stable within the week', () => {
  assert.equal(rotationForDate(new Date(2026, 8, 7)), 'A');
  assert.equal(rotationForDate(new Date(2026, 8, 13, 23, 59)), 'A');
  assert.equal(rotationForDate(new Date(2026, 8, 14)), 'B');
  assert.equal(rotationForDate(new Date(2026, 8, 21)), 'A');
  assert.equal(rotationForDate(new Date(2026, 8, 6)), 'B');
  assert.equal(rotationForDate(new Date(2026, 11, 31)), rotationForDate(new Date(2027, 0, 1)));
});

test('all five split days keep their main lift and rotate accessories', () => {
  for (const name of Object.keys(plans)) {
    const a = weeklyExercises(name, new Date(2026, 8, 7));
    const b = weeklyExercises(name, new Date(2026, 8, 14));
    assert.equal(a.length, 5);
    assert.equal(b.length, 5);
    assert.equal(a[0], b[0]);
    assert.notDeepEqual(a, b);
    assert.equal(new Set(b).size, b.length);
  }
});

test('draft snapshots survive week changes and reuse only matching exercise performance', () => {
  const a = createDraft('Upper', [], new Date(2026, 8, 7));
  const originalNames = a.exercises.map(e => e.name);
  const b = createDraft('Upper', [{ id: 'prior', date: '2026-09-07', name: 'Upper', exercises: [{ name: 'Lat pulldown', sets: [{ reps: 10, weight: 60, done: true }] }] }], new Date(2026, 8, 14));
  assert.equal(b.rotation, 'B');
  assert.equal(b.exercises[1].name, 'Close-grip lat pulldown');
  assert.equal(b.exercises[1].sets[0].weight, 0);
  assert.deepEqual(a.exercises.map(e => e.name), originalNames);
});

test('warm-up completion is persisted independently and contributes no volume', () => {
  const draft = createDraft('Lower', []);
  assert.equal(draft.warmups.length, 3);
  assert.equal(draft.warmups[1].name, 'Bodyweight squat');
  draft.warmups.forEach(w => { w.done = true; });
  assert.equal(volume(draft), 0);
  assert.equal(isStore({ ...initialStore, draft }), true);
  assert.equal(isStore({ ...initialStore, draft: { name: 'Upper', exercises: draft.exercises } }), true);
  assert.equal(isStore({ ...initialStore, draft: { ...draft, activeIndex: -1 } }), false);
  assert.equal(isStore({ ...initialStore, draft: { ...draft, warmups: [null] } }), false);
});

test('every scheduled exercise and warm-up has instructions and two bundled photos', () => {
  const catalog = JSON.parse(fs.readFileSync(new URL('../src/lib/exercise-catalog.json', import.meta.url), 'utf8'));
  const names = [...Object.values(plans).flatMap(p => p.exercises), ...Object.values(alternatePlans).flat(), 'Easy stationary bike', 'Arm circles', 'Bodyweight squat'];
  for (const name of names) {
    assert.ok(catalog[name], name);
    assert.ok(catalog[name].instructions.length > 0, name);
    assert.equal(catalog[name].images.length, 2, name);
    for (const image of catalog[name].images) {
      const content = fs.readFileSync(new URL(`../public${image}`, import.meta.url));
      assert.ok(content.length > 1000, image);
      assert.equal(content[0], 0xff, image);
      assert.equal(content[1], 0xd8, image);
    }
  }
});
