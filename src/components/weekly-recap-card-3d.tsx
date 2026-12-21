'use client';

import { useState } from 'react';
import { Download, Flame, Footprints, RotateCw, Sparkles, Trophy, X } from 'lucide-react';
import type { WeeklyRecapSummary } from '@/lib/coaching';
import { formatVolume, type WeightUnit } from '@/lib/units';

type Props = {
  recap: WeeklyRecapSummary;
  userName?: string;
  unit: WeightUnit;
  onClose: () => void;
};

function downloadWeeklyRecapPng(recap: WeeklyRecapSummary, userName: string | undefined, unit: WeightUnit) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#1e2b15');
  grad.addColorStop(0.5, '#121712');
  grad.addColorStop(1, '#090b08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = 'rgba(197, 244, 103, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, 996, 1266);

  ctx.fillStyle = '#c5f467';
  ctx.font = '800 54px Manrope, sans-serif';
  ctx.fillText('form®', 90, 136);

  ctx.fillStyle = '#b4c59e';
  ctx.font = '700 24px DM Sans, sans-serif';
  ctx.fillText(`WEEKLY WRAPPED · ${recap.rangeLabel.toUpperCase()}`, 90, 200);

  ctx.fillStyle = '#f3f6ee';
  ctx.font = '800 76px Manrope, sans-serif';
  ctx.fillText(`${recap.consistencyPct}% Consistent`, 90, 310);

  const cards = [
    ['WORKOUTS', String(recap.workoutsCount)],
    ['TOTAL VOLUME', formatVolume(recap.volumeKg, unit)],
    ['STEPS', recap.totalSteps.toLocaleString()],
    ['NEW PRS', String(recap.prsCount)],
  ];
  cards.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 90 + col * 465;
    const y = 390 + row * 210;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, 435, 180);
    ctx.fillStyle = '#9aa88c';
    ctx.font = '700 22px DM Sans, sans-serif';
    ctx.fillText(label, x + 30, y + 58);
    ctx.fillStyle = '#c5f467';
    ctx.font = '800 52px Manrope, sans-serif';
    ctx.fillText(val, x + 30, y + 132);
  });

  ctx.fillStyle = '#e5ece0';
  ctx.font = '700 32px DM Sans, sans-serif';
  ctx.fillText(
    recap.topMuscle
      ? `Most trained muscle: ${recap.topMuscle} (${recap.topMuscleSets} sets)`
      : 'Ready for a strong week ahead',
    90,
    890
  );
  ctx.fillStyle = '#9aa88c';
  ctx.font = '600 28px DM Sans, sans-serif';
  ctx.fillText(
    `${recap.totalSets} completed sets · ${recap.stepGoalDays}/7 step goal days hit`,
    90,
    950
  );

  ctx.fillStyle = '#90958b';
  ctx.font = '600 24px DM Sans, sans-serif';
  ctx.fillText(
    `${userName ? `${userName} · ` : ''}Created by Mukesh Kannan for free`,
    90,
    1255
  );

  const link = document.createElement('a');
  link.download = `form-weekly-recap.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export default function WeeklyRecapCard3D({ recap, userName, unit, onClose }: Props) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 50 });
  const [flipped, setFlipped] = useState(false);

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 20,
      ry: (x - 0.5) * 24,
      px: x * 100,
      py: y * 100,
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card3d-modal" role="dialog" aria-modal="true" aria-label="3D Weekly Wrapped Recap" onClick={e => e.stopPropagation()}>
        <div className="card3d-top-bar">
          <span className="eyebrow">WEEKLY WRAPPED · TILT IN 3D</span>
          <button type="button" className="icon-button" aria-label="Close weekly recap" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div
          className="card3d-stage"
          onPointerMove={onPointerMove}
          onPointerLeave={() => setTilt({ rx: 0, ry: 0, px: 50, py: 50 })}
        >
          <div
            className="card3d-body"
            style={{
              transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry + (flipped ? 180 : 0)}deg)`,
            }}
          >
            {/* Front Face */}
            <div className="card3d-face card3d-front recap-face">
              <div
                className="card3d-sheen"
                style={{
                  background: `radial-gradient(circle at ${tilt.px}% ${tilt.py}%, rgba(197,244,103,0.32), transparent 58%)`,
                }}
              />
              <div className="card3d-head">
                <span className="card3d-brand">f<span>o</span>rm®</span>
                <span className="card3d-date">{recap.rangeLabel}</span>
              </div>
              <div className="card3d-eyebrow">
                <Sparkles size={12} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                WEEKLY WRAPPED
              </div>
              <h3 className="card3d-title">{recap.consistencyPct}% consistent</h3>
              <p className="card3d-note">
                {recap.volumeDeltaKg > 0
                  ? `+${formatVolume(recap.volumeDeltaKg, unit)} vs last week`
                  : recap.workoutsCount > 0
                    ? `${recap.totalSets} hard working sets logged this week`
                    : 'A fresh 7-day slate ready to build.'}
              </p>

              <div className="card3d-stats grid-2">
                <div>
                  <span>WORKOUTS</span>
                  <strong>{recap.workoutsCount}</strong>
                </div>
                <div>
                  <span>VOLUME</span>
                  <strong>{formatVolume(recap.volumeKg, unit)}</strong>
                </div>
                <div>
                  <span>STEPS</span>
                  <strong>{recap.totalSteps.toLocaleString()}</strong>
                </div>
                <div>
                  <span>PRS HIT</span>
                  <strong>{recap.prsCount}</strong>
                </div>
              </div>

              <div className="card3d-foot">
                <span>{userName ? `${userName} · Weekly Wrapped` : 'Weekly Wrapped'}</span>
                <span>Created by Mukesh Kannan for free</span>
              </div>
            </div>

            {/* Back Face */}
            <div className="card3d-face card3d-back">
              <div className="card3d-head">
                <span className="card3d-brand">f<span>o</span>rm®</span>
                <span className="card3d-date">HIGHLIGHTS</span>
              </div>
              <div className="recap-highlights">
                <div className="recap-hl-row">
                  <Flame size={18} />
                  <div>
                    <b>Top muscle focus</b>
                    <span>
                      {recap.topMuscle
                        ? `${recap.topMuscle} · ${recap.topMuscleSets} completed sets`
                        : 'Log a workout to highlight your top muscle'}
                    </span>
                  </div>
                </div>
                <div className="recap-hl-row">
                  <Footprints size={18} />
                  <div>
                    <b>Step goal days</b>
                    <span>{recap.stepGoalDays} of 7 days reached goal</span>
                  </div>
                </div>
                <div className="recap-hl-row">
                  <Trophy size={18} />
                  <div>
                    <b>Personal records</b>
                    <span>{recap.prsCount} PR{recap.prsCount === 1 ? '' : 's'} unlocked this week</span>
                  </div>
                </div>
              </div>
              <div className="card3d-foot">
                <span>{recap.rangeLabel}</span>
                <span>form®</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card3d-actions">
          <button type="button" className="secondary" onClick={() => setFlipped(f => !f)}>
            <RotateCw size={15} /> {flipped ? 'Front' : 'Flip card'}
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => downloadWeeklyRecapPng(recap, userName, unit)}
          >
            <Download size={16} /> Download PNG
          </button>
        </div>
      </div>
    </div>
  );
}
