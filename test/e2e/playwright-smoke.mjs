// Headless Playwright smoke test for the Converge Custom UI (local-dev mode).
// Run: npm run test:e2e   (auto-starts the Vite dev server if not running)
// Exits non-zero on the first failed assertion, printing what it expected.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const URL = process.env.CONVERGE_UI_URL || 'http://localhost:3000';
const SHOT = path.join(repoRoot, 'test/e2e/last-run.png');
const HERO = path.join(repoRoot, 'docs/images/dashboard-sample.png');
const PANEL_SHOT = path.join(repoRoot, 'docs/images/panel-sample.png');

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
  console.log('[e2e] dev server not running — starting vite…');
  spawned = spawn('npm', ['--prefix', 'static/baton', 'run', 'dev'], {
    cwd: repoRoot,
    detached: true,
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i += 1) {
    if (await serverUp()) return;
    await sleep(500);
  }
  throw new Error('Vite dev server did not come up on ' + URL);
}

function chromePath() {
  const candidates = [
    process.env.CHROME_BIN,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) if (existsSync(c)) return c;
  return undefined; // playwright-core falls back to its own bundled chromium
}

async function expectVisible(page, locator, label, timeout = 15000) {
  try {
    // .first(): text locators like /SUP-101/ legitimately match several nodes;
    // waitFor() strict-mode-rejects multi-match locators.
    await locator.first().waitFor({ state: 'visible', timeout });
    console.log(`  ok - ${label}`);
  } catch {
    throw new Error(`FAILED expectation: ${label}`);
  }
}

