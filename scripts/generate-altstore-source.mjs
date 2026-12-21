import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[key] = val;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const repo = args.repo || process.env.GITHUB_REPOSITORY || 'mukesh29kannan/zoro';
  const branch = args.branch || 'main';
  const version = (args.version || '1.0.0').replace(/^v/, '');
  const buildVersion = String(args.buildVersion || '1');
  const tag = args.tag || `v${version}`;
  const ipaFilename = args.ipaFilename || `FORM-v${version}-unsigned.ipa`;
  const size = Number(args.size || 0);
  const date = args.date || new Date().toISOString();
  const notes =
    args.notes ||
    'FORM personal workout & automatic step tracker — built with 100 offline exercises, rest timer, PR/1RM tracking, 3D workout summary cards, and local reminders. Created by Mukesh Kannan for free.';

  const outDir = path.join(repoRoot, 'docs', 'altstore');
  const outPath = path.join(outDir, 'apps.json');
  const iconSrc = path.join(repoRoot, 'public', 'icons', 'form-512.png');
  const iconDest = path.join(outDir, 'icon.png');

  await fs.mkdir(outDir, { recursive: true });
  await fs.copyFile(iconSrc, iconDest);

  let existingVersions = [];
  try {
    const prev = JSON.parse(await fs.readFile(outPath, 'utf8'));
    if (Array.isArray(prev?.apps?.[0]?.versions)) {
      existingVersions = prev.apps[0].versions.filter(v => v.version !== version);
    }
  } catch {
    // First-time generation.
  }

  const iconURL = `https://raw.githubusercontent.com/${repo}/${branch}/docs/altstore/icon.png`;
  const downloadURL = `https://github.com/${repo}/releases/download/${tag}/${ipaFilename}`;

  const newEntry = {
    version,
    buildVersion,
    date,
    localizedDescription: notes,
    downloadURL,
    size: Number.isFinite(size) && size > 0 ? size : 25000000,
    minOSVersion: '15.1',
  };

  const versions = args.initOnly === 'true' ? existingVersions : [newEntry, ...existingVersions].slice(0, 20);

  const source = {
    name: 'FORM Fitness',
    subtitle: 'Personal workout & step tracker — created by Mukesh Kannan for free',
    description:
      'Official AltStore & SideStore source for FORM. Offline-first strength training, 100 illustrated exercises, rest timer, PR/1RM insights, 3D workout summary cards, and automatic CoreMotion step tracking.',
    iconURL,
    tintColor: '#c7fa65',
    website: `https://github.com/${repo}`,
    apps: [
      {
        name: 'FORM',
        bundleIdentifier: 'com.formfitness.app',
        developerName: 'Mukesh Kannan',
        subtitle: 'Personal workout tracker & automatic step counter',
        localizedDescription:
          'Offline-first strength & movement tracker. Includes 12 preset splits, a 7-day custom split builder, 100 exercises with 200 local demonstration photos, built-in rest timer, PR & estimated 1RM tracking, consistency heatmap, body weight log, 3D shareable workout cards, local training reminders, and automatic iPhone Motion & Fitness step tracking. Created by Mukesh Kannan for free.',
        iconURL,
        tintColor: '#c7fa65',
        category: 'lifestyle',
        versions,
        appPermissions: {
          entitlements: [],
          privacy: {
            NSMotionUsageDescription:
              'Allow FORM to automatically track your daily steps and movement activity.',
          },
        },
      },
    ],
    news: [
      {
        title: `FORM v${version}`,
        identifier: `form-release-${version}`,
        caption: 'Automatic step tracking, rest timer, PR/1RM insights, 3D workout cards, and more.',
        date,
        tintColor: '#c7fa65',
        notify: false,
      },
    ],
  };

  await fs.writeFile(outPath, JSON.stringify(source, null, 2) + '\n', 'utf8');
  console.log(`Generated AltStore/SideStore source at ${outPath} (${versions.length} version(s))`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
