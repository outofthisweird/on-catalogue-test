#!/usr/bin/env node
/**
 * Audits catalogue assets against src/data/testBuildFolders.ts and reports
 * local/deploy changes.
 *
 * Checks:
 *  1. Missing assets referenced in testBuildFolders.ts
 *  2. Orphan (unreferenced) files in public/assets/ (optional --prune)
 *  3. Spread master dimensions (must be 4320x3072)
 *  4. PWA Workbox precache size limit (< 5MB)
 *  5. QR sticker dimensions (expected 450x522)
 *  6. Git working-tree changes & main vs gh-pages status
 */
import { readFile, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const publicDir = path.join(rootDir, 'public');
const assetsDir = path.join(publicDir, 'assets');
const dataFile = path.join(rootDir, 'src/data/testBuildFolders.ts');
const sockDataFile = path.join(rootDir, 'src/socks/sockCatalog.ts');

const MAX_BYTES = 5 * 1024 * 1024;
const SPREAD_W = 4320;
const SPREAD_H = 3072;
const QR_W = 450;
const QR_H = 522;
const NON_SPREAD_DIRS = new Set(['cutouts', 'qr', 'folders', 'display', 'socks']);
const SKIP_SCAN_DIRS = new Set(['display', 'folders']);

const args = new Set(process.argv.slice(2));
const shouldPrune = args.has('--prune');
const jsonOutput = args.has('--json');

const visible = (name) => !name.startsWith('.');

const sh = (cmd) => {
  try {
    return execSync(cmd, { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
  } catch {
    return '';
  }
};

// 1. Parse referenced asset paths from testBuildFolders.ts and sockCatalog.ts
const source = await readFile(dataFile, 'utf8');
const refRegex = /assetUrl\(['"]([^'"]+)['"]\)/g;
const referenced = new Set();
for (const match of source.matchAll(refRegex)) {
  referenced.add(match[1].replace(/^\/+/, ''));
}
try {
  const sockSource = await readFile(sockDataFile, 'utf8');
  for (const match of sockSource.matchAll(/variant\(\s*['"]([0-9A-Z]+)['"]/g)) {
    referenced.add(`assets/socks/${match[1]}.png`);
  }
  if (sockSource.includes('sock-tab-icon.png')) {
    referenced.add('assets/socks/sock-tab-icon.png');
  }
} catch {
  // sockCatalog.ts optional
}

const errors = [];
const warnings = [];

// 2. Check missing files
const missing = [];
for (const rel of referenced) {
  const full = path.join(publicDir, rel);
  try {
    await stat(full);
  } catch {
    missing.push(rel);
    errors.push(`Missing referenced asset: public/${rel}`);
  }
}

// 3. Scan actual files in public/assets/
const orphans = [];
const oversized = [];
const badSpreads = [];
const badQrs = [];
let spreadCount = 0;
let cutoutCount = 0;
let qrCount = 0;

const topEntries = await readdir(assetsDir, { withFileTypes: true });
for (const dir of topEntries) {
  if (!dir.isDirectory() || !visible(dir.name) || SKIP_SCAN_DIRS.has(dir.name)) continue;

  const dirPath = path.join(assetsDir, dir.name);
  const files = (await readdir(dirPath)).filter(visible);
  const isSpreadDir = !NON_SPREAD_DIRS.has(dir.name);

  for (const file of files) {
    const full = path.join(dirPath, file);
    const rel = `assets/${dir.name}/${file}`;
    const info = await stat(full);
    if (!info.isFile()) continue;

    if (!referenced.has(rel)) {
      orphans.push(rel);
    }

    if (info.size >= MAX_BYTES) {
      oversized.push({ file: rel, bytes: info.size });
      errors.push(`Exceeds 5MB PWA limit (${(info.size / 1024 / 1024).toFixed(2)} MB): public/${rel}`);
    }

    if (isSpreadDir && /\.(jpe?g|png)$/i.test(file)) {
      spreadCount += 1;
      const meta = await sharp(full).metadata();
      if (meta.width !== SPREAD_W || meta.height !== SPREAD_H) {
        badSpreads.push({ file: rel, width: meta.width, height: meta.height });
        errors.push(`Invalid spread resolution (${meta.width}x${meta.height}, expected ${SPREAD_W}x${SPREAD_H}): public/${rel}`);
      }
    } else if (dir.name === 'cutouts') {
      cutoutCount += 1;
    } else if (dir.name === 'qr' && /\.png$/i.test(file)) {
      qrCount += 1;
      const meta = await sharp(full).metadata();
      if (meta.width !== QR_W || meta.height !== QR_H) {
        badQrs.push({ file: rel, width: meta.width, height: meta.height });
        warnings.push(`Unexpected QR size (${meta.width}x${meta.height}, expected ${QR_W}x${QR_H}): public/${rel}`);
      }
    }
  }
}

// Optional prune of unreferenced assets
const pruned = [];
if (shouldPrune && orphans.length > 0) {
  for (const rel of orphans) {
    await rm(path.join(publicDir, rel));
    pruned.push(rel);
  }
} else if (orphans.length > 0) {
  warnings.push(`${orphans.length} unreferenced asset(s) found (run with --prune to remove)`);
}

// 4. Git change status
const statusLines = sh('git status --porcelain').split('\n').filter(Boolean);
const workingChanges = statusLines.map((line) => ({
  status: line.slice(0, 2).trim(),
  path: line.slice(3),
}));

const headMain = sh('git rev-parse --short HEAD');
const headGhPages = sh('git rev-parse --short origin/gh-pages') || sh('git rev-parse --short gh-pages');
const lastGhPagesMsg = sh('git log -1 --pretty=%s origin/gh-pages') || sh('git log -1 --pretty=%s gh-pages');

const result = {
  ok: errors.length === 0,
  counts: { referenced: referenced.size, spreads: spreadCount, cutouts: cutoutCount, qr: qrCount },
  errors,
  warnings,
  missing,
  orphans: shouldPrune ? [] : orphans,
  pruned,
  oversized,
  badSpreads,
  badQrs,
  git: { headMain, headGhPages, lastGhPagesMsg, workingChanges },
};

if (jsonOutput) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log('=== On Catalogue Audit ===');
  console.log(`Assets: ${spreadCount} spreads, ${cutoutCount} cutouts, ${qrCount} QR stickers (${referenced.size} referenced)`);
  console.log(`Git: main@${headMain} | gh-pages@${headGhPages} ("${lastGhPagesMsg}")`);
  if (workingChanges.length > 0) {
    console.log(`\nWorking tree changes (${workingChanges.length}):`);
    for (const c of workingChanges) console.log(`  [${c.status}] ${c.path}`);
  } else {
    console.log('\nWorking tree: clean');
  }
  if (pruned.length > 0) {
    console.log(`\nPruned orphan assets (${pruned.length}):`);
    for (const p of pruned) console.log(`  - public/${p}`);
  }
  if (warnings.length > 0) {
    console.log(`\nWarnings (${warnings.length}):`);
    for (const w of warnings) console.log(`  ! ${w}`);
    if (!shouldPrune && orphans.length > 0) {
      for (const o of orphans) console.log(`    - public/${o}`);
    }
  }
  if (errors.length > 0) {
    console.log(`\nErrors (${errors.length}):`);
    for (const e of errors) console.log(`  x ${e}`);
  } else {
    console.log('\nAudit PASSED.');
  }
}

process.exit(errors.length === 0 ? 0 : 1);
