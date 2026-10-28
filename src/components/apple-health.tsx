'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, Check, FileUp, Heart, ShieldCheck, X } from 'lucide-react';
import { dateKey } from '@/lib/training';
import { parseHealthFile, parseHealthSummary, type HealthPreview, type HealthSnapshot } from '@/lib/health-import';

export default function AppleHealth({ health, ready, onImport }: { health?: HealthSnapshot; ready: boolean; onImport: (incoming: HealthSnapshot, importSteps: boolean) => boolean }) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState('30');
  const [preview, setPreview] = useState<HealthPreview | null>(null);
  const [source, setSource] = useState('');
  const [replaceSteps, setReplaceSteps] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => { abortRef.current?.abort(); request.current++; }, []);
  const today = dateKey();
  const summary = health?.days[today];
  const group = preview && source ? preview.sources[source] : undefined;
  const dates = Object.keys(group?.days ?? {}).sort();
  function reset() { abortRef.current?.abort(); request.current++; setPreview(null); setSource(''); setError(''); setMessage(''); setBusy(false); setProgress(0); if (inputRef.current) inputRef.current.value = ''; }
  async function readFile(file?: File) {
    if (!file) return;
    const id = ++request.current;
    abortRef.current?.abort();
    const controller = new AbortController(); abortRef.current = controller;
    setProgress(0);
    setBusy(true); setError(''); setMessage(''); setPreview(null); setSource('');
    try {
      if (/\.zip$/i.test(file.name)) throw new Error('In Files, tap the exported ZIP to unzip it. Open apple_health_export, then select export.xml here.');
      if (!/\.(xml|json)$/i.test(file.name)) throw new Error('Choose export.xml or a daily-summary .json file.');
      const start = new Date(); start.setDate(start.getDate() - Number(range) + 1);
      const parsed = /\.json$/i.test(file.name)
        ? parseHealthSummary(await file.text(), dateKey(start), today)
        : await parseHealthFile(file, dateKey(start), today, { signal: controller.signal, onProgress: value => { if (id === request.current) setProgress(value); } });
      if (id !== request.current) return;
      setPreview(parsed);
      const sources = Object.keys(parsed.sources);
      if (sources.length === 1) setSource(sources[0]);
    } catch (e) { if (id === request.current) setError(e instanceof Error ? e.message : 'The file could not be read.'); }
    finally { if (id === request.current) setBusy(false); }
  }
  function save() {
    if (!group) return;
    const ok = onImport({ source, importedAt: new Date().toISOString(), days: group.days, workouts: group.workouts }, replaceSteps);
    if (ok) { setMessage('Apple Health activity imported and saved on this device.'); setPreview(null); setSource(''); if (inputRef.current) inputRef.current.value = ''; }
    else setError('Storage is full or unavailable. This import is in memory only; use Export your data to back it up.');
  }
  function downloadSample() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ days: [{ date: today, steps: 6500, distanceKm: 4.2, activeEnergyKcal: 210 }] }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'form-health-summary-example.json'; a.click(); URL.revokeObjectURL(url);
  }
  return <section className="panel apple-health" aria-labelledby="apple-health-title">
    <div className="section-heading"><div className="health-heading"><span className="health-symbol"><Heart size={23} fill="currentColor" /></span><div><h3 id="apple-health-title">Apple Health</h3><p>{health ? `Last imported ${new Date(health.importedAt).toLocaleDateString()}` : 'Your activity, together in one place.'}</p></div></div><span className="health-mode">FILE IMPORT</span></div>
    <p className="health-intro">Bring in steps, walking/running distance, active energy and recorded workouts. Import again when you want to refresh your data.</p>
    {health && <><div className="health-stats"><div><span>IMPORTED STEPS · TODAY</span><b>{summary?.steps?.toLocaleString() ?? '—'}</b></div><div><span>DISTANCE · TODAY</span><b>{summary?.distanceKm !== undefined ? `${summary.distanceKm.toFixed(2)} km` : '—'}</b></div><div><span>ACTIVE ENERGY · TODAY</span><b>{summary?.activeEnergyKcal !== undefined ? `${Math.round(summary.activeEnergyKcal)} kcal` : '—'}</b></div></div><p className="health-source">Latest import source: {health.source}. A dash means no imported value for today.</p></>}
    <button className="secondary health-open" disabled={!ready} aria-expanded={open} aria-controls="health-import-panel" onClick={() => { if (open && busy) reset(); setOpen(!open); }}>{open ? <X size={17} /> : <FileUp size={17} />}{open ? 'Close import' : 'Import Apple Health'}</button>
    {open && <div id="health-import-panel" className="health-import-panel">
      <ol className="health-instructions"><li>On your iPhone, open <b>Health → profile picture → Export All Health Data</b>. Save the archive to Files.</li><li>In Files, tap the ZIP to unzip it. Inside <b>apple_health_export</b>, find <b>export.xml</b>.</li><li>Choose a date range below, select that file, review one source, then confirm the import.</li></ol>
      <p className="health-note"><ShieldCheck size={16} />The file is processed in this browser. FORM does not upload it. Only the selected activity summaries are saved.</p>
      <a className="source-link" href="https://support.apple.com/guide/iphone/share-your-health-data-iph5ede58c3d/ios" target="_blank" rel="noreferrer">Apple’s export instructions ↗</a>
      <div className="health-file-controls"><label>Date range<select value={range} onChange={e => { reset(); setRange(e.target.value); }}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label><label className="health-file-label">Select export.xml or summary.json<input ref={inputRef} type="file" accept=".xml,.json,.zip,application/xml,text/xml,application/json" disabled={busy} onChange={e => { void readFile(e.target.files?.[0]); }} /></label></div>
      <p className="health-small">No file-size cutoff. Large XML exports are read in chunks; keep this page open while processing. Activity is grouped by the sample’s start date. Single-source totals may differ from Apple’s combined Health totals.</p>
      {busy && <div className="health-import-progress"><label htmlFor="health-progress">Reading your activity… {progress}%</label><progress id="health-progress" max="100" value={progress} /><button className="secondary" onClick={() => { reset(); setMessage('Import cancelled. Nothing was saved.'); }}>Cancel import</button></div>}{error && <p className="error" role="alert">{error}</p>}{message && <p className="health-success" role="status"><Check size={17} />{message}</p>}
      {preview && <div className="health-preview"><label>Choose one source<select value={source} onChange={e => setSource(e.target.value)}><option value="">Select a source…</option>{Object.entries(preview.sources).map(([name, g]) => <option key={name} value={name}>{name} · {Object.keys(g.days).length} days · {g.workouts.length} workouts</option>)}</select></label><p className="health-small">Choose your iPhone for phone-recorded activity. Sources are never summed together.</p>
        {group && <><h4>Review before saving</h4><p className="health-small">{dates.length ? `${dates[0]} to ${dates[dates.length - 1]} · ${dates.length} activity days` : 'No daily metrics for this source'} · {group.workouts.length} workouts</p><div className="health-preview-table"><table><thead><tr><th>Date</th><th>Steps</th><th>km</th><th>kcal</th></tr></thead><tbody>{dates.slice(-7).reverse().map(date => <tr key={date}><td>{date}</td><td>{group.days[date].steps?.toLocaleString() ?? '—'}</td><td>{group.days[date].distanceKm?.toFixed(2) ?? '—'}</td><td>{group.days[date].activeEnergyKcal !== undefined ? Math.round(group.days[date].activeEnergyKcal!) : '—'}</td></tr>)}</tbody></table></div><p className="health-small">Showing up to 7 latest days. All {dates.length} selected days will be imported.</p><label className="health-checkbox"><input type="checkbox" checked={replaceSteps} onChange={e => setReplaceSteps(e.target.checked)} /><span>Use imported steps in my dashboard. Replace existing step totals for matching dates.</span></label><p className="health-small">Daily summaries replace previous imports for the same dates. Recorded workouts are listed separately from your gym logs and do not add to lifting volume.</p><button className="primary" onClick={save}><Check size={17} />Confirm import</button></>}
        {preview.skipped > 0 && <p className="health-small">{preview.skipped} activity records with unsupported units or values were skipped.</p>}
      </div>}
      <details className="health-shortcut"><summary>Use a smaller file from Apple Shortcuts</summary><p>In Shortcuts, use <b>Find Health Samples</b> filtered to Steps for a single calendar day. Sum their values, format the date as <b>yyyy-MM-dd</b>, and save a JSON text file using this structure. For multiple sources, filter to one source where available or ensure the total is already deduplicated.</p><pre>{'{"days":[{"date":"2026-10-29","steps":6500}]}'}</pre><p>You may also include <b>distanceKm</b> and <b>activeEnergyKcal</b> as daily totals. This is a file-import format; the website does not run or schedule the Shortcut.</p><button className="text-button" onClick={downloadSample}><ArrowDownToLine size={15} />Download example JSON</button><small>Example values are fictional. Replace them with your own totals before importing.</small></details>
    </div>}
    {health && health.workouts.length > 0 && <details className="health-workouts"><summary>Imported workouts · {health.workouts.length}</summary>{health.workouts.slice(0, 20).map(w => <div key={w.id}><b>{w.type}</b><span>{w.date} · {w.minutes} min</span></div>)}{health.workouts.length > 20 && <p className="health-small">Showing the latest 20 of {health.workouts.length} saved workouts.</p>}</details>}
  </section>;
}
