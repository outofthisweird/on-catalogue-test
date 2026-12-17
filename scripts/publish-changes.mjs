#!/usr/bin/env node
/**
 * Incremental changes-only publish routine for On Catalogue.
 *
 * Default (preview / dry-run):
 *   node scripts/publish-changes.mjs
 *   1. Runs audit-catalogue.mjs (fails on missing assets, wrong spread res, >5MB files)
 *   2. Runs tsc --noEmit and VITE_BASE_PATH=/on-catalogue-test/ npm run build
 *      (build-display-images.mjs incrementally updates only new/modified display spreads)
 *   3. Verifies dist/index.html base paths & spread resolutions
 *   4. Computes exact delta against current gh-pages branch (added / modified / deleted)
 *   5. Stops BEFORE committing/pushing so you can review.
 *
 * Execute publish (after confirmation):
 *   node scripts/publish-changes.mjs --execute --message "Update ..."
 *   1..4 same as above
 *   5. Commits & pushes changed files to origin/main (if working tree has changes)
 *   6. Syncs dist/ + .nojekyll to gh-pages via temporary git worktree & pushes origin/gh-pages
 *      (only if dist/ differs from gh-pages)
 */
import { execFileSync, execSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const BASE_PATH = '/on-catalogue-test/';

const argv = process.argv.slice(2);
const execute = argv.includes('--execute');
const prune = argv.includes('--prune');
const msgIdx = argv.indexOf('--message');
const commitMessage =
  msgIdx !== -1 && argv[msgIdx + 1]
    ? argv[msgIdx + 1]
    : 'Update catalogue assets and content from Figma';

const run = (cmd, envExtra = {}) =>
  execSync(cmd, {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, ...envExtra },
  });

const capture = (cmd, cwd = rootDir) =>
  execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();

console.log(execute ? '=== Publish Changes (EXECUTE) ===' : '=== Publish Changes (DRY-RUN PREVIEW) ===');

// 1. Audit
console.log('\n[1/4] Auditing catalogue assets...');
run(`node scripts/audit-catalogue.mjs${prune ? ' --prune' : ''}`);

// 2. Typecheck + Build
console.log('\n[2/4] Typechecking & building production bundle...');
run('npx tsc --noEmit');
run('npm run build', { VITE_BASE_PATH: BASE_PATH });

// 3. Verify dist/index.html base path
console.log('\n[3/4] Verifying dist/index.html base paths...');
const indexHtml = await readFile(path.join(rootDir, 'dist/index.html'), 'utf8');
if (!indexHtml.includes(`${BASE_PATH}assets/`)) {
  console.error(`ERROR: dist/index.html does not reference ${BASE_PATH}assets/`);
  process.exit(1);
}
console.log(`Verified: dist/index.html uses ${BASE_PATH}`);

// 4. Inspect delta against gh-pages via temporary worktree
console.log('\n[4/4] Computing delta against gh-pages...');
const wtDir = await mkdtemp(path.join(os.tmpdir(), 'on-catalogue-gh-pages-'));
let worktreeAdded = false;

try {
  const wtArgs = execute
    ? ['worktree', 'add', wtDir, 'gh-pages']
    : ['worktree', 'add', '--detach', wtDir, 'gh-pages'];
  execFileSync('git', wtArgs, {
    cwd: rootDir,
    stdio: 'pipe',
  });
  worktreeAdded = true;

  execFileSync('rsync', ['-a', '--delete', '--exclude=.git', `${path.join(rootDir, 'dist')}/`, `${wtDir}/`], {
    stdio: 'pipe',
  });
  await writeFile(path.join(wtDir, '.nojekyll'), '');

  const ghDiff = capture('git status --porcelain', wtDir).split('\n').filter(Boolean);
  const mainDiff = capture('git status --porcelain', rootDir).split('\n').filter(Boolean);

  console.log(`\n--- Summary ---`);
  console.log(`main working-tree changes: ${mainDiff.length}`);
  for (const line of mainDiff) console.log(`  ${line}`);

  console.log(`gh-pages deploy delta: ${ghDiff.length}`);
  for (const line of ghDiff) console.log(`  ${line}`);

  if (mainDiff.length === 0 && ghDiff.length === 0) {
    console.log('\nEverything is already up to date. Nothing to publish.');
    process.exit(0);
  }

  if (!execute) {
    console.log('\nDry-run complete. Re-run with --execute --message "..." to commit & deploy.');
    process.exit(0);
  }

  // Execute: commit & push main if working tree has changes
  if (mainDiff.length > 0) {
    console.log('\nCommitting & pushing to origin/main...');
    execFileSync('git', ['add', '-A'], { cwd: rootDir, stdio: 'inherit' });
    execFileSync('git', ['commit', '-m', commitMessage], { cwd: rootDir, stdio: 'inherit' });
    execFileSync('git', ['push', 'origin', 'main'], { cwd: rootDir, stdio: 'inherit' });
  } else {
    console.log('\nNo working-tree changes for main; skipping main commit.');
  }

  // Execute: commit & push gh-pages if dist differs
  if (ghDiff.length > 0) {
    console.log('\nDeploying delta to origin/gh-pages...');
    execFileSync('git', ['add', '-A'], { cwd: wtDir, stdio: 'inherit' });
    execFileSync('git', ['commit', '-m', `Deploy: ${commitMessage}`], { cwd: wtDir, stdio: 'inherit' });
    execFileSync('git', ['push', 'origin', 'gh-pages'], { cwd: wtDir, stdio: 'inherit' });
  } else {
    console.log('\nNo dist delta for gh-pages; skipping gh-pages deploy.');
  }

  console.log('\nPublish complete! Live URL: https://outofthisweird.github.io/on-catalogue-test/');
} finally {
  if (worktreeAdded) {
    try {
      execFileSync('git', ['worktree', 'remove', '--force', wtDir], { cwd: rootDir, stdio: 'pipe' });
    } catch {
      await rm(wtDir, { recursive: true, force: true });
    }
  } else {
    await rm(wtDir, { recursive: true, force: true });
  }
}
