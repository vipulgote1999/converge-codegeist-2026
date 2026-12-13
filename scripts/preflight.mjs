#!/usr/bin/env node
// Preflight: verify every load-bearing claim before submission (cycle 33).
// Runs lint -> unit tests -> eval -> build -> Playwright e2e, then cross-
// checks docs/submission.md numbers against measured reality.
// Hard failures (exit 1): lint/test/eval/build/e2e/claims mismatch.
// Warnings only: submission placeholders, git sync. Concept inspired by
// AssureLoop's check-claims; implementation is ours.
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = {
  ...process.env,
  PATH: `${process.env.HOME}/.nvm/versions/node/v22.24.0/bin:${process.env.PATH || ''}`,
};

const results = [];
function run(label, cmd, args, opts = {}) {
  console.log(`\n[preflight] ${label}: ${cmd} ${args.join(' ')}`);
  // forge lint prompts (analytics) on first run and refuses non-TTY pipes;
  // allocate a PTY via `script` for that step only (proven workaround).
  const r = opts.pty
    ? spawnSync('script', ['-qec', [cmd, ...args].join(' '), '/dev/null'], {
        cwd: root,
        env,
        encoding: 'utf8',
        input: 'n\n',
        timeout: opts.timeoutMs || 600000,
      })
    : spawnSync(cmd, args, {
        cwd: root,
        env,
        encoding: 'utf8',
        timeout: opts.timeoutMs || 600000,
      });
  const out = `${r.stdout || ''}\n${r.stderr || ''}`;
  const ok = r.status === 0;
  results.push({ label, ok, critical: !opts.warnOnly });
  console.log(`[preflight] ${label}: ${ok ? 'OK' : 'FAILED'} (exit ${r.status})`);
  if (!ok) console.log(out.split('\n').slice(-25).join('\n'));
  return { ok, out };
}

// 1) Forge lint (manifest validity for production promotion)
const lint = run('forge lint', 'forge', ['lint'], { pty: true });

// 2) Unit tests (capture the real count for claims checking)
const tests = run('unit tests', 'npm', ['test']);
const testCountMatch = tests.out.match(/# tests (\d+)/);
const actualTests = testCountMatch ? Number(testCountMatch[1]) : null;

// 3) Eval scorecard gate
const evalRun = run('eval scorecard', 'npm', ['run', 'eval']);
let baseline = null;
try {
  baseline = JSON.parse(readFileSync(path.join(root, 'eval/baseline.json'), 'utf8'));
} catch { /* handled below */ }
if (!baseline) results.push({ label: 'eval baseline readable', ok: false, critical: true });

// 4) Production build + bundle sanity (relative assets, lang attr)
const build = run('build UI', 'npm', ['run', 'build:ui']);
let buildOk = build.ok;
try {
  const html = readFileSync(path.join(root, 'static/baton/build/index.html'), 'utf8');
  if (!html.includes('lang="en"')) { buildOk = false; console.log('[preflight] build/index.html missing lang="en"'); }
  if (!html.includes('src="./assets/')) { buildOk = false; console.log('[preflight] build/index.html assets not relative (Forge blank-page risk)'); }
} catch (e) {
  buildOk = false;
  console.log('[preflight] build artifact unreadable:', e.message);
}
results.push({ label: 'build artifacts (relative assets + lang)', ok: buildOk, critical: true });

// 5) E2E smoke (the long one)
run('playwright e2e', 'npm', ['run', 'test:e2e'], { timeoutMs: 900000 });

// 6) Claims cross-check: submission.md numbers vs measured reality
const submission = readFileSync(path.join(root, 'docs/submission.md'), 'utf8');
let claimsOk = true;
const claimedTests = submission.match(/(\d+) unit tests/);
if (claimedTests && actualTests !== null && Number(claimedTests[1]) !== actualTests) {
  claimsOk = false;
  console.log(`[preflight] CLAIMS MISMATCH: submission says ${claimedTests[1]} tests, measured ${actualTests}`);
}
const claimedF1 = submission.match(/F1 ([\d.]+)/);
if (claimedF1 && baseline && Number(claimedF1[1]) !== Number(baseline.pairwise.f1.toFixed(3))) {
  claimsOk = false;
  console.log(`[preflight] CLAIMS MISMATCH: submission F1 ${claimedF1[1]} vs baseline ${baseline.pairwise.f1}`);
}
console.log(`[preflight] claims: ${claimsOk ? 'all measured numbers match submission.md' : 'MISMATCH (see above)'}`);
results.push({ label: 'submission claims match measured reality', ok: claimsOk, critical: true });

// 7) Warnings: unresolved submission placeholders + git sync state
const placeholders = [...submission.matchAll(/\[FILL AT SUBMIT[^\]]*\]|FILL AT SUBMIT/g)].length;
if (placeholders) {
  console.log(`[preflight] WARN: ${placeholders} [FILL AT SUBMIT] placeholder(s) remain in docs/submission.md (user filing steps)`);
}
const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout?.trim();
const remote = spawnSync('git', ['ls-remote', 'origin', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout?.split(/\s+/)[0];
if (head && remote && head !== remote) {
  console.log('[preflight] WARN: local HEAD differs from origin/HEAD — push before filing');
} else if (head && remote) {
  console.log('[preflight] git sync: local HEAD == origin/HEAD ✓');
}
const dirty = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).stdout?.trim();
if (dirty) console.log('[preflight] WARN: working tree has uncommitted changes:\n' + dirty);

console.log('\n[preflight] summary:');
for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${r.critical ? '' : ' (warning)'}`);
const failed = results.filter((r) => !r.ok && r.critical);
console.log(failed.length ? `\n[preflight] FAILED (${failed.length} critical)` : '\n[preflight] ALL CRITICAL CHECKS PASS');
process.exit(failed.length ? 1 : 0);
