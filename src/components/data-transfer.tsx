'use client';
import { useRef, useState } from 'react';
import { ArrowDownToLine, FileUp, ShieldCheck } from 'lucide-react';
import { downloadText, parseBackup, serializeBackup } from '@/lib/backup';
import { dateKey, type Store } from '@/lib/training';
import { activeProgram } from '@/lib/programs';

export default function DataTransfer({ data, onRestore, onExport, protectedRaw }: { data: Store; onRestore: (data: Store) => boolean; onExport?: () => void; protectedRaw?: string | null }) {
  const [preview, setPreview] = useState<Store | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  async function read(file?: File) {
    if (!file) return;
    const id = ++request.current; setBusy(true); setError(''); setMessage(''); setPreview(null);
    try { const parsed = parseBackup(await file.text()); if (id === request.current) setPreview(parsed); }
    catch (e) { if (id === request.current) setError(e instanceof Error ? e.message : 'The file could not be read.'); }
    finally { if (id === request.current) setBusy(false); if (input.current) input.current.value = ''; }
  }
  function restore() {
    if (!preview) return;
    if (onRestore(preview)) { setPreview(null); setMessage('Backup restored. Your plan, history and unfinished workout are ready.'); }
    else setError('The backup could not be saved. Your current records have not been replaced.');
  }
  return <section className="data-transfer"><div className="section-heading"><div><div className="eyebrow">TAKE YOUR PROGRESS WITH YOU</div><h3>Backup & transfer</h3></div><ShieldCheck size={22} /></div><p className="feature-muted">Export on this phone, save or share the JSON file, then import it on your other device. Your profile, split, custom routines, steps, Health imports and unfinished session travel together.</p>
    <div className="transfer-actions"><button className="secondary" onClick={() => { (onExport ?? (() => downloadText(serializeBackup(data), `form-backup-${dateKey()}.json`)))(); }}><ArrowDownToLine size={18} />Export all data</button><button className="secondary" disabled={busy} onClick={() => input.current?.click()}><FileUp size={18} />{busy ? 'Reading backup…' : 'Import backup'}</button><input className="sr-only" ref={input} type="file" accept=".json,application/json" aria-label="Choose FORM backup" onChange={e => { void read(e.target.files?.[0]); }} /></div>
    {protectedRaw && <button className="text-button" onClick={() => downloadText(protectedRaw, `form-original-${dateKey()}.json`)}>Download protected original file <ArrowDownToLine size={16} /></button>}
    {error && <p className="error" role="alert">{error}</p>}{message && <p className="health-success" role="status">{message}</p>}
    {preview && <div className="backup-preview"><h4>Review your backup</h4><dl>{preview.profile && <div><dt>Profile</dt><dd>{preview.profile.name}</dd></div>}<div><dt>Training plan</dt><dd>{preview.preferences ? activeProgram(preview.preferences).name : 'Not selected yet'}</dd></div><div><dt>Completed workouts</dt><dd>{preview.sessions.length}</dd></div><div><dt>Step records</dt><dd>{Object.keys(preview.steps).length} days</dd></div><div><dt>Custom splits</dt><dd>{preview.preferences?.customPrograms.length ?? 0}</dd></div><div><dt>Unfinished workout</dt><dd>{preview.draft?.name ?? 'None'}</dd></div><div><dt>Health activity</dt><dd>{Object.keys(preview.health?.days ?? {}).length} days · {preview.health?.workouts.length ?? 0} workouts</dd></div></dl><p className="feature-muted">Restoring replaces the records on this device with this backup. Export your current data first if you want to keep both copies.</p><div className="transfer-actions"><button className="secondary" onClick={() => setPreview(null)}>Cancel</button><button className="primary" onClick={restore}>Restore this backup <FileUp size={17} /></button></div></div>}
  </section>;
}
