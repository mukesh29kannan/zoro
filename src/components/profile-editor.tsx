'use client';

import DateInput from './date-input';

import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, UserRound } from 'lucide-react';
import { dateKey, type Store } from '@/lib/training';
import { displayToKg, kgToDisplay, type WeightUnit } from '@/lib/units';
import {
  cmToFeetInches,
  feetInchesToCm,
  isProfile,
  profileFacts,
  type HeightUnit,
  type Profile,
} from '@/lib/profile';
import DataTransfer from './data-transfer';

export function ProfileSummary({ profile }: { profile?: Profile }) {
  if (!profile) return null;
  return (
    <div className="profile-summary">
      <span className="profile-summary-icon">
        <UserRound size={20} />
      </span>
      <div>
        <b>{profile.name}</b>
        <span>{profileFacts(profile) || 'Your personal training space'}</span>
      </div>
    </div>
  );
}

export default function ProfileEditor({
  profile,
  defaultWeightUnit = 'kg',
  onSave,
  firstTime = false,
  data,
  onRestore,
  recoveryData,
  recoveryRaw,
}: {
  profile?: Profile;
  defaultWeightUnit?: WeightUnit;
  onSave: (profile: Profile) => void;
  firstTime?: boolean;
  data?: Store;
  onRestore?: (data: Store) => boolean;
  recoveryData?: Store | null;
  recoveryRaw?: string | null;
}) {
  const [name, setName] = useState(profile?.name ?? '');
  const [dob, setDob] = useState(profile?.dob ?? '');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>(profile?.heightUnit ?? 'cm');
  const initialFtIn = profile?.heightCm !== undefined ? cmToFeetInches(profile.heightCm) : null;
  const [heightCmInput, setHeightCmInput] = useState(profile?.heightCm?.toString() ?? '');
  const [heightFeet, setHeightFeet] = useState(initialFtIn ? String(initialFtIn.feet) : '');
  const [heightInches, setHeightInches] = useState(initialFtIn ? String(initialFtIn.inches) : '');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(defaultWeightUnit);
  const [weight, setWeight] = useState(
    profile?.weightKg !== undefined ? String(kgToDisplay(profile.weightKg, defaultWeightUnit)) : ''
  );
  const [error, setError] = useState('');

  function switchWeightUnit(nextUnit: WeightUnit) {
    if (nextUnit === weightUnit) return;
    const parsed = Number(weight.trim());
    if (weight.trim() && Number.isFinite(parsed) && parsed > 0) {
      const kg = displayToKg(parsed, weightUnit);
      setWeight(String(kgToDisplay(kg, nextUnit)));
    }
    setWeightUnit(nextUnit);
    setError('');
  }

  function switchHeightUnit(nextUnit: HeightUnit) {
    if (nextUnit === heightUnit) return;
    if (nextUnit === 'ft') {
      const cm = Number(heightCmInput.trim());
      if (heightCmInput.trim() && Number.isFinite(cm) && cm > 0) {
        const { feet, inches } = cmToFeetInches(cm);
        setHeightFeet(String(feet));
        setHeightInches(String(inches));
      }
    } else {
      const hasFt = heightFeet.trim().length > 0 || heightInches.trim().length > 0;
      if (hasFt) {
        const ft = Number(heightFeet.trim() || 0);
        const inch = Number(heightInches.trim() || 0);
        if (Number.isFinite(ft) && Number.isFinite(inch) && (ft > 0 || inch > 0)) {
          setHeightCmInput(String(feetInchesToCm(ft, inch)));
        }
      }
    }
    setHeightUnit(nextUnit);
    setError('');
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let resolvedHeightCm: number | undefined;
    if (heightUnit === 'cm') {
      if (heightCmInput.trim()) resolvedHeightCm = Number(heightCmInput);
    } else {
      const hasFt = heightFeet.trim().length > 0;
      const hasIn = heightInches.trim().length > 0;
      if (hasFt || hasIn) {
        const ft = Number(heightFeet.trim() || 0);
        const inch = Number(heightInches.trim() || 0);
        if (!Number.isFinite(ft) || !Number.isFinite(inch) || ft < 1 || ft > 9 || inch < 0 || inch >= 12) {
          setError('Enter a valid height in feet (1–9 ft) and inches (0–11 in), or leave both blank.');
          return;
        }
        resolvedHeightCm = feetInchesToCm(ft, inch);
      }
    }

    const resolvedWeightKg = weight.trim()
      ? Math.round(displayToKg(Number(weight), weightUnit) * 10) / 10
      : undefined;

    const next: Profile = {
      name: name.trim(),
      ...(dob ? { dob } : {}),
      ...(resolvedHeightCm !== undefined ? { heightCm: resolvedHeightCm } : {}),
      ...(heightUnit === 'ft' ? { heightUnit: 'ft' as const } : {}),
      ...(resolvedWeightKg !== undefined ? { weightKg: resolvedWeightKg } : {}),
    };
    if (!isProfile(next)) {
      setError(
        'Enter your name and check the optional details. Use a real birth date up to today, height from 30–275 cm (1\'0"–9\'0") and weight from 2–700 kg.'
      );
      return;
    }
    setError('');
    onSave(next);
  }

  return (
    <motion.div
      className={firstTime ? 'onboarding profile-onboarding' : 'profile-editor'}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="welcome-mark">
        <UserRound size={32} />
      </div>
      <div className="eyebrow">
        {firstTime ? 'WELCOME TO FORM · FIRST, A LITTLE ABOUT YOU' : 'YOUR SPACE, MADE PERSONAL'}
      </div>
      <h1>
        {firstTime ? 'Let’s make it' : 'Your profile.'}
        {firstTime && (
          <>
            <br />
            <span>personal.</span>
          </>
        )}
      </h1>
      <p className="feature-muted">
        {firstTime
          ? 'What should we call you? Add any details you’d like to keep with your training profile.'
          : 'Update your name and optional details whenever you like. Your plan and workout history stay with you.'}
      </p>
      <form onSubmit={save} className="profile-form">
        <label className="feature-field">
          Your name
          <input
            autoComplete="given-name"
            required
            maxLength={60}
            placeholder="What should we call you?"
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </label>
        <div className="optional-profile-heading">
          <b>A little more about you</b>
          <span>ALL OPTIONAL</span>
        </div>
        <label className="feature-field">
          Date of birth <span className="field-optional">Optional</span>
          <DateInput
            autoComplete="bday"
            min="1900-01-01"
            max={dateKey()}
            value={dob}
            onChange={e => setDob(e.target.value)}
          />
        </label>
        <div className="profile-measurements">
          <div className="feature-field">
            <div className="height-label-row">
              <span>
                Height ({heightUnit === 'cm' ? 'cm' : 'ft / in'}){' '}
                <span className="field-optional">Optional</span>
              </span>
              <div className="height-unit-switch" role="group" aria-label="Height unit">
                {(['cm', 'ft'] as const).map(u => (
                  <button
                    type="button"
                    key={u}
                    aria-pressed={heightUnit === u}
                    className={heightUnit === u ? 'active' : ''}
                    onClick={() => switchHeightUnit(u)}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            {heightUnit === 'cm' ? (
              <input
                aria-label="Height (cm)"
                type="number"
                inputMode="decimal"
                min="30"
                max="275"
                step="0.1"
                placeholder="e.g. 170"
                value={heightCmInput}
                onChange={e => setHeightCmInput(e.target.value)}
              />
            ) : (
              <>
                <div className="ft-in-grid">
                  <div className="ft-in-field">
                    <input
                      aria-label="Height feet"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="9"
                      step="1"
                      placeholder="5"
                      value={heightFeet}
                      onChange={e => setHeightFeet(e.target.value)}
                    />
                    <span>ft</span>
                  </div>
                  <div className="ft-in-field">
                    <input
                      aria-label="Height inches"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="11.9"
                      step="0.5"
                      placeholder="9"
                      value={heightInches}
                      onChange={e => setHeightInches(e.target.value)}
                    />
                    <span>in</span>
                  </div>
                </div>
                {(heightFeet.trim() || heightInches.trim()) && (
                  <small className="height-cm-preview">
                    ≈ {feetInchesToCm(Number(heightFeet || 0), Number(heightInches || 0))} cm
                  </small>
                )}
              </>
            )}
          </div>

          <div className="feature-field">
            <div className="height-label-row">
              <span>
                Weight ({weightUnit}) <span className="field-optional">Optional</span>
              </span>
              <div className="height-unit-switch" role="group" aria-label="Weight unit">
                {(['kg', 'lbs'] as const).map(u => (
                  <button
                    type="button"
                    key={u}
                    aria-pressed={weightUnit === u}
                    className={weightUnit === u ? 'active' : ''}
                    onClick={() => switchWeightUnit(u)}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <input
              aria-label={`Weight (${weightUnit})`}
              type="number"
              inputMode="decimal"
              min="2"
              max="1540"
              step="0.1"
              placeholder={weightUnit === 'kg' ? 'e.g. 70' : 'e.g. 155'}
              value={weight}
              onChange={e => setWeight(e.target.value)}
            />
            {weightUnit === 'lbs' && weight.trim() && Number.isFinite(Number(weight)) && Number(weight) > 0 && (
              <small className="height-cm-preview">
                ≈ {Math.round(displayToKg(Number(weight), 'lbs') * 10) / 10} kg
              </small>
            )}
          </div>
        </div>
        <p className="feature-muted profile-privacy">
          These details stay in this browser and travel with your backup. Your training experience, available
          days, goals and equipment guide the split suggestion; body measurements are optional profile
          references.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" type="submit">
          {firstTime ? (
            <>
              Continue to my plan
              <ArrowRight size={18} />
            </>
          ) : (
            <>
              Save profile
              <Check size={18} />
            </>
          )}
        </button>
      </form>
      {firstTime && data && onRestore && <DataTransfer recoveryData={recoveryData} recoveryRaw={recoveryRaw} data={data} onRestore={onRestore} />}
    </motion.div>
  );
}
