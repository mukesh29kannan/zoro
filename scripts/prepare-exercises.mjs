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
  'Push-up': 'Pushups',
  'Incline push-up': 'Incline_Push-Up',
  'Decline push-up': 'Decline_Push-Up',
  'Close-grip push-up': 'Push-Ups_-_Close_Triceps_Position',
  'Wide push-up': 'Push-Up_Wide',
  'Walking lunge': 'Bodyweight_Walking_Lunge',
  'Glute bridge': 'Butt_Lift_Bridge',
  'Single-leg glute bridge': 'Single_Leg_Glute_Bridge',
  'Crunch': 'Crunches',
  'Reverse crunch': 'Reverse_Crunch',
  'Bicycle crunch': 'Air_Bike',
  'Scissor kick': 'Scissor_Kick',
  'Mountain climber': 'Mountain_Climbers',
  'Superman': 'Superman',
  'Bodyweight step-up': 'Step-up_with_Knee_Raise',
  'Pull-up': 'Pullups',
  'Chin-up': 'Chin-Up',
  'Inverted row': 'Inverted_Row',
  'Dumbbell floor press': 'Dumbbell_Floor_Press',
  'Dumbbell fly': 'Dumbbell_Flyes',
  'Dumbbell lunge': 'Dumbbell_Lunges',
  'Dumbbell reverse lunge': 'Dumbbell_Rear_Lunge',
  'Dumbbell step-up': 'Dumbbell_Step_Ups',
  'Dumbbell squat': 'Dumbbell_Squat',
  'Dumbbell split squat': 'Split_Squat_with_Dumbbells',
  'Dumbbell rear delt fly': 'Reverse_Flyes',
  'Dumbbell front raise': 'Front_Dumbbell_Raise',
  'Arnold press': 'Arnold_Dumbbell_Press',
  'Dumbbell triceps extension': 'Dumbbell_One-Arm_Triceps_Extension',
  'Dumbbell skull crusher': 'Lying_Dumbbell_Tricep_Extension',
  'Dumbbell calf raise': 'Standing_Dumbbell_Calf_Raise',
  'Concentration curl': 'Concentration_Curls',
  'Band pull-apart': 'Band_Pull_Apart',
  'Band shoulder press': 'Shoulder_Press_-_With_Bands',
  'Band lateral raise': 'Lateral_Raise_-_With_Bands',
  'Band squat': 'Squats_-_With_Bands',
  'Band good morning': 'Band_Good_Morning',
  'Band rear delt fly': 'Back_Flyes_-_With_Bands',
  'Kettlebell floor press': 'One-Arm_Kettlebell_Floor_Press',
  'Kettlebell row': 'One-Arm_Kettlebell_Row',
  'Deadlift': 'Barbell_Deadlift',
  'Front squat': 'Front_Barbell_Squat',
  'Barbell row': 'Bent_Over_Barbell_Row',
  'Barbell curl': 'Barbell_Curl',
  'EZ-bar curl': 'EZ-Bar_Curl',
  'Close-grip bench press': 'Close-Grip_Barbell_Bench_Press',
  'Incline barbell press': 'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'Barbell lunge': 'Barbell_Lunge',
  'T-bar row': 'T-Bar_Row_with_Handle',
  'Straight-arm pulldown': 'Straight-Arm_Pulldown',
  'Cable biceps curl': 'Standing_Biceps_Cable_Curl',
  'Cable overhead triceps extension': 'Cable_Rope_Overhead_Triceps_Extension',
  'Cable rear delt fly': 'Cable_Rear_Delt_Fly',
  'Cable pull-through': 'Pull_Through',
  'Machine chest press': 'Machine_Bench_Press',
  'Machine shoulder press': 'Machine_Shoulder_Military_Press',
  'Machine rear delt fly': 'Reverse_Machine_Flyes',
  'Pec deck': 'Butterfly',
  'Hack squat': 'Hack_Squat',
  'Hip abductor': 'Thigh_Abductor',
  'Hip adductor': 'Thigh_Adductor',
  'Back extension': 'Hyperextensions_Back_Extensions',
  'Hanging leg raise': 'Hanging_Leg_Raise',
  'Machine crunch': 'Ab_Crunch_Machine',
  'Calf press': 'Calf_Press_On_The_Leg_Press_Machine',
  'Smith squat': 'Smith_Machine_Squat',
  'Smith bench press': 'Smith_Machine_Bench_Press',
};
const catalog = {};
const homeEquipment = new Set(['bodyweight', 'dumbbell', 'dumbbell or kettlebell', 'kettlebells', 'bands', 'pull-up bar']);
const equipmentOverrides = { 'Pull-up': 'pull-up bar', 'Chin-up': 'pull-up bar', 'Hanging leg raise': 'pull-up bar', 'Inverted row': 'bar or suspension straps', 'Bodyweight step-up': 'sturdy step', 'Incline push-up': 'sturdy bench or platform', 'Decline push-up': 'sturdy bench or platform', 'Goblet squat': 'dumbbell or kettlebell' };
const homeExtras = new Set(['Inverted row', 'Bodyweight step-up', 'Incline push-up', 'Decline push-up']);
for (const [name, id] of Object.entries(mapping)) {
  const entry = source.find(e => e.id === id);
  if (!entry) throw new Error(`Missing exercise ${id}`);
  if (entry.images.length !== 2) throw new Error(`Expected two photos for ${id}`);
  const equipment = equipmentOverrides[name] ?? (!entry.equipment || entry.equipment === 'body only' ? 'bodyweight' : entry.equipment);
  catalog[name] = { id, muscles: entry.primaryMuscles, equipment, environments: homeEquipment.has(equipment) || homeExtras.has(name) ? ['home', 'gym'] : ['gym'], instructions: entry.instructions, images: entry.images.map(p => `/exercises/${p}`) };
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
if (Object.values(catalog).some(guide => !guide.instructions.length)) throw new Error('Every exercise needs technique instructions.');
await fs.mkdir('src/lib', { recursive: true });
await fs.writeFile('src/lib/exercise-catalog.json', JSON.stringify(catalog, null, 2) + '\n');
await fs.writeFile('src/lib/exercise-names.ts', '// Generated by scripts/prepare-exercises.mjs.\nexport const exerciseNames: string[] = ' + JSON.stringify(Object.keys(catalog), null, 2) + ';\nexport const homeExerciseNames: string[] = ' + JSON.stringify(Object.keys(catalog).filter(name => catalog[name].environments.includes('home')), null, 2) + ';\n');
await fs.writeFile('public/exercise-assets.json', JSON.stringify([...new Set(Object.values(catalog).flatMap(e => e.images))]) + '\n');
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