const browser = await chromium.launch({ headless: true, executablePath: chromePath(), args: ['--no-sandbox'] });
try {
  await ensureServer();
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));

  console.log(`[e2e] goto ${URL}`);
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });

  await expectVisible(page, page.getByText(/Sample data/), 'sample-data banner visible');
  await expectVisible(page, page.getByText(/SUP-101/), 'seeded checkout cluster SUP-101 visible');
  await expectVisible(page, page.getByText('Evidence packet'), 'evidence packet heading visible');
  await expectVisible(page, page.getByText(/Signature overlap with ENG-214/), 'evidence chain rendered');
  await expectVisible(page, page.getByText(/Who knows this/), 'context holders section visible');
  await expectVisible(page, page.getByText(/Escalation readiness:/), 'readiness score visible on packet');
  await expectVisible(page, page.getByText(/Handover checklist/), 'handover checklist visible on packet');
  await expectVisible(page, page.getByText(/promised 2026-12-01/), 'promise-missed signal visible on SUP-104 card');
  await expectVisible(page, page.getByText(/ships 2026-12-05 vs promised/), 'promise-at-risk slip visible on SUP-104 card');
  await expectVisible(page, page.getByText(/promised 2026-12-15/), 'due-soon signal visible on SUP-101 card');

  // Hero screenshot for the Devpost gallery (clean first-screen state).
  mkdirSync(path.dirname(HERO), { recursive: true });
  await page.screenshot({ path: HERO });
  console.log(`  ok - hero screenshot: ${HERO}`);

  // Cycle 18: issue-panel mode via ?panel= simulation + screenshot asset.
  const panelPage = await browser.newPage({ viewport: { width: 430, height: 800 } });
  await panelPage.goto(`${URL}/?panel=SUP-101`, { waitUntil: 'networkidle', timeout: 30000 });
  await expectVisible(panelPage, panelPage.getByText(/Issue panel · mode: panel/), 'panel mode renders locally via ?panel=');
  await expectVisible(panelPage, panelPage.locator('#converge-escalate'), 'panel packet shows escalate action');
  await panelPage.screenshot({ path: PANEL_SHOT });
  console.log(`  ok - panel screenshot: ${PANEL_SHOT}`);
  await panelPage.close();

  // Attention ordering puts SUP-104 first; select the checkout cluster explicitly.
  await page.locator('button', { hasText: 'SUP-101, SUP-102' }).click();
  await page.locator('#converge-escalate').click();
  console.log('  ok - clicked #converge-escalate');
  await expectVisible(page, page.locator('#converge-confirm-escalate'), 'confirm button appears after escalate tap');
  await expectVisible(page, page.getByText(/Preview: link/), 'escalate write preview visible before confirm');

  await page.locator('#converge-confirm-escalate').click();
  console.log('  ok - clicked #converge-confirm-escalate');
  await expectVisible(page, page.getByText(/Escalated: bug/), 'escalation result visible');
  await expectVisible(page, page.getByText(/nothing was written/), 'sample-mode no-write notice visible');

  // Cycle 2: stale cluster (SUP-104, quiet since Nov 20) exposes the nudge.
  await page.locator('button', { hasText: 'SUP-104 ·' }).click();
  console.log('  ok - selected stale SUP-104 cluster');
  await expectVisible(page, page.locator('#converge-nudge'), 'nudge button appears for stale cluster');
  await page.locator('#converge-nudge').click();
  await expectVisible(page, page.locator('#converge-confirm-nudge'), 'nudge confirm appears');
  await page.locator('#converge-confirm-nudge').click();
  await expectVisible(page, page.getByText(/Nudged SUP-104/), 'nudge result visible');

  await expectVisible(page, page.getByText(/sweep=/), 'debug footer shows sweep status');

  // Cycle 7: raising the stale threshold to 30d clears the stale signal.
  await page.locator('select[aria-label="Stale threshold days"]').selectOption('30');
  await page.waitForTimeout(800);
  const nudgeAfter = await page.locator('#converge-nudge').count();
  if (nudgeAfter !== 0) throw new Error(`FAILED expectation: nudge hidden at 30d threshold (count=${nudgeAfter})`);
  console.log('  ok - 30d threshold clears stale nudge');

  // Cycle 4: copyable plain-text receipt.
  await page.locator('summary', { hasText: 'Copyable receipt' }).click();
  const receiptBox = page.locator('textarea[aria-label="Evidence receipt plain text"]');
  await expectVisible(page, receiptBox, 'receipt textarea visible after expand');
  const receiptVal = await receiptBox.inputValue();
  if (!receiptVal.includes('Converge evidence packet') || !receiptVal.includes('Verdict:')) {
    throw new Error(`FAILED expectation: receipt content (got: ${receiptVal.slice(0, 160)}…)`);
  }
  console.log('  ok - receipt text contains header + verdict');
  await page.locator('#receipt-format-markdown').click();
  const mdVal = await receiptBox.inputValue();
  if (!mdVal.includes('## Evidence chain') || !mdVal.includes('Receipt-ID: #')) {
    throw new Error(`FAILED expectation: markdown receipt (got: ${mdVal.slice(0, 160)}…)`);
  }
  console.log('  ok - markdown receipt format with hash pin');
  // Cycle 28: paste the markdown receipt into the verifier -> MATCH.
  await page.locator('summary', { hasText: 'Verify a receipt' }).click();
  await page.locator('textarea[aria-label="Paste receipt to verify"]').fill(mdVal);
  await page.locator('#converge-verify-receipt').click();
  await expectVisible(page, page.getByText(/Receipt verified/), 'receipt verification MATCH visible');
  await expectVisible(page, page.getByText(/fresh <24h/), 'receipt freshness shown after verify');

  // Cycle 5: what-if absence simulation over sample holders.
  await page.locator('#whatif-person-maya').click();
  await page.locator('#whatif-person-omar').click();
  await page.locator('#whatif-person-priya').click();
  await expectVisible(page, page.getByText(/All 3 knowledge holders/), 'what-if full absence warning visible');
  await expectVisible(page, page.getByText(/Monte Carlo rehearsal/), 'monte carlo rehearsal section visible');

  await expectVisible(page, page.getByText(/Engine quality/), 'in-product eval quality panel visible');
  // Heading locator (not getByText): the digest textarea also contains this
  // phrase and is first in DOM order while its <details> is closed.
  await expectVisible(page, page.locator('h3', { hasText: 'Suspect blast radius' }), 'suspect blast radius section visible');
  await expectVisible(page, page.getByText(/Post-release outcome check/), 'outcome verification section visible');
  await expectVisible(page, page.getByText(/Decisions implicated/), 'decision impact section visible');
  await expectVisible(page, page.locator('strong', { hasText: 'Release gate:' }), 'release gate blocked line visible (still-open outcomes)');
  // Cycle 42: accepting a 30d exception for ENG-214 leaves 1 unexplained.
  await page.locator('#exception-set-ENG-214').click();
  await expectVisible(page, page.getByText(/exception until/), 'exception chip visible after accept');
  await expectVisible(page, page.locator('p', { hasText: '1 unexplained' }), 'gate narrows to 1 unexplained after exception');
  await page.locator('summary', { hasText: 'Release notes draft' }).click();
  const rnBox = page.locator('textarea[aria-label="Release notes draft plain text"]');
  await expectVisible(page, rnBox, 'release notes textarea visible after expand');
  const rnVal = await rnBox.inputValue();
  if (!rnVal.includes('## v2.13.0') || !rnVal.includes('ENG-180')) {
    throw new Error(`FAILED expectation: release notes content (got: ${rnVal.slice(0, 160)}…)`);
  }
  console.log('  ok - release notes draft lists shipped ENG-180 under v2.13.0');
  await expectVisible(page, page.getByText(/maya \(1 cluster\)/), 'what-if chip shows holder workload');
  await expectVisible(page, page.getByText(/priya \(2 clusters\) · overloaded/), 'overloaded holder flagged on chip');
  // Threshold was raised to 30d above; restore 14d so the digest lists SUP-104.
  await page.locator('select[aria-label="Stale threshold days"]').selectOption('14');
  await page.waitForTimeout(800);
  await page.locator('summary', { hasText: 'Copyable sweep digest' }).click();
  const digestBox = page.locator('textarea[aria-label="Sweep digest plain text"]');
  await expectVisible(page, digestBox, 'sweep digest textarea visible after expand');
  const digestVal = await digestBox.inputValue();
  if (!digestVal.includes('Converge sweep digest') || !digestVal.includes('SUP-104')) {
    throw new Error(`FAILED expectation: digest content (got: ${digestVal.slice(0, 160)}…)`);
  }
  console.log('  ok - sweep digest lists stale SUP-104');

  // Cycle 21: agent-write policy toggle flips local state.
  const writesBox = page.locator('#converge-agent-writes');
  await expectVisible(page, writesBox, 'agent writes policy toggle visible');
  if (!(await writesBox.isChecked())) throw new Error('FAILED expectation: writes toggle initially checked');
  await writesBox.uncheck();
  if (await writesBox.isChecked()) throw new Error('FAILED expectation: writes toggle unchecks');
  console.log('  ok - agent writes toggle flips off');
  await writesBox.check();

  await page.locator('summary', { hasText: 'Answer-once FAQ' }).click();
  const faqBox = page.locator('textarea[aria-label="Answer-once FAQ plain text"]');
  await expectVisible(page, faqBox, 'FAQ textarea visible after expand');
  const faqVal = await faqBox.inputValue();
  if (!faqVal.includes('## Q: Checkout payment timeout')) {
    throw new Error(`FAILED expectation: FAQ content (got: ${faqVal.slice(0, 160)}…)`);
  }
  console.log('  ok - answer-once FAQ lists the checkout question');

  await page.screenshot({ path: SHOT, fullPage: true });
  console.log(`[e2e] PASS — screenshot: ${SHOT}`);
} finally {
  await browser.close();
  if (spawned) {
    try { process.kill(-spawned.pid, 'SIGTERM'); } catch { /* already gone */ }
  }
}
