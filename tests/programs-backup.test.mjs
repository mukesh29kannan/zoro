import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { activeProgram, exerciseNames, exerciseInsights, isPreferences, isProgram, programs, recommendProgram } from '../src/lib/programs.ts';
import { initialStore, isStore, createDraft } from '../src/lib/training.ts';
import { createSelectedDraft } from '../src/lib/workout-selection.ts';
import { parseBackup, serializeBackup } from '../src/lib/backup.ts';

const custom = { id: 'custom-test', name: 'My split', description: 'My weekly plan', custom: true, days: [{ name: 'Day one', exercises: ['Goblet squat', 'Dumbbell bench press'] }, null, null, null, null, null, null] };
test('every preset uses unique illustrated exercises and a seven-day schedule', () => {
  const catalog = JSON.parse(fs.readFileSync(new URL('../src/lib/exercise-catalog.json', import.meta.url)));
  assert.equal(new Set(programs.map(p => p.id)).size, programs.length);
  for (const p of programs) {
    assert.equal(p.days.length, 7);
    assert.ok(p.days.some(Boolean));
    for (const d of p.days.filter(Boolean)) {
      assert.equal(new Set(d.exercises).size, d.exercises.length);
      for (const n of d.exercises) assert.ok(catalog[n]?.images.length === 2, n);
      assert.ok(isStore({ ...initialStore, draft: createSelectedDraft(d.name, d.exercises, [], new Date(), true) }));
    }
  }
  assert.deepEqual([...exerciseNames].sort(), Object.keys(catalog).sort());
});
test('recommendations respect available days and equipment across every answer combination', () => {
  for (const experience of ['new', 'some', 'experienced']) for (const days of [2, 3, 4, 5, 6]) for (const goal of ['general', 'muscle', 'strength']) for (const equipment of ['gym', 'dumbbells', 'bodyweight']) {
    const rec = recommendProgram({ experience, days, goal, equipment });
    const p = programs.find(p => p.id === rec.id);
    assert.ok(p, rec.id);
    assert.ok(p.days.filter(Boolean).length <= days, `${experience} ${days} ${equipment}`);
    if (equipment !== 'gym') assert.ok(p.id.startsWith(equipment));
    assert.ok(rec.reason.length > 20);
  }
});
test('custom split validation rejects empty days, duplicates, unknown exercises and invalid selection', () => {
  assert.ok(isProgram(custom));
  assert.ok(isPreferences({ programId: custom.id, customPrograms: [custom] }));
  assert.equal(isPreferences({ programId: 'missing', customPrograms: [custom] }), false);
  for (const exercises of [[], ['Unknown'], ['Goblet squat', 'Goblet squat']]) {
    assert.equal(isProgram({ ...custom, days: [{ name: 'Day', exercises }, ...custom.days.slice(1)] }), false);
  }
  assert.equal(isProgram({ ...custom, days: Array(7).fill(null) }), false);
  assert.equal(isPreferences({ programId: custom.id, customPrograms: [custom, custom] }), false);
});
test('backup round trip preserves custom routines, preferences, steps, sessions, Health and active draft position', () => {
  const draft = createSelectedDraft('Day one', custom.days[0].exercises, [], new Date(), true);
  draft.exercises[0].sets[0] = { weight: 20, reps: 8, done: true }; draft.activeIndex = 3; draft.warmups[0].done = true;
  const data = { ...initialStore, preferences: { programId: custom.id, customPrograms: [custom], answers: { experience: 'new', days: 3, goal: 'general', equipment: 'gym' } }, draft, steps: { '2026-11-07': 6500 }, sessions: [{ id: 's1', date: '2026-11-06', name: 'Day one', exercises: [{ name: 'Goblet squat', sets: [{ weight: 15, reps: 10, done: true }] }] }], health: { importedAt: '2026-11-07T00:00:00Z', source: 'Phone', days: { '2026-11-07': { steps: 6500 } }, workouts: [] } };
  assert.ok(isStore(data));
  const restored = parseBackup(serializeBackup(data));
  assert.deepEqual(restored, data);
  assert.equal(activeProgram(restored.preferences).id, custom.id);
  assert.equal(parseBackup(JSON.stringify({ ...initialStore, draft: createDraft('Upper', []) })).preferences.programId, 'hybrid');
});
test('bad backup files and malformed persisted records cannot be restored', () => {
  for (const raw of ['bad', '{}', JSON.stringify({ app: 'FORM', format: 2, data: initialStore }), JSON.stringify({ ...initialStore, steps: { bad: 1 } }), JSON.stringify({ ...initialStore, steps: [] }), JSON.stringify({ ...initialStore, draft: { name: 'Upper', exercises: [] } }), JSON.stringify({ ...initialStore, draft: { ...createDraft('Upper', []), activeIndex: 100 } })]) assert.throws(() => parseBackup(raw));
  assert.equal(isStore({ ...initialStore, sessions: [{ id: 'bad', date: '2026-02-30', name: 'Upper', exercises: createDraft('Upper', []).exercises }] }), false);
});
test('exercise insights aggregate completed sets by session, order dates, and report load changes honestly', () => {
  const session = (id, date, weight, done = true) => ({ id, date, name: 'Day', exercises: [{ name: 'Bench press', sets: [{ weight, reps: 10, done }, { weight: 999, reps: 10, done: false }] }] });
  const stats = exerciseInsights('Bench press', [session('new', '2026-11-07', 50), session('old', '2026-11-01', 40), session('unlogged', '2026-11-03', 80, false)]);
  assert.equal(stats.sessions, 2); assert.equal(stats.sets, 2); assert.equal(stats.volume, 900); assert.equal(stats.best, 50); assert.equal(stats.change, 10);
  assert.deepEqual(stats.history.map(h => h.id), ['old', 'new']);
  assert.equal(exerciseInsights('New movement', []).change, null);
  assert.equal(exerciseInsights('Bench press', [session('bodyweight', '2026-11-01', 0)]).sessions, 1);
});
