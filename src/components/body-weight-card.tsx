'use client';

import DateInput from './date-input';

import { useState } from 'react';
import { Plus, Scale, Trash2, X } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { dateKey, type BodyWeightEntry } from '@/lib/training';
import { displayToKg, formatWeight, kgToDisplay, type WeightUnit } from '@/lib/units';

type Props = {
  entries: BodyWeightEntry[];
  profileWeightKg?: number;
  unit: WeightUnit;
  canEdit: boolean;
  onLog: (date: string, weightKg: number) => void;
  onDelete: (date: string) => void;
};

export default function BodyWeightCard({
  entries,
  profileWeightKg,
  unit,
  canEdit,
  onLog,
  onDelete,
}: Props) {
  const reduceMotion = useReducedMotion();
  const [adding, setAdding] = useState(false);
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null);
  const [date, setDate] = useState(dateKey());
  const latestKg = entries[entries.length - 1]?.weightKg ?? profileWeightKg;
  const [input, setInput] = useState(latestKg ? String(kgToDisplay(latestKg, unit)) : '');

  const chartData = entries.slice(-20).map(e => ({
    date: e.date.slice(5),
    fullDate: e.date,
    weight: Number(kgToDisplay(e.weightKg, unit).toFixed(1)),
  }));

  const deltaKg =
    entries.length >= 2
      ? entries[entries.length - 1].weightKg - entries[Math.max(0, entries.length - 8)].weightKg
      : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const val = Number(input);
    if (!Number.isFinite(val) || val <= 0 || !date) return;
    const kg = Math.round(displayToKg(val, unit) * 10) / 10;
    if (kg < 20 || kg > 400) return;
    onLog(date, kg);
    setAdding(false);
  }

  return (
    <section className="panel body-weight-card">
      <div className="section-heading">
        <div>
          <h3>Body weight trend</h3>
          <p>
            {latestKg !== undefined
              ? `Latest: ${formatWeight(latestKg, unit)}${
                  deltaKg !== null
                    ? ` · ${deltaKg > 0 ? '+' : ''}${kgToDisplay(deltaKg, unit).toFixed(1)} ${unit} recent`
                    : ''
                }`
              : 'Track body weight over time alongside your training.'}
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          disabled={!canEdit}
          onClick={() => {
            setDate(dateKey());
            setInput(latestKg ? String(kgToDisplay(latestKg, unit)) : '');
            setAdding(a => !a);
          }}
        >
          <Plus size={15} /> {adding ? 'Cancel' : 'Log weight'}
        </button>
      </div>

      {adding && (
        <form className="bw-form" onSubmit={submit}>
          <DateInput
            aria-label="Body weight date"
            max={dateKey()}
            value={date}
            required
            onChange={e => setDate(e.target.value)}
          />
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="20"
            max="800"
            placeholder={`Weight (${unit})`}
            value={input}
            required
            onChange={e => setInput(e.target.value)}
          />
          <button type="submit" className="primary">
            Save
          </button>
        </form>
      )}

      {chartData.length >= 2 ? (
        <div className="chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="#2a2d2a" vertical={false} strokeDasharray="3 5" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#92958d', fontSize: 10 }} />
              <YAxis
                domain={['dataMin - 1', 'dataMax + 1']}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#92958d', fontSize: 10 }}
              />
              <Tooltip contentStyle={{ background: '#242822', border: '1px solid #454d3e', borderRadius: 10 }} />
              <Line
                type="monotone"
                dataKey="weight"
                name={`Weight (${unit})`}
                stroke="#6ee7f5"
                strokeWidth={2}
                dot={{ r: 3.5, fill: '#6ee7f5' }}
                isAnimationActive={!reduceMotion}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="bw-empty">
          <Scale size={20} />
          <span>
            {entries.length === 1
              ? `1 entry logged (${formatWeight(entries[0].weightKg, unit)}). Add another entry to see your trend line.`
              : 'Log your weight periodically to visualize your trend.'}
          </span>
        </div>
      )}

      {entries.length > 0 && (
        <div className="bw-list">
          {[...entries]
            .reverse()
            .slice(0, 6)
            .map(entry => (
              <div key={entry.date} className="bw-row">
                <span>{entry.date}</span>
                <strong>{formatWeight(entry.weightKg, unit)}</strong>
                {canEdit &&
                  (confirmDeleteDate === entry.date ? (
                    <span className="bw-confirm-del">
                      <button
                        type="button"
                        className="danger-mini-btn"
                        onClick={() => {
                          onDelete(entry.date);
                          setConfirmDeleteDate(null);
                        }}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        className="icon-btn-tiny"
                        aria-label="Cancel delete"
                        onClick={() => setConfirmDeleteDate(null)}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="icon-btn-tiny"
                      aria-label={`Delete body weight for ${entry.date}`}
                      onClick={() => setConfirmDeleteDate(entry.date)}
                    >
                      <Trash2 size={13} />
                    </button>
                  ))}
              </div>
            ))}
        </div>
      )}
    </section>
  );
}
