import test from 'node:test';
import assert from 'node:assert/strict';
import { commitDraft, commitStore, readPersistedStore, readStorageState, readRecoveryStore, readRecoveryText, STORAGE_KEYS, StorageConflictError } from '../packages/form-core/browser-storage.ts';
import { initialStore, createDraft, isStore } from '../packages/form-core/training.ts';

class MemoryStorage {
  values = new Map(); failSet = ''; failRemove = ''; calls = [];
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.calls.push(['set', key]); if (key === this.failSet) throw new Error('Quota'); this.values.set(key, value); }
  removeItem(key) { this.calls.push(['remove', key]); if (key === this.failRemove) throw new Error('Unavailable'); this.values.delete(key); }
}
function active() {
  const storage = new MemoryStorage();
  let state = commitStore(storage, initialStore);
  const draft = createDraft('Upper', []); draft.exercises[0].sets[0] = { weight: 40, reps: 8, done: true };
  state = commitDraft(storage, { ...initialStore, draft }, state);
  return { storage, state, draft };
}
test('hot writes stay small and overlay the correct archive revision without leaking storage metadata', () => {
  const { storage, state, draft } = active();
  const saved = readPersistedStore(readStorageState(storage));
  assert.deepEqual(saved, { ...initialStore, draft });
  assert.equal(saved._formRevision, undefined);
  assert.equal(JSON.parse(state.draftRaw).format, 'FORM-DRAFT-2');
  assert.equal(storage.calls.filter(([method, key]) => method === 'set' && key === STORAGE_KEYS.main).length, 1);
});
test('a failed finish cannot delete the last persisted unfinished workout', () => {
  const { storage, state, draft } = active();
  storage.failSet = STORAGE_KEYS.main;
  assert.throws(() => commitStore(storage, { ...initialStore, sessions: [{ id: 'done', date: '2026-11-07', name: draft.name, exercises: draft.exercises }] }, state));
  assert.deepEqual(readPersistedStore(readStorageState(storage)).draft, draft);
  assert.equal(readPersistedStore(readStorageState(storage)).sessions.length, 0);
});
test('successful completion is a single commit and stale drafts cannot resurrect after cleanup failure', () => {
  const { storage, state, draft } = active(); storage.failRemove = STORAGE_KEYS.draft;
  const session = { id: 'done', date: '2026-11-07', name: draft.name, exercises: draft.exercises };
  commitStore(storage, { ...initialStore, sessions: [session] }, state);
  const restored = readPersistedStore(readStorageState(storage));
  assert.equal(restored.draft, null); assert.deepEqual(restored.sessions, [session]);
});
test('restore failures preserve both keys; recovery includes the latest hot draft', () => {
  const { storage, state, draft } = active(); storage.failSet = STORAGE_KEYS.main;
  assert.throws(() => commitStore(storage, { ...initialStore, steps: { '2026-11-07': 10 } }, undefined, true));
  assert.deepEqual(readStorageState(storage), state);
  assert.deepEqual(readRecoveryStore(storage).draft, draft);
});
test('restoring over an unreadable hot key still works when cleanup is unavailable', () => {
  const { storage } = active(); storage.values.set(STORAGE_KEYS.draft, '{broken'); storage.failRemove = STORAGE_KEYS.draft;
  commitStore(storage, { ...initialStore, steps: { '2026-11-07': 42 } }, undefined, true);
  assert.equal(readPersistedStore(readStorageState(storage)).steps['2026-11-07'], 42);
});
test('legacy archive+draft combinations migrate without losing work; corrupt standalone drafts are rejected', () => {
  const storage = new MemoryStorage(); const draft = createDraft('Upper', []);
  storage.setItem(STORAGE_KEYS.main, JSON.stringify(initialStore)); storage.setItem(STORAGE_KEYS.draft, JSON.stringify(draft));
  const state = readStorageState(storage); assert.deepEqual(readPersistedStore(state).draft, draft);
  const next = commitDraft(storage, readPersistedStore(state), state);
  assert.deepEqual(readPersistedStore(next).draft, draft);
  assert.throws(() => readPersistedStore({ mainRaw: null, draftRaw: '{broken' }));
});
test('stale tabs cannot overwrite another tab’s newer archive or live draft', () => {
  const { storage, state, draft } = active();
  commitDraft(storage, { ...initialStore, draft: { ...draft, note: 'Another tab' } }, state);
  assert.throws(() => commitStore(storage, initialStore, state), StorageConflictError);
});


test('failed replacement preserves an older recovery archive and its source draft', () => {
  for (const failure of [STORAGE_KEYS.main, STORAGE_KEYS.recovery]) {
    const { storage, state } = active();
    const previous = JSON.stringify({ ...initialStore, steps: { '2026-01-01': 123 } });
    storage.setItem(STORAGE_KEYS.recovery, previous);
    storage.setItem(STORAGE_KEYS.recoveryDraft, 'previous draft source');
    storage.failSet = failure;
    assert.throws(() => commitStore(storage, initialStore, undefined, true));
    assert.deepEqual(readStorageState(storage), state);
    assert.equal(storage.getItem(STORAGE_KEYS.recovery), previous);
    assert.equal(storage.getItem(STORAGE_KEYS.recoveryDraft), 'previous draft source');
  }
});

test('restoring over a corrupt standalone draft retains the original source instead of offering an empty recovery', () => {
  for (const original of ['{unfinished original', '']) {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.draft, original);
    commitStore(storage, initialStore, undefined, true);
    assert.equal(readRecoveryStore(storage), null);
    const bundle = JSON.parse(readRecoveryText(storage));
    assert.equal(bundle.archive, null);
    assert.equal(bundle.draft, original);
  }
});


test('quota failure preserves a larger old recovery without growing its legacy companion', () => {
  class CapacityStorage extends MemoryStorage {
    capacity = Infinity;
    setItem(key, value) {
      const next = new Map(this.values); next.set(key, value);
      if ([...next.values()].reduce((sum, item) => sum + item.length, 0) > this.capacity) throw new Error('Quota');
      super.setItem(key, value);
    }
  }
  const storage = new CapacityStorage();
  const state = commitStore(storage, initialStore);
  const draft = createDraft('Upper', []);
  commitDraft(storage, { ...initialStore, draft }, state);
  const oldData = { ...initialStore, exerciseNotes: Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`Exercise ${i}`, 'x'.repeat(1000)])) };
  const incoming = { ...initialStore, exerciseNotes: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`Exercise ${i}`, 'y'.repeat(1000)])) };
  assert.equal(isStore(oldData), true);
  assert.equal(isStore(incoming), true);
  storage.setItem(STORAGE_KEYS.recovery, JSON.stringify(oldData));
  storage.setItem(STORAGE_KEYS.recoveryDraft, 'legacy companion');
  const before = new Map(storage.values);
  storage.capacity = [...before.values()].reduce((sum, item) => sum + item.length, 0);
  assert.throws(() => commitStore(storage, incoming, undefined, true), /Quota/);
  assert.deepEqual(storage.values, before);
});
