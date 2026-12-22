import { isStore, initialStore, type Store } from './training.ts';
import { generateId as createId } from './id.ts';

export const STORAGE_KEYS = { main: 'form.v1', draft: 'form.draft.v1', recovery: 'form.recovery', recoveryDraft: 'form.recovery.draft' } as const;
export type StoragePort = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
export type StorageState = { mainRaw: string | null; draftRaw: string | null };
type DraftOverlay = { format: 'FORM-DRAFT-2'; revision: string; draft: Store['draft'] };
const revisionKey = '_formRevision';

export class StorageConflictError extends Error {
  constructor() { super('Records changed in another tab. Export your current work, then reload saved data to continue.'); }
}
export function readStorageState(storage: StoragePort): StorageState {
  return { mainRaw: storage.getItem(STORAGE_KEYS.main), draftRaw: storage.getItem(STORAGE_KEYS.draft) };
}
function revisionOf(raw: string | null): string | null {
  if (!raw) return null;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') return null;
  const value = (parsed as Record<string, unknown>)[revisionKey];
  return typeof value === 'string' ? value : null;
}
function assertUnchanged(storage: StoragePort, expected: StorageState) {
  const disk = readStorageState(storage);
  if (disk.mainRaw !== expected.mainRaw || disk.draftRaw !== expected.draftRaw) throw new StorageConflictError();
}
export function readPersistedStore(state: StorageState): Store {
  const main: unknown = state.mainRaw === null ? initialStore : JSON.parse(state.mainRaw);
  if (!isStore(main)) throw new Error('Saved archive is invalid.');
  // Keep revision metadata out of exports and application state.
  const ignoredDraft = (main as Store & Record<string, unknown>)._formPreviousDraft;
  const data = { ...main } as Store & Record<string, unknown>;
  delete data[revisionKey];
  delete data._formPreviousDraft;
  const revision = revisionOf(state.mainRaw);
  if (state.draftRaw !== null && state.draftRaw !== ignoredDraft) {
    // A previous commit's overlay must never bring a completed/discarded workout back.
    let overlay: unknown;
    try { overlay = JSON.parse(state.draftRaw); }
    catch { if (revision) throw new Error('Saved workout draft is invalid.'); throw new Error('Saved draft is not valid JSON.'); }
    const wrapped = !!overlay && typeof overlay === 'object' && 'format' in overlay;
    if (wrapped) {
      const candidate = overlay as DraftOverlay;
      if (candidate.format !== 'FORM-DRAFT-2' || !revision) throw new Error('Saved workout draft does not match the archive.');
      if (candidate.revision === revision) data.draft = candidate.draft;
    } else if (!revision) {
      // Older releases used a bare draft and an archive with draft:null.
      data.draft = overlay as Store['draft'];
    }
  }
  if (!isStore(data)) throw new Error('Saved workout draft is invalid.');
  return data;
}
export function protectedStorageText(state: StorageState): string | null {
  if (state.draftRaw === null) return state.mainRaw;
  try { return JSON.stringify(readPersistedStore(state), null, 2); }
  catch { return JSON.stringify({ app: 'FORM recovery', archive: state.mainRaw, draft: state.draftRaw }, null, 2); }
}

/** The single archive setItem is the commit point. Cleanup cannot invalidate a committed snapshot. */
export function commitStore(storage: StoragePort, data: Store, expected?: StorageState, recovery = false): StorageState {
  if (!isStore(data)) throw new Error('The records contain invalid data.');
  const before = readStorageState(storage);
  if (expected) assertUnchanged(storage, expected);
  const oldRecovery = recovery ? storage.getItem(STORAGE_KEYS.recovery) : null;
  const mainRaw = JSON.stringify({ ...data, [revisionKey]: createId(), ...(before.draftRaw !== null ? { _formPreviousDraft: before.draftRaw } : {}) });
  try {
    if (recovery && (before.mainRaw !== null || before.draftRaw !== null)) {
      let previous = before.mainRaw ?? JSON.stringify(initialStore);
      try { previous = JSON.stringify(readPersistedStore(before)); } catch { previous = protectedStorageText(before) ?? previous; }
      storage.setItem(STORAGE_KEYS.recovery, previous);
    }
    storage.setItem(STORAGE_KEYS.main, mainRaw);
  } catch (cause) {
    // A failed import must not consume the only backup from a prior successful restore.
    if (recovery && oldRecovery !== null) {
      try {
        storage.setItem(STORAGE_KEYS.recovery, oldRecovery);
      } catch { /* Storage may have become entirely inaccessible; current archive remains untouched. */ }
    }
    throw cause;
  }
  if (recovery && (before.mainRaw !== null || before.draftRaw !== null)) {
    try { storage.removeItem(STORAGE_KEYS.recoveryDraft); } catch { /* New recovery is self-contained. */ }
  }
  let draftRaw = before.draftRaw;
  try { storage.removeItem(STORAGE_KEYS.draft); draftRaw = null; } catch { /* Stale revision is harmless. */ }
  return { mainRaw, draftRaw };
}

/** Live input writes stay small; every overlay is tied to its exact committed archive revision. */
export function commitDraft(storage: StoragePort, data: Store, expected: StorageState): StorageState {
  if (!isStore(data)) throw new Error('The workout contains invalid data.');
  assertUnchanged(storage, expected);
  const revision = revisionOf(expected.mainRaw);
  if (!revision) return commitStore(storage, data, expected);
  const draftRaw = JSON.stringify({ format: 'FORM-DRAFT-2', revision, draft: data.draft } satisfies DraftOverlay);
  storage.setItem(STORAGE_KEYS.draft, draftRaw);
  return { mainRaw: expected.mainRaw, draftRaw };
}

export function readRecoveryStore(storage: StoragePort): Store | null {
  const raw = storage.getItem(STORAGE_KEYS.recovery);
  if (raw === null) return null;
  try {
    // Recovery archives written by this release already include the active draft.
    const value: unknown = JSON.parse(raw);
    return isStore(value) ? value : null;
  } catch { return null; }
}
export function readRecoveryText(storage: StoragePort): string | null {
  const archive = storage.getItem(STORAGE_KEYS.recovery);
  if (archive === null) return null;
  if (readRecoveryStore(storage)) return archive;
  try {
    const bundle = JSON.parse(archive);
    if (bundle?.app === 'FORM recovery' && 'archive' in bundle && 'draft' in bundle) return archive;
  } catch { /* Older recovery archives may contain unreadable raw JSON. */ }
  const draft = storage.getItem(STORAGE_KEYS.recoveryDraft);
  return draft !== null ? JSON.stringify({ app: 'FORM recovery', archive, draft }, null, 2) : archive;
}
