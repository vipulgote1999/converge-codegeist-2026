#!/usr/bin/env node
// Record a silent B-roll WebM of the Converge demo flow (cycle 25).
// Drives the real local UI (sample mode) through the demo-script beats:
// dashboard -> evidence packet -> escalate -> stale nudge -> what-if ->
// receipt. Add narration over it (any editor) or re-record live per
// docs/demo-script.md. Output: docs/demo/converge-demo.webm (gitignored).
//
// Usage: node scripts/record-demo.mjs   (starts the Vite dev server if down)
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL = process.env.CONVERGE_UI_URL || 'http://localhost:3000';
const OUT_DIR = path.join(repoRoot, 'docs/demo');
const RAW_DIR = path.join(repoRoot, 'docs/demo/raw');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function serverUp() {
  try {
    const res = await fetch(URL, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

let spawned = null;
async function ensureServer() {
  if (await serverUp()) return;
  spawned = spawn('npm', ['--prefix', 'static/baton', 'run', 'dev'], {
    cwd: repoRoot,
    detached: true,
    stdio: 'ignore',
    env: { ...process.env, PATH: `${process.env.HOME}/.nvm/versions/node/v22.24.0/bin:${process.env.PATH}` },
  });
  for (let i = 0; i < 60; i += 1) {
    if (await serverUp()) return;
    await sleep(500);
  }
  throw new Error('dev server did not come up');
}

async function main() {
  await ensureServer();
  mkdirSync(RAW_DIR, { recursive: true });
  // Prefer the bundled FULL chromium build: headless-shell / system Chrome
  // silently produces no video with recordVideo (found 2026-12-13).
  const cacheDir = path.join(process.env.HOME || '', '.cache/ms-playwright');
  let bundledChromium;
  try {
    const dir = readdirSync(cacheDir).find((d) => d.startsWith('chromium-'));
    if (dir) bundledChromium = path.join(cacheDir, dir, 'chrome-linux64/chrome');
  } catch { /* fall through */ }
  const executablePath =
    (bundledChromium && existsSync(bundledChromium) && bundledChromium) ||
    process.env.CHROME_BIN ||
    (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox'],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 800 } },
  });
  const page = await context.newPage();
  const beat = async (label, fn, pause = 2800) => {
    console.log(`[demo] ${label}`);
    await fn();
    await sleep(pause);
  };

  await beat('open dashboard (sample workspace)', async () => {
    await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
    await page.getByRole('heading', { name: 'Evidence packet' }).waitFor({ state: 'visible', timeout: 20000 });
  }, 3600);

  await beat('expand first evidence receipt', async () => {
    // Attention ordering puts SUP-104 first; select the checkout cluster.
    await page.locator('button', { hasText: 'SUP-101, SUP-102' }).click();
    await page.locator('summary', { hasText: 'Evidence — SUP-101' }).click();
  });

  await beat('escalate with preview + confirm', async () => {
    await page.locator('#converge-escalate').click();
    await page.locator('#converge-confirm-escalate').waitFor({ state: 'visible', timeout: 10000 });
    await sleep(1200);
    await page.locator('#converge-confirm-escalate').click();
    await page.getByText(/Escalated: bug/).waitFor({ state: 'visible', timeout: 10000 });
  }, 3200);

  await beat('select stale SUP-104 cluster and nudge', async () => {
    await page.locator('button', { hasText: 'SUP-104 ·' }).click();
    await page.locator('#converge-nudge').waitFor({ state: 'visible', timeout: 10000 });
    await sleep(800);
    await page.locator('#converge-nudge').click();
    await page.locator('#converge-confirm-nudge').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('#converge-confirm-nudge').click();
    await page.getByText(/Nudged SUP-104/).waitFor({ state: 'visible', timeout: 10000 });
  }, 3200);

  await beat('what-if: simulate maya+omar+priya away', async () => {
    await page.locator('#whatif-person-maya').scrollIntoViewIfNeeded();
    await page.locator('#whatif-person-maya').click();
    await page.locator('#whatif-person-omar').click();
    await page.locator('#whatif-person-priya').click();
    await page.getByText(/All 3 knowledge holders/).waitFor({ state: 'visible', timeout: 10000 });
  }, 3200);

  await beat('copyable receipt: markdown format', async () => {
    await page.locator('summary', { hasText: 'Copyable receipt' }).scrollIntoViewIfNeeded();
    await page.locator('summary', { hasText: 'Copyable receipt' }).click();
    await page.locator('#receipt-format-markdown').click();
  }, 3600);

  await beat('back to top: dashboard hero', async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
  }, 1800);

  await context.close(); // flushes video file
  await browser.close();
  if (spawned) {
    try { process.kill(-spawned.pid, 'SIGTERM'); } catch { /* already gone */ }
  }

  const videos = readdirSync(RAW_DIR)
    .filter((f) => f.endsWith('.webm'))
    .map((f) => path.join(RAW_DIR, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!videos.length) throw new Error('no webm produced');
  const dest = path.join(OUT_DIR, 'converge-demo.webm');
  copyFileSync(videos[0], dest);
  console.log(`[demo] saved ${dest} (${(statSync(dest).size / 1024).toFixed(0)} KB)`);
  console.log('[demo] Next: add narration (editor voiceover) or re-record live per docs/demo-script.md, upload public to YouTube, paste link in submission.');
}

main().catch((e) => {
  console.error('[demo] FAILED:', e.message);
  process.exit(1);
});
