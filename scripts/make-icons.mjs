// Generate the PWA icon set from public/icons/icon.svg (ADR-05).
// Usage: npm run icons
import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(here, '../public/icons');
mkdirSync(dir, { recursive: true });
const svg = readFileSync(resolve(dir, 'icon.svg'));

// Maskable icons must keep all content inside the central 80% "safe zone".
// The source SVG is drawn with that padding already, so "any" and "maskable"
// share the same artwork; the maskable file is flagged separately so Android
// can crop it and iOS (which ignores maskable) still gets the full square.
const targets = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'maskable-512.png', size: 512 },
  { file: 'apple-touch-icon-180.png', size: 180 },
];

for (const t of targets) {
  await sharp(svg, { density: 384 }).resize(t.size, t.size).png().toFile(resolve(dir, t.file));
  console.log('wrote', t.file);
}
