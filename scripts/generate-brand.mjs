#!/usr/bin/env node
/**
 * `pnpm brand` — regenerates every logo asset from scripts/brand.mjs:
 *   assets/brand/*.svg                         editable sources
 *   assets/images/icon.png                     iOS / legacy icon (1024)
 *   assets/images/android-icon-{foreground,background,monochrome}.png   adaptive icon layers (1024)
 *   assets/images/splash-icon.png              splash mark (1024, transparent)
 *   assets/images/favicon.png                  48 px
 *   ../spillit-web/src/app/icon.svg, ../spillit-dashboard/src/app/icon.svg   favicons (if those repos exist)
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { VARIANTS } from './brand.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const brandDir = join(root, 'assets/brand');
const images = join(root, 'assets/images');
mkdirSync(brandDir, { recursive: true });

for (const [name, svg] of Object.entries(VARIANTS)) writeFileSync(join(brandDir, `${name}.svg`), `${svg}\n`);

const png = (name, file, size = 1024) =>
  sharp(Buffer.from(VARIANTS[name]), { density: 300 }).resize(size, size).png().toFile(join(images, file));

await png('icon', 'icon.png');
await png('adaptiveForeground', 'android-icon-foreground.png');
await png('adaptiveBackground', 'android-icon-background.png');
await png('adaptiveMonochrome', 'android-icon-monochrome.png');
await png('splash', 'splash-icon.png');
await png('favicon', 'favicon.png', 48);

for (const repo of ['spillit-web', 'spillit-dashboard']) {
  const dest = resolve(root, '..', repo, 'src/app/icon.svg');
  if (existsSync(dirname(dest))) writeFileSync(dest, `${VARIANTS.favicon}\n`);
}
console.log('[brand] icons, splash and favicons regenerated');
