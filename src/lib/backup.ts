import { isStore, type Store } from './training.ts';

export function serializeBackup(data: Store) {
  return JSON.stringify({ app: 'FORM', format: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}
export function parseBackup(text: string): Store {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('This file is not valid JSON. Choose a FORM backup.'); }
  if (raw && typeof raw === 'object' && 'app' in raw) {
    const envelope = raw as { app?: string; format?: number; data?: unknown };
    if (envelope.app !== 'FORM' || envelope.format !== 1) throw new Error('This backup format is not supported.');
    raw = envelope.data;
  }
  if (!isStore(raw)) throw new Error('The backup contains invalid or unsupported data. Your current records have not been changed.');
  // Existing logs retain the original split; a new profile-only backup resumes setup.
  const hasRecords = raw.sessions.length > 0 || raw.draft !== null || raw.health !== undefined || Object.keys(raw.steps).length > 0;
  return raw.preferences || !hasRecords ? raw : { ...raw, preferences: { programId: 'hybrid', customPrograms: [] } };
}
export function downloadText(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
