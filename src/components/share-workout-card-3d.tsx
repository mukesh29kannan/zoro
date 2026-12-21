'use client';

import { useState } from 'react';
import { Download, RotateCw, Trophy, X } from 'lucide-react';
import type { SessionPRBadge } from '@/lib/records';
import { volume, type Session } from '@/lib/training';
import { formatVolume, formatWeight, type WeightUnit } from '@/lib/units';

type Props = {
  session: Session;
  prs: SessionPRBadge[];
  userName?: string;
  unit: WeightUnit;
  onClose: () => void;
};

function downloadCanvasCard(session: Session, prs: SessionPRBadge[], userName: string | undefined, unit: WeightUnit) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#182114');
  grad.addColorStop(0.55, '#111510');
  grad.addColorStop(1, '#0b0d0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1350);

  const glow = ctx.createRadialGradient(860, 260, 20, 860, 260, 420);
  glow.addColorStop(0, 'rgba(197, 244, 103, 0.24)');
  glow.addColorStop(1, 'rgba(197, 244, 103, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = 'rgba(197, 244, 103, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, 996, 1266);

  ctx.fillStyle = '#c5f467';
  ctx.font = '800 54px Manrope, sans-serif';
  ctx.fillText('form®', 90, 136);

  ctx.fillStyle = '#9aa88c';
  ctx.font = '700 24px DM Sans, sans-serif';
  ctx.fillText(`WORKOUT COMPLETE · ${session.date}`, 90, 195);

  ctx.fillStyle = '#f3f6ee';
  ctx.font = '800 84px Manrope, sans-serif';
  ctx.fillText(session.name, 90, 310);

  const totalSets = session.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  const vol = formatVolume(volume(session), unit);

  const stats = [
    ['VOLUME', vol],
    ['EXERCISES', String(session.exercises.length)],
    ['SETS', String(totalSets)],
  ];
  stats.forEach(([label, val], idx) => {
    const x = 90 + idx * 310;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, 380, 285, 160);
    ctx.fillStyle = '#97a48a';
    ctx.font = '700 22px DM Sans, sans-serif';
    ctx.fillText(label, x + 26, 430);
    ctx.fillStyle = '#c5f467';
    ctx.font = '800 44px Manrope, sans-serif';
    ctx.fillText(val, x + 26, 500);
  });

  let y = 620;
  if (prs.length > 0) {
    ctx.fillStyle = '#c5f467';
    ctx.font = '700 26px DM Sans, sans-serif';
    ctx.fillText(`NEW PERSONAL RECORDS (${prs.length})`, 90, y);
    y += 48;
    for (const pr of prs.slice(0, 3)) {
      ctx.fillStyle = '#f1f3ec';
      ctx.font = '600 30px DM Sans, sans-serif';
      ctx.fillText(`★ ${pr.exercise}: ${formatWeight(pr.valueKg, unit)}`, 90, y);
      y += 48;
    }
    y += 20;
  }

  ctx.fillStyle = '#97a48a';
  ctx.font = '700 24px DM Sans, sans-serif';
  ctx.fillText('MOVEMENTS LOGGED', 90, y);
  y += 46;
  for (const ex of session.exercises.slice(0, 6)) {
    ctx.fillStyle = '#e5ece0';
    ctx.font = '600 28px DM Sans, sans-serif';
    ctx.fillText(`• ${ex.name} (${ex.sets.length} sets)`, 90, y);
    y += 44;
  }

  ctx.fillStyle = '#90958b';
  ctx.font = '600 24px DM Sans, sans-serif';
  ctx.fillText(
    `${userName ? `${userName} · ` : ''}Built by you · Created by Mukesh Kannan for free`,
    90,
    1255
  );

  const link = document.createElement('a');
  link.download = `form-workout-${session.date}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export default function ShareWorkoutCard3D({ session, prs, userName, unit, onClose }: Props) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 50 });
  const [flipped, setFlipped] = useState(false);

  const totalSets = session.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);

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
      <div className="card3d-modal" role="dialog" aria-modal="true" aria-label="3D Workout Summary Card" onClick={e => e.stopPropagation()}>
        <div className="card3d-top-bar">
          <span className="eyebrow">MOVE POINTER TO TILT IN 3D</span>
          <button type="button" className="icon-button" aria-label="Close 3D card" onClick={onClose}>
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
            <div className="card3d-face card3d-front">
              <div
                className="card3d-sheen"
                style={{
                  background: `radial-gradient(circle at ${tilt.px}% ${tilt.py}%, rgba(197,244,103,0.28), transparent 55%)`,
                }}
              />
              <div className="card3d-head">
                <span className="card3d-brand">f<span>o</span>rm®</span>
                <span className="card3d-date">{session.date}</span>
              </div>
              <div className="card3d-eyebrow">WORKOUT COMPLETE</div>
              <h3 className="card3d-title">{session.name}</h3>
              {session.note && <p className="card3d-note">“{session.note}”</p>}

              <div className="card3d-stats">
                <div>
                  <span>VOLUME</span>
                  <strong>{formatVolume(volume(session), unit)}</strong>
                </div>
                <div>
                  <span>SETS</span>
                  <strong>{totalSets}</strong>
                </div>
                <div>
                  <span>MOVES</span>
                  <strong>{session.exercises.length}</strong>
                </div>
              </div>

              {prs.length > 0 && (
                <div className="card3d-prs">
                  <div className="card3d-pr-head">
                    <Trophy size={14} /> {prs.length} NEW PR{prs.length === 1 ? '' : 'S'}
                  </div>
                  {prs.slice(0, 3).map(pr => (
                    <span key={`${pr.exercise}-${pr.kind}`}>
                      {pr.exercise} · {formatWeight(pr.valueKg, unit)}
                    </span>
                  ))}
                </div>
              )}

              <div className="card3d-foot">
                <span>{userName ? `${userName} · Personal space` : 'Personal training space'}</span>
                <span>Created by Mukesh Kannan for free</span>
              </div>
            </div>

            {/* Back Face */}
            <div className="card3d-face card3d-back">
              <div className="card3d-head">
                <span className="card3d-brand">f<span>o</span>rm®</span>
                <span className="card3d-date">BREAKDOWN</span>
              </div>
              <div className="card3d-back-list">
                {session.exercises.map(ex => (
                  <div key={ex.name} className="card3d-back-row">
                    <b>{ex.name}</b>
                    <span>
                      {ex.sets.map(s => `${formatWeight(s.weight, unit)} × ${s.reps}`).join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
              <div className="card3d-foot">
                <span>{session.durationMinutes ? `${session.durationMinutes} min session` : session.date}</span>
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
            onClick={() => downloadCanvasCard(session, prs, userName, unit)}
          >
            <Download size={16} /> Download PNG
          </button>
        </div>
      </div>
    </div>
  );
}
