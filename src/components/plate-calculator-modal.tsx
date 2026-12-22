'use client';

import { useMemo, useState } from 'react';
import { calculatePlates, displayToKg, kgToDisplay, type WeightUnit } from '@/lib/units';
import Sheet from './sheet';

type Props = {
  initialWeightKg: number;
  unit: WeightUnit;
  defaultBarWeightKg?: number;
  onClose: () => void;
};

function plateColor(plate: number, unit: WeightUnit): string {
  if (unit === 'kg') {
    if (plate >= 25) return '#e5484d';
    if (plate >= 20) return '#3b82f6';
    if (plate >= 15) return '#eab308';
    if (plate >= 10) return '#22c55e';
    if (plate >= 5) return '#e5e7eb';
    return '#8e9688';
  }
  if (plate >= 45) return '#3b82f6';
  if (plate >= 35) return '#eab308';
  if (plate >= 25) return '#22c55e';
  if (plate >= 10) return '#e5e7eb';
  return '#8e9688';
}

export default function PlateCalculatorModal({ initialWeightKg, unit, defaultBarWeightKg = 20, onClose }: Props) {
  const [target, setTarget] = useState(
    String(initialWeightKg > 0 ? kgToDisplay(initialWeightKg, unit) : unit === 'kg' ? 60 : 135)
  );
  const [barWeightKg, setBarWeightKg] = useState(defaultBarWeightKg);

  const result = useMemo(() => {
    const val = Number(target);
    const kg = target.trim() && Number.isFinite(val) && val >= 0 ? displayToKg(val, unit) : NaN;
    return calculatePlates(kg, unit, barWeightKg);
  }, [target, unit, barWeightKg]);

  const achieved = Math.round((result.barWeight + result.perSide.reduce((s, p) => s + p, 0) * 2) * 10) / 10;
  const standardBars = unit === 'kg' ? [20, 15, 10] : [45, 35, 25].map(value => displayToKg(value, 'lbs'));
  const barChoices = [...new Set([defaultBarWeightKg, ...standardBars])].map(kg => ({ kg, label: `${kgToDisplay(kg, unit)} ${unit}` }));

  return (
    <Sheet title="Barbell plate calculator" onClose={onClose}>
      <div className="premium-stack">
        <div className="eyebrow">QUICK BAR LOADING</div>
        <h2 className="premium-h2">Plate calculator</h2>

        <label className="premium-field">
          <span>Target total weight ({unit})</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max={kgToDisplay(2000, unit)}
            step={unit === 'kg' ? '2.5' : '5'}
            value={target}
            onChange={e => setTarget(e.target.value)}
          />
        </label>

        <div className="premium-field">
          <span>Barbell weight</span>
          <div className="chip-row">
            {barChoices.map(b => (
              <button
                type="button"
                key={b.kg}
                className={`chip-btn ${barWeightKg === b.kg ? 'active' : ''}`}
                onClick={() => setBarWeightKg(b.kg)}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {result.invalid && <p className="error" role="alert">Enter a total from 0 to {kgToDisplay(2000, unit)} {unit}.</p>}
        {result.belowBar && <p className="feature-muted" role="status">This target is lighter than the selected bar. Choose a lighter bar before adding plates.</p>}
        <div className="plate-visual-card">
          <div className="barbell-diagram" aria-hidden="true">
            <div className="bar-shaft" />
            <div className="bar-collar" />
            <div className="plate-stack">
              {result.perSide.length > 0 ? (
                result.perSide.map((p, idx) => (
                  <div
                    key={`${p}-${idx}`}
                    className="plate-disc"
                    style={{
                      height: `${Math.max(36, Math.min(82, 34 + (unit === 'kg' ? p * 1.9 : p * 1.05)))}px`,
                      background: plateColor(p, unit),
                    }}
                    title={`${p} ${unit}`}
                  />
                ))
              ) : (
                <span className="plate-empty-label">Bar only</span>
              )}
            </div>
            <div className="bar-sleeve-tip" />
          </div>

          <div className="plate-summary">
            <div>
              <span className="eyebrow">EACH SIDE</span>
              <strong>
                {result.perSide.length > 0
                  ? result.perSide.map(p => `${p} ${unit}`).join(' + ')
                  : 'No plates needed'}
              </strong>
            </div>
            <div className="plate-total-badge">
              <span>Achieved</span>
              <strong>
                {achieved} {unit}
              </strong>
            </div>
          </div>
          {result.remainder > 0 && (
            <p className="feature-muted">
              Closest standard plate load is {result.remainder} {unit} below target.
            </p>
          )}
        </div>
      </div>
    </Sheet>
  );
}
