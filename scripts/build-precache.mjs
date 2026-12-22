import fs from 'node:fs/promises';
import path from 'node:path';

async function collect(directory) {
  const result = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await collect(absolute));
    else if (/\.(?:js|css|woff2?)$/.test(entry.name)) result.push('/_next/' + path.relative('.next', absolute).split(path.sep).join('/'));
  }
  return result;
}
const assets = (await collect('.next/static')).sort();
await fs.writeFile('public/app-assets.json', JSON.stringify(assets) + '\n');
console.log(`Prepared ${assets.length} app assets for offline use, including feature chunks.`);
