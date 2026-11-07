'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, UserRound } from 'lucide-react';
import { dateKey, type Store } from '@/lib/training';
import { isProfile, profileFacts, type Profile } from '@/lib/profile';
import DataTransfer from './data-transfer';

export function ProfileSummary({ profile }: { profile?: Profile }) {
  if (!profile) return null;
  return <div className="profile-summary"><span className="profile-summary-icon"><UserRound size={20} /></span><div><b>{profile.name}</b><span>{profileFacts(profile) || 'Your personal training space'}</span></div></div>;
}

export default function ProfileEditor({ profile, onSave, firstTime = false, data, onRestore }: { profile?: Profile; onSave: (profile: Profile) => void; firstTime?: boolean; data?: Store; onRestore?: (data: Store) => boolean }) {
  const [name, setName] = useState(profile?.name ?? '');
  const [dob, setDob] = useState(profile?.dob ?? '');
  const [height, setHeight] = useState(profile?.heightCm?.toString() ?? '');
  const [weight, setWeight] = useState(profile?.weightKg?.toString() ?? '');
  const [error, setError] = useState('');
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Profile = { name: name.trim(), ...(dob ? { dob } : {}), ...(height.trim() ? { heightCm: Number(height) } : {}), ...(weight.trim() ? { weightKg: Number(weight) } : {}) };
    if (!isProfile(next)) { setError('Enter your name and check the optional details. Use a real birth date up to today, height from 30–275 cm and weight from 2–700 kg.'); return; }
    setError(''); onSave(next);
  }
  return <motion.div className={firstTime ? 'onboarding profile-onboarding' : 'profile-editor'} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
    <div className="welcome-mark"><UserRound size={32} /></div><div className="eyebrow">{firstTime ? 'WELCOME TO FORM · FIRST, A LITTLE ABOUT YOU' : 'YOUR SPACE, MADE PERSONAL'}</div><h1>{firstTime ? 'Let’s make it' : 'Your profile.'}{firstTime && <><br /><span>personal.</span></>}</h1><p className="feature-muted">{firstTime ? 'What should we call you? Add any details you’d like to keep with your training profile.' : 'Update your name and optional details whenever you like. Your plan and workout history stay with you.'}</p>
    <form onSubmit={save} className="profile-form"><label className="feature-field">Your name<input autoComplete="given-name" required maxLength={60} placeholder="What should we call you?" value={name} onChange={e => setName(e.target.value)} /></label>
    <div className="optional-profile-heading"><b>A little more about you</b><span>ALL OPTIONAL</span></div>
    <label className="feature-field">Date of birth <span className="field-optional">Optional</span><input type="date" autoComplete="bday" min="1900-01-01" max={dateKey()} value={dob} onChange={e => setDob(e.target.value)} /></label>
    <div className="profile-measurements"><label className="feature-field">Height (cm) <span className="field-optional">Optional</span><input type="number" inputMode="decimal" min="30" max="275" step="0.1" placeholder="e.g. 170" value={height} onChange={e => setHeight(e.target.value)} /></label><label className="feature-field">Weight (kg) <span className="field-optional">Optional</span><input type="number" inputMode="decimal" min="2" max="700" step="0.1" placeholder="e.g. 70" value={weight} onChange={e => setWeight(e.target.value)} /></label></div>
    <p className="feature-muted profile-privacy">These details stay in this browser and travel with your backup. Your training experience, available days, goals and equipment guide the split suggestion; body measurements are optional profile references.</p>
    {error && <p className="error" role="alert">{error}</p>}<button className="primary" type="submit">{firstTime ? <>Continue to my plan<ArrowRight size={18} /></> : <>Save profile<Check size={18} /></>}</button></form>
    {firstTime && data && onRestore && <DataTransfer data={data} onRestore={onRestore} />}
  </motion.div>;
}
