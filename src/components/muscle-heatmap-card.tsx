'use client';

import { useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import { computeMuscleHeatmap, type MuscleRegion } from '@/lib/coaching';
import type { Session } from '@/lib/training';

type Props = {
  sessions: Session[];
  muscleLookup: Record<string, string[]>;
};

function heatColor(sets: number): string {
  if (sets <= 0) return '#2d302c';
  if (sets <= 3) return '#4e6728';
  if (sets <= 8) return '#89bf3f';
  return '#c5f467';
}

export default function MuscleHeatmapCard({ sessions, muscleLookup }: Props) {
  const [days, setDays] = useState<7 | 30>(7);
  const [selected, setSelected] = useState<MuscleRegion | null>(null);

  const stats = useMemo(
    () => computeMuscleHeatmap(sessions, muscleLookup, days, new Date()),
    [sessions, muscleLookup, days]
  );

  const activeRegions = useMemo(
    () => Object.values(stats).filter(m => m.sets > 0).sort((a, b) => b.sets - a.sets),
    [stats]
  );

  const pick = (region: MuscleRegion) => setSelected(prev => (prev === region ? null : region));
  const hitProps = (region: MuscleRegion) => ({
    className: 'muscle-hit',
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': `${stats[region].label}: ${stats[region].sets} sets`,
    'aria-pressed': selected === region,
    onClick: () => pick(region),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pick(region);
      }
    },
  });
  const fillOf = (region: MuscleRegion) => heatColor(stats[region].sets);
  const strokeOf = (region: MuscleRegion) => (selected === region ? '#ffffff' : '#121411');
  const strokeW = (region: MuscleRegion) => (selected === region ? 2.2 : 1);
  const activeStat = selected ? stats[selected] : null;

  return (
    <section className="panel muscle-heatmap-panel">
      <div className="section-heading">
        <div>
          <h3>Muscle heatmap</h3>
          <p>
            Click any muscle group · {activeRegions.length} region{activeRegions.length === 1 ? '' : 's'} trained
          </p>
        </div>
        <div className="range-switch">
          {([7, 30] as const).map(d => (
            <button
              type="button"
              key={d}
              className={days === d ? 'active' : ''}
              onClick={() => setDays(d)}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div className="muscle-bodies">
        <div className="muscle-body-col">
          <span className="eyebrow">FRONT</span>
          <svg width="160" height="270" viewBox="0 0 140 250" className="muscle-svg">
            <circle cx="70" cy="22" r="14" fill="#2a2d28" stroke="#3c4237" strokeWidth="1" />
            <rect x="63" y="36" width="14" height="8" rx="3" fill="#2a2d28" />
            <g {...hitProps('traps')}>
              <path d="M54 44 L63 40 L63 50 L48 52 Z" fill={fillOf('traps')} stroke={strokeOf('traps')} strokeWidth={strokeW('traps')} />
              <path d="M86 44 L77 40 L77 50 L92 52 Z" fill={fillOf('traps')} stroke={strokeOf('traps')} strokeWidth={strokeW('traps')} />
            </g>
            <g {...hitProps('shoulders')}>
              <ellipse cx="42" cy="58" rx="10" ry="11" fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
              <ellipse cx="98" cy="58" rx="10" ry="11" fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
            </g>
            <g {...hitProps('chest')}>
              <path d="M51 50 Q70 48 69 68 Q54 71 50 61 Z" fill={fillOf('chest')} stroke={strokeOf('chest')} strokeWidth={strokeW('chest')} />
              <path d="M89 50 Q70 48 71 68 Q86 71 90 61 Z" fill={fillOf('chest')} stroke={strokeOf('chest')} strokeWidth={strokeW('chest')} />
            </g>
            <g {...hitProps('biceps')}>
              <rect x="31" y="68" width="12" height="28" rx="6" fill={fillOf('biceps')} stroke={strokeOf('biceps')} strokeWidth={strokeW('biceps')} />
              <rect x="97" y="68" width="12" height="28" rx="6" fill={fillOf('biceps')} stroke={strokeOf('biceps')} strokeWidth={strokeW('biceps')} />
            </g>
            <g {...hitProps('forearms')}>
              <rect x="26" y="98" width="11" height="28" rx="5" fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
              <rect x="103" y="98" width="11" height="28" rx="5" fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
            </g>
            <g {...hitProps('abs')}>
              <rect x="56" y="72" width="12" height="11" rx="3" fill={fillOf('abs')} stroke={strokeOf('abs')} strokeWidth={strokeW('abs')} />
              <rect x="72" y="72" width="12" height="11" rx="3" fill={fillOf('abs')} stroke={strokeOf('abs')} strokeWidth={strokeW('abs')} />
              <rect x="56" y="85" width="12" height="11" rx="3" fill={fillOf('abs')} stroke={strokeOf('abs')} strokeWidth={strokeW('abs')} />
              <rect x="72" y="85" width="12" height="11" rx="3" fill={fillOf('abs')} stroke={strokeOf('abs')} strokeWidth={strokeW('abs')} />
              <rect x="58" y="98" width="10" height="12" rx="3" fill={fillOf('abs')} stroke={strokeOf('abs')} strokeWidth={strokeW('abs')} />
              <rect x="72" y="98" width="10" height="12" rx="3" fill={fillOf('abs')} stroke={strokeOf('abs')} strokeWidth={strokeW('abs')} />
            </g>
            <g {...hitProps('quads')}>
              <path d="M51 116 L68 116 L66 172 L53 172 Q46 144 51 116 Z" fill={fillOf('quads')} stroke={strokeOf('quads')} strokeWidth={strokeW('quads')} />
              <path d="M89 116 L72 116 L74 172 L87 172 Q94 144 89 116 Z" fill={fillOf('quads')} stroke={strokeOf('quads')} strokeWidth={strokeW('quads')} />
            </g>
            <g {...hitProps('calves')}>
              <path d="M53 178 L65 178 L63 228 L55 228 Q49 202 53 178 Z" fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
              <path d="M87 178 L75 178 L77 228 L85 228 Q91 202 87 178 Z" fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
            </g>
          </svg>
        </div>

        <div className="muscle-body-col">
          <span className="eyebrow">BACK</span>
          <svg width="160" height="270" viewBox="0 0 140 250" className="muscle-svg">
            <circle cx="70" cy="22" r="14" fill="#2a2d28" stroke="#3c4237" strokeWidth="1" />
            <rect x="63" y="36" width="14" height="8" rx="3" fill="#2a2d28" />
            <g {...hitProps('traps')}>
              <path d="M50 48 L70 38 L90 48 L78 62 L62 62 Z" fill={fillOf('traps')} stroke={strokeOf('traps')} strokeWidth={strokeW('traps')} />
            </g>
            <g {...hitProps('shoulders')}>
              <ellipse cx="42" cy="58" rx="10" ry="11" fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
              <ellipse cx="98" cy="58" rx="10" ry="11" fill={fillOf('shoulders')} stroke={strokeOf('shoulders')} strokeWidth={strokeW('shoulders')} />
            </g>
            <g {...hitProps('back')}>
              <rect x="57" y="61" width="26" height="24" rx="5" fill={fillOf('back')} stroke={strokeOf('back')} strokeWidth={strokeW('back')} />
            </g>
            <g {...hitProps('lats')}>
              <path d="M48 63 L57 63 L57 96 L50 92 Q45 78 48 63 Z" fill={fillOf('lats')} stroke={strokeOf('lats')} strokeWidth={strokeW('lats')} />
              <path d="M92 63 L83 63 L83 96 L90 92 Q95 78 92 63 Z" fill={fillOf('lats')} stroke={strokeOf('lats')} strokeWidth={strokeW('lats')} />
            </g>
            <g {...hitProps('lowerBack')}>
              <rect x="58" y="87" width="24" height="20" rx="5" fill={fillOf('lowerBack')} stroke={strokeOf('lowerBack')} strokeWidth={strokeW('lowerBack')} />
            </g>
            <g {...hitProps('triceps')}>
              <rect x="31" y="68" width="12" height="28" rx="6" fill={fillOf('triceps')} stroke={strokeOf('triceps')} strokeWidth={strokeW('triceps')} />
              <rect x="97" y="68" width="12" height="28" rx="6" fill={fillOf('triceps')} stroke={strokeOf('triceps')} strokeWidth={strokeW('triceps')} />
            </g>
            <g {...hitProps('forearms')}>
              <rect x="26" y="98" width="11" height="28" rx="5" fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
              <rect x="103" y="98" width="11" height="28" rx="5" fill={fillOf('forearms')} stroke={strokeOf('forearms')} strokeWidth={strokeW('forearms')} />
            </g>
            <g {...hitProps('glutes')}>
              <ellipse cx="60" cy="122" rx="12" ry="13" fill={fillOf('glutes')} stroke={strokeOf('glutes')} strokeWidth={strokeW('glutes')} />
              <ellipse cx="80" cy="122" rx="12" ry="13" fill={fillOf('glutes')} stroke={strokeOf('glutes')} strokeWidth={strokeW('glutes')} />
            </g>
            <g {...hitProps('hamstrings')}>
              <path d="M50 135 L67 135 L65 174 L53 174 Z" fill={fillOf('hamstrings')} stroke={strokeOf('hamstrings')} strokeWidth={strokeW('hamstrings')} />
              <path d="M90 135 L73 135 L75 174 L87 174 Z" fill={fillOf('hamstrings')} stroke={strokeOf('hamstrings')} strokeWidth={strokeW('hamstrings')} />
            </g>
            <g {...hitProps('calves')}>
              <path d="M53 178 L65 178 L63 228 L55 228 Q49 202 53 178 Z" fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
              <path d="M87 178 L75 178 L77 228 L85 228 Q91 202 87 178 Z" fill={fillOf('calves')} stroke={strokeOf('calves')} strokeWidth={strokeW('calves')} />
            </g>
          </svg>
        </div>
      </div>

      {activeStat ? (
        <div className="muscle-inspector">
          <div className="muscle-inspector-top">
            <strong>{activeStat.label}</strong>
            <span className="lime-text">
              {activeStat.sets} completed set{activeStat.sets === 1 ? '' : 's'}
            </span>
          </div>
          <p>
            {activeStat.exercises.length > 0
              ? activeStat.exercises.join(' · ')
              : `No working sets logged for ${activeStat.label.toLowerCase()} in the last ${days} days.`}
          </p>
        </div>
      ) : activeRegions.length > 0 ? (
        <div className="chip-row">
          {activeRegions.slice(0, 6).map(r => (
            <button
              type="button"
              key={r.region}
              className="chip-btn small"
              onClick={() => pick(r.region)}
            >
              <Flame size={11} /> {r.label} · {r.sets}
            </button>
          ))}
        </div>
      ) : (
        <p className="feature-muted">Log workouts to light up trained muscle groups in real time.</p>
      )}

      <div className="muscle-legend" aria-hidden="true">
        <span><i style={{ background: '#2d302c' }} />0</span>
        <span><i style={{ background: '#4e6728' }} />1–3</span>
        <span><i style={{ background: '#89bf3f' }} />4–8</span>
        <span><i style={{ background: '#c5f467' }} />9+ sets</span>
      </div>
    </section>
  );
}
