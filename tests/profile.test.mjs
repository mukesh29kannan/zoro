import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ageOnDate, cmToFeetInches, feetInchesToCm, formatHeight, isProfile, profileFacts, profileInitials } from '../src/lib/profile.ts';
import { initialStore, isStore } from '../src/lib/training.ts';
import { parseBackup, serializeBackup } from '../src/lib/backup.ts';
import { homeExerciseNames, exerciseNames } from '../src/lib/exercise-names.ts';
import { programs, recommendProgram } from '../src/lib/programs.ts';
import { createSelectedDraft } from '../src/lib/workout-selection.ts';

test('a name is required, optional measurements can be omitted, and old stores remain valid', () => {
  assert.ok(isProfile({ name: 'Alex' }));
  assert.ok(isStore(initialStore));
  for (const p of [{ name: '' }, { name: '   ' }, { name: ' Alex' }, { name: 'x'.repeat(61) }, { name: 'Alex', dob: '2026-02-30' }, { name: 'Alex', dob: '2099-01-01' }, { name: 'Alex', heightCm: 0 }, { name: 'Alex', heightCm: '170' }, { name: 'Alex', weightKg: Infinity }, { name: 'Alex', weightKg: -1 }]) {
    assert.equal(isProfile(p), false, JSON.stringify(p));
    assert.equal(isStore({ ...initialStore, profile: p }), false);
  }
});
test('ages use local calendar birthdays and profiles preserve Unicode names and measurements in backups', () => {
  assert.equal(ageOnDate('2000-11-07', new Date(2026, 10, 6)), 25);
  assert.equal(ageOnDate('2000-11-07', new Date(2026, 10, 7)), 26);
  assert.equal(ageOnDate(undefined), null);
  assert.equal(profileInitials('Álex Kumar'), 'ÁK');
  const profile = { name: 'Álex Kumar', dob: '2000-11-07', heightCm: 174.5, weightKg: 72.4 };
  assert.equal(profileFacts(profile, new Date(2026, 10, 7)), '26 years · 174.5 cm · 72.4 kg');
  assert.deepEqual(parseBackup(serializeBackup({ ...initialStore, profile })).profile, profile);
  assert.equal(parseBackup(serializeBackup({ ...initialStore, profile })).preferences, undefined);

  assert.deepEqual(cmToFeetInches(175.3), { feet: 5, inches: 9 });
  assert.deepEqual(cmToFeetInches(182.9), { feet: 6, inches: 0 });
  assert.equal(feetInchesToCm(5, 9), 175.3);
  assert.equal(formatHeight(175.3, 'ft'), `5'9"`);
  assert.equal(formatHeight(175.3, 'cm'), '175.3 cm');
  const ftProfile = { name: 'Alex', heightCm: 175.3, heightUnit: 'ft' };
  assert.ok(isProfile(ftProfile));
  assert.equal(isProfile({ name: 'Alex', heightUnit: 'm' }), false);
  assert.equal(profileFacts(ftProfile), `5'9"`);
  assert.deepEqual(parseBackup(serializeBackup({ ...initialStore, profile: ftProfile })).profile, ftProfile);
});
test('profile context accompanies suggestions without making unsupported body-size prescriptions', () => {
  const answers = { experience: 'some', days: 4, goal: 'strength', equipment: 'gym' };
  const a = recommendProgram(answers, { name: 'Alex', heightCm: 180, weightKg: 90 });
  const b = recommendProgram(answers, { name: 'Sam', heightCm: 160, weightKg: 55 });
  assert.equal(a.id, b.id);
  assert.match(a.context, /Alex.*180 cm.*90 kg/);
});
test('all 100 guides have local JPEG pairs and home routines work without gym-only warm-ups', () => {
  const catalog = JSON.parse(fs.readFileSync(new URL('../src/lib/exercise-catalog.json', import.meta.url)));
  assert.equal(exerciseNames.length, 100);
  assert.ok(homeExerciseNames.length >= 40);
  for (const name of exerciseNames) {
    const guide = catalog[name]; assert.ok(guide.instructions.length > 0); assert.equal(guide.images.length, 2);
    assert.ok(guide.environments.includes('gym'));
    for (const path of guide.images) {
      const image = fs.readFileSync(new URL(`../public${path}`, import.meta.url));
      assert.ok(image.length > 1000, path); assert.equal(image[0], 0xff); assert.equal(image[1], 0xd8);
    }
  }
  const home = programs.find(p => p.id === 'bodyweight');
  for (const day of home.days.filter(Boolean)) {
    assert.ok(day.exercises.length >= 4);
    assert.ok(day.exercises.every(name => homeExerciseNames.includes(name)));
    const draft = createSelectedDraft(day.name, day.exercises, [], new Date(), true);
    assert.equal(draft.warmups.some(w => w.guideName === 'Easy stationary bike'), false);
    assert.ok(isStore({ ...initialStore, draft }));
  }
  const custom = createSelectedDraft('Home routine', ['Push-up', 'Walking lunge', 'Glute bridge'], [], new Date(), true);
  assert.equal(custom.warmups.some(w => w.guideName === 'Easy stationary bike'), false);
});
