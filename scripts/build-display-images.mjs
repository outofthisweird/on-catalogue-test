/**
 * Generates the display-tier spreads (2880px wide) used for everyday viewing.
 *
 * The 4320x3072 masters in public/assets/<folder>/ stay untouched and are only read for
 * deep pinch-zoom. Runs automatically before `npm run dev` and `npm run build`; output lives in
 * public/assets/display/ (git-ignored) and is kept in sync: new masters are added, removed ones pruned.
 */
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DISPLAY_WIDTH = 2880;
/**
 * Pre-blurred copies for the crate's depth of field (src/crate): one per level, small since they
 * are soft anyway. Sigma is in output pixels; the crate card is about 700 design px wide.
 * Keep in step with BLUR_LEVELS in src/crate/crateItems.ts.
 */
const BLUR_WIDTH = 1200;
const BLUR_SIGMAS = [2.2, 4.5, 8];
const NON_SPREAD_DIRS = new Set(['cutouts', 'qr', 'folders', 'display']);

const assetsDir = fileURLToPath(new URL('../public/assets/', import.meta.url));
const displayDir = path.join(assetsDir, 'display');

const mtime = (file) => stat(file).then((s) => s.mtimeMs, () => 0);
const visible = (name) => !name.startsWith('.');

const folders = (await readdir(assetsDir, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !NON_SPREAD_DIRS.has(d.name))
  .map((d) => d.name);

const expected = new Set();
let generated = 0;

for (const folder of folders) {
  const files = (await readdir(path.join(assetsDir, folder))).filter(
    (f) => visible(f) && /\.jpe?g$/i.test(f)
  );
  await mkdir(path.join(displayDir, folder), { recursive: true });

  for (const file of files) {
    const master = path.join(assetsDir, folder, file);
    const output = path.join(displayDir, folder, file);
    expected.add(output);
    if ((await mtime(output)) >= (await mtime(master))) continue;

    // Baseline (non-progressive) 4:4:4 JPEG: fastest to decode, keeps small text edges clean
    await sharp(master)
      .resize({ width: DISPLAY_WIDTH, kernel: 'lanczos3', withoutEnlargement: true })
      .jpeg({
        quality: 84,
        chromaSubsampling: '4:4:4',
        progressive: false,
        trellisQuantisation: true,
        overshootDeringing: true,
        quantisationTable: 3,
      })
      .toFile(output);
    generated += 1;
  }

  for (let level = 1; level <= BLUR_SIGMAS.length; level += 1) {
    const blurDir = path.join(displayDir, `blur${level}`, folder);
    await mkdir(blurDir, { recursive: true });
    for (const file of files) {
      const master = path.join(assetsDir, folder, file);
      const output = path.join(blurDir, file);
      expected.add(output);
      if ((await mtime(output)) >= (await mtime(master))) continue;
      await sharp(master)
        .resize({ width: BLUR_WIDTH, kernel: 'lanczos3' })
        .blur(BLUR_SIGMAS[level - 1])
        .jpeg({ quality: 82, progressive: false })
        .toFile(output);
      generated += 1;
    }
  }
}

// Prune display images whose master was renamed or deleted
for (const entry of await readdir(displayDir, { recursive: true, withFileTypes: true })) {
  const file = path.join(entry.parentPath, entry.name);
  if (entry.isFile() && !expected.has(file)) await rm(file);
}

console.log(`display images: ${expected.size} ready (${generated} generated)`);
