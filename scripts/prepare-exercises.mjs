import fs from 'node:fs/promises';
const source = JSON.parse(await fs.readFile('tmp/exercises.json', 'utf8'));
const mapping = {
  'Bench press': 'Barbell_Bench_Press_-_Medium_Grip',
  'Lat pulldown': 'Wide-Grip_Lat_Pulldown',
  'Seated dumbbell press': 'Dumbbell_Shoulder_Press',
  'Seated cable row': 'Seated_Cable_Rows',
  'Dumbbell curl': 'Dumbbell_Bicep_Curl',
  'Back squat': 'Barbell_Squat',
  'Romanian deadlift': 'Romanian_Deadlift',
  'Leg press': 'Leg_Press',
  'Standing calf raise': 'Standing_Calf_Raises',
  'Cable crunch': 'Cable_Crunch',
  'Incline dumbbell press': 'Incline_Dumbbell_Press',
  'Shoulder press': 'Barbell_Shoulder_Press',
  'Cable fly': 'Cable_Crossover',
  'Lateral raise': 'Side_Lateral_Raise',
  'Triceps pushdown': 'Triceps_Pushdown',
  'Chest-supported row': 'Dumbbell_Incline_Row',
  'Face pull': 'Face_Pull',
  'Hammer curl': 'Hammer_Curls',
  'Hip thrust': 'Barbell_Hip_Thrust',
  'Leg curl': 'Lying_Leg_Curls',
  'Leg extension': 'Leg_Extensions',
  'Seated calf raise': 'Seated_Calf_Raise',
  'Close-grip lat pulldown': 'Close-Grip_Front_Lat_Pulldown',
  'Incline dumbbell curl': 'Incline_Dumbbell_Curl',
  'Goblet squat': 'Goblet_Squat',
  'Seated leg curl': 'Seated_Leg_Curl',
  'Dumbbell bench press': 'Dumbbell_Bench_Press',
  'Rope triceps pushdown': 'Triceps_Pushdown_-_Rope_Attachment',
  'One-arm dumbbell row': 'One-Arm_Dumbbell_Row',
  'Seated lateral raise': 'Seated_Side_Lateral_Raise',
  'Easy stationary bike': 'Bicycling_Stationary',
  'Arm circles': 'Arm_Circles',
  'Bodyweight squat': 'Bodyweight_Squat',
};
const catalog = {};
for (const [name, id] of Object.entries(mapping)) {
  const entry = source.find(e => e.id === id);
  if (!entry) throw new Error(`Missing exercise ${id}`);
  catalog[name] = { id, muscles: entry.primaryMuscles, equipment: entry.equipment ?? 'bodyweight', instructions: entry.instructions, images: entry.images.map(p => `/exercises/${p}`) };
}
// Adapt preparation cues to the easy warm-up doses used by this application.
catalog['Easy stationary bike'].instructions = [
  'Adjust the saddle so your knee stays slightly bent at the bottom of the pedal stroke. Sit comfortably and rest your hands lightly on the handles.',
  'Choose manual mode with light resistance. Start pedaling slowly, then settle into an easy, steady pace.',
  'Continue for the time shown in the Warm-up tab. Keep the effort conversational; this is preparation, not an interval workout.'
];
catalog['Arm circles'].instructions = [
  'Stand tall with your feet comfortably apart. Extend your arms out to the sides with soft elbows and relaxed shoulders.',
  'Make small, slow circles, gradually increasing their size only while the movement stays comfortable. Breathe normally.',
  'Continue for the time shown in the Warm-up tab, then reverse direction. Avoid shrugging or forcing your shoulders through discomfort.'
];
catalog['Bodyweight squat'].instructions = [
  'Stand with feet about shoulder-width apart, toes turned out slightly. Hold your arms forward if that helps you balance.',
  'Bend at the hips and knees, lowering slowly to a comfortable depth. Keep your whole foot grounded and let your knees follow the direction of your toes.',
  'Press through your feet to stand tall again without bouncing. Repeat the controlled reps shown in the Warm-up tab.'
];
await fs.mkdir('src/lib', { recursive: true });
await fs.writeFile('src/lib/exercise-catalog.json', JSON.stringify(catalog, null, 2) + '\n');
console.log(`Prepared ${Object.keys(catalog).length} exercise guides`);
if (process.argv.includes('--download')) {
  const paths = [...new Set(Object.values(catalog).flatMap(e => e.images))];
  for (let i = 0; i < paths.length; i += 6) {
    await Promise.all(paths.slice(i, i + 6).map(async path => {
      const destination = `public${path}`;
      await fs.mkdir(destination.slice(0, destination.lastIndexOf('/')), { recursive: true });
      try { await fs.access(destination); return; } catch {}
      const response = await fetch(`https://raw.githubusercontent.com/yuhonas/free-exercise-db/main${path}`);
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      await fs.writeFile(destination, new Uint8Array(await response.arrayBuffer()));
    }));
  }
  const license = await fetch('https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/LICENSE.md');
  if (!license.ok) throw new Error('License download failed');
  await fs.writeFile('public/exercises/LICENSE.md', await license.text());
  console.log(`Downloaded ${paths.length} demonstration photos`);
}
