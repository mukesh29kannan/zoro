import sharp from 'sharp';
import fs from 'node:fs/promises';

const source = 'public/icons/form-master.png';
const variants = [
  ['src/app/apple-icon.png', 180],
  ['src/app/icon.png', 32],
  ['public/apple-touch-icon.png', 180],
  ['public/icons/form-192.png', 192],
  ['public/icons/form-512.png', 512],
];
for (const [path, size] of variants) {
  await sharp(source).resize(size, size).flatten({ background: '#101211' }).removeAlpha().png().toFile(path);
  const info = await sharp(path).metadata();
  if (info.width !== size || info.height !== size || info.hasAlpha) throw new Error(`Invalid icon: ${path}`);
}
// ICO's embedded PNG decoder requires RGBA, even for opaque artwork.
const png = await sharp(source).resize(32, 32).flatten({ background: '#101211' }).ensureAlpha().png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
header[6] = 32; header[7] = 32;
header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14); header.writeUInt32LE(22, 18);
await fs.writeFile('src/app/favicon.ico', Buffer.concat([header, png]));
console.log('Created and verified Apple touch icon, favicon, and install icons.');
