'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronRight, Plus, Search, Trash2, TrendingUp, Trophy, X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { ExercisePhotos, exerciseCatalog, type Guide } from './exercise-media';
import { exerciseInsights } from '@/lib/programs';
import { exerciseRecords } from '@/lib/records';
import type { CustomExercise, Session } from '@/lib/training';
import { formatVolume, formatWeight, kgToDisplay, type WeightUnit } from '@/lib/units';
import Sheet from './sheet';
import { formatDuration } from '../../packages/form-core/exercise-metrics';

export function buildMergedCatalog(
  customExercises: CustomExercise[] = []
): Record<string, Guide & { custom?: boolean }> {
  const merged: Record<string, Guide & { custom?: boolean }> = { ...exerciseCatalog };
  for (const c of customExercises) {
    merged[c.name] = {
      id: `custom-${c.name}`,
      muscles: c.muscles,
      equipment: c.equipment,
      environments: c.environments ?? ['gym'],
      instructions: c.instructions?.length ? c.instructions : ['Custom exercise added by you.'],
      images: [],
      custom: true,
    };
  }
  return merged;
}

export function ExerciseDetails({
  name,
  sessions,
  customExercises = [],
  unit = 'kg',
  onDeleteCustom,
  onClose,
}: {
  name: string;
  sessions: Session[];
  customExercises?: CustomExercise[];
  unit?: WeightUnit;
  onDeleteCustom?: (name: string) => void;
  onClose: () => void;
}) {
  const merged = useMemo(() => buildMergedCatalog(customExercises), [customExercises]);
  const guide = merged[name];
  const insights = useMemo(() => exerciseInsights(name, sessions), [name, sessions]);
  const records = useMemo(() => exerciseRecords(name, sessions), [name, sessions]);
  const reduceMotion = useReducedMotion();

  const chartHistory = useMemo(
    () =>
      insights.history.map(h => ({
        ...h,
        bestDisplay: Number(kgToDisplay(h.best, unit).toFixed(1)),
        secondsDisplay: h.bestSeconds,
      })),
    [insights.history, unit]
  );

  return (
    <Sheet title={name} onClose={onClose} wide>
      <div className="exercise-detail">
        <div className="eyebrow">{guide?.custom ? 'CUSTOM MOVEMENT' : 'KNOW YOUR MOVEMENT'}</div>
        <h2>{name}</h2>
        <div className="exercise-tags">
          <span>{guide?.equipment ?? 'Saved exercise'}</span>
          {guide?.muscles.map(m => (
            <span key={m}>{m}</span>
          ))}
          {guide?.environments?.includes('home') && <span>Home-friendly · check equipment</span>}
          {guide?.custom && <span>Custom</span>}
        </div>

        {!guide?.custom && <ExercisePhotos name={name} />}

        {guide?.custom && onDeleteCustom && (
          <button
            type="button"
            className="secondary"
            style={{ marginBottom: 14 }}
            onClick={() => onDeleteCustom(name)}
          >
            <Trash2 size={15} /> Delete custom exercise
          </button>
        )}

        <section className="detail-section">
          <h3>How to do it</h3>
          <ol className="instruction-list">
            {guide?.instructions.map((text, i) => <li key={i}>{text}</li>) ?? (
              <li>A technique guide is not available for this saved exercise.</li>
            )}
          </ol>
          {guide && !guide.custom && (
            <a
              className="source-link"
              href={`https://github.com/yuhonas/free-exercise-db/blob/main/exercises/${guide.id}.json`}
              target="_blank"
              rel="noreferrer"
            >
              Photo & technique source · Free Exercise DB ↗
            </a>
          )}
        </section>

        {records && records.bestWeightKg > 0 && (
          <section className="detail-section pr-highlight-box">
            <div className="section-heading">
              <div>
                <h3>Personal records</h3>
                <p>Best weight and Epley estimated 1-rep max.</p>
              </div>
              <Trophy size={20} color="#c5f467" />
            </div>
            <div className="insight-grid">
              <div>
                <span>BEST WEIGHT</span>
                <strong>
                  {formatWeight(records.bestWeightKg, unit)}
                  <small> × {records.bestWeightReps}</small>
                </strong>
              </div>
              <div>
                <span>EST. 1RM</span>
                <strong>{formatWeight(records.best1RMKg, unit)}</strong>
              </div>
              <div>
                <span>BEST SET VOL</span>
                <strong>{formatVolume(records.bestSetVolumeKg, unit)}</strong>
              </div>
              <div>
                <span>PR DATE</span>
                <strong>{records.bestWeightDate}</strong>
              </div>
            </div>
          </section>
        )}

        <section className="detail-section">
          <div className="section-heading">
            <div>
              <h3>Your progress</h3>
              <p>Completed working sets only. Warm-ups are excluded.</p>
            </div>
            <TrendingUp size={20} />
          </div>
          <div className="insight-grid">
            <div>
              <span>WORKOUTS</span>
              <strong>{insights.sessions}</strong>
            </div>
            <div>
              <span>{insights.timed ? 'TOTAL HOLD TIME' : 'TOTAL VOLUME'}</span>
              <strong>{insights.timed ? formatDuration(insights.seconds) : formatVolume(insights.volume, unit)}</strong>
            </div>
            <div>
              <span>{insights.timed ? 'LONGEST HOLD' : 'HEAVIEST SET'}</span>
              <strong>{insights.timed ? formatDuration(insights.bestSeconds) : formatWeight(insights.best, unit)}</strong>
            </div>
            <div>
              <span>{insights.timed ? 'COMPLETED SETS' : 'FIRST → LATEST LOAD'}</span>
              <strong>
                {insights.timed ? insights.sets : insights.change === null
                  ? '—'
                  : `${insights.change > 0 ? '+' : ''}${kgToDisplay(insights.change, unit).toFixed(1)} ${unit}`}
              </strong>
            </div>
          </div>
          <p className="feature-muted">
            {insights.timed ? 'Timed sets are tracked in seconds and contribute no repetition-based lifting volume or estimated one-rep max.' : `Volume = external weight × reps. A 0 ${unit} bodyweight set counts toward workouts and reps, with no estimated bodyweight volume.`}
          </p>
          {chartHistory.length ? (
            <>
              <div className="progress-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartHistory} margin={{ top: 12, right: 18, left: -14, bottom: 0 }}>
                    <CartesianGrid stroke="#38383a" vertical={false} strokeDasharray="3 5" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#98989f', fontSize: 10 }}
                      tickFormatter={d => d.slice(5)}
                    />
                    <YAxis tick={{ fill: '#98989f', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ background: '#242426', border: '1px solid #454545', borderRadius: 12 }}
                    />
                    <Line
                      name={insights.timed ? 'Longest hold (seconds)' : `Heaviest set (${unit})`}
                      type="linear"
                      dataKey={insights.timed ? 'secondsDisplay' : 'bestDisplay'}
                      stroke="#c7fa65"
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      isAnimationActive={!reduceMotion}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="history-table">
                <table>
                  <caption>Exercise history</caption>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Sets / reps or time</th>
                      <th>Best load</th>
                      <th>Volume</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...insights.history].reverse().map(h => (
                      <tr key={h.id}>
                        <td>{h.date}</td>
                        <td>
                          {h.sets} / {h.timed ? formatDuration(h.seconds) : h.reps}
                        </td>
                        <td>{formatWeight(h.best, unit)}</td>
                        <td>{formatVolume(h.volume, unit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="feature-empty">
              <TrendingUp />
              <h4>Your first session starts the story.</h4>
              <p>Complete a set of this exercise to see your history and progress here.</p>
            </div>
          )}
        </section>
      </div>
    </Sheet>
  );
}

export function ExerciseGallery({
  onView,
  selected,
  onToggle,
  customExercises = [],
  onCreateCustom,
}: {
  onView: (name: string) => void;
  selected?: string[];
  onToggle?: (name: string) => void;
  customExercises?: CustomExercise[];
  onCreateCustom?: () => void;
}) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [equipment, setEquipment] = useState('all');
  const [environment, setEnvironment] = useState('all');
  const [visibleCount, setVisibleCount] = useState(24);

  const entries = useMemo(() => Object.entries(buildMergedCatalog(customExercises)), [customExercises]);
  const muscles = useMemo(() => [...new Set(entries.flatMap(([, g]) => g.muscles))].sort(), [entries]);
  const equipmentOptions = useMemo(() => [...new Set(entries.map(([, g]) => g.equipment))].sort(), [entries]);

  const filtered = entries.filter(
    ([name, g]) =>
      `${name} ${g.muscles.join(' ')} ${g.equipment}`.toLowerCase().includes(query.toLowerCase()) &&
      (muscle === 'all' || g.muscles.includes(muscle)) &&
      (equipment === 'all' || g.equipment === equipment) &&
      (environment === 'all' || g.environments?.includes(environment))
  );

  return (
    <div className="exercise-gallery">
      <div className="gallery-top-bar">
        <div className="gallery-location" aria-label="Exercise location">
          {[
            ['all', 'All exercises'],
            ['home', 'Home-friendly'],
            ['gym', 'Gym'],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={environment === value}
              onClick={() => {
                setEnvironment(value);
                setVisibleCount(24);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {onCreateCustom && (
          <button type="button" className="secondary" onClick={onCreateCustom}>
            <Plus size={15} /> New custom exercise
          </button>
        )}
      </div>

      <div className="gallery-controls">
        <label className="gallery-search">
          <Search size={18} />
          <input
            aria-label="Search exercises"
            placeholder="Search exercises or muscles"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setVisibleCount(24);
            }}
          />
          {query && (
            <button
              type="button"
              className="search-clear-btn"
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                setVisibleCount(24);
              }}
            >
              <X size={15} />
            </button>
          )}
        </label>
        <label>
          <span className="sr-only">Filter by muscle</span>
          <select
            aria-label="Filter by muscle"
            value={muscle}
            onChange={e => {
              setMuscle(e.target.value);
              setVisibleCount(24);
            }}
          >
            <option value="all">All muscles</option>
            {muscles.map(m => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by equipment</span>
          <select
            aria-label="Filter by equipment"
            value={equipment}
            onChange={e => {
              setEquipment(e.target.value);
              setVisibleCount(24);
            }}
          >
            <option value="all">All equipment</option>
            {equipmentOptions.map(m => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>

      <p className="feature-muted">
        {filtered.length} exercises · Tap a movement for photos, technique and your progress.
      </p>

      <div className="gallery-grid">
        {filtered.slice(0, visibleCount).map(([name, g]) => (
          <article className="gallery-card" key={name}>
            <button
              type="button"
              className="gallery-preview"
              onClick={() => onView(name)}
              aria-label={`View ${name}`}
            >
              {g.custom ? (
                <div className="custom-thumb-badge">CUSTOM</div>
              ) : (
                <ExercisePhotos name={name} compact />
              )}
              <span>
                <b>{name}</b>
                <small>
                  {g.muscles.join(' · ')} · {g.equipment}
                </small>
              </span>
              <ChevronRight size={18} />
            </button>
            {onToggle && (
              <button
                type="button"
                className={`gallery-add ${selected?.includes(name) ? 'added' : ''}`}
                aria-pressed={selected?.includes(name)}
                onClick={() => onToggle(name)}
              >
                {selected?.includes(name) ? (
                  <>
                    <Check size={15} />
                    Selected
                  </>
                ) : (
                  'Add to day'
                )}
              </button>
            )}
          </article>
        ))}
      </div>

      {filtered.length > visibleCount && (
        <button
          type="button"
          className="secondary gallery-more"
          onClick={() => setVisibleCount(n => n + 24)}
        >
          Show more exercises · {Math.min(visibleCount, filtered.length)} of {filtered.length}
        </button>
      )}
      {!filtered.length && <p className="feature-empty">No exercises match. Try another search or filter.</p>}
    </div>
  );
}
