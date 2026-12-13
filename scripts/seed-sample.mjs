#!/usr/bin/env node
// Seed the Converge sample workspace (Northwind Pay) as REAL Jira issues in
// your project, so live mode can be tested end-to-end on your site.
// The app itself already defaults to an in-app sample workspace — this script
// is only for testing against real project data.
//
// Easiest: fill the repo-root .env (gitignored; see .env.example) and run
// `node scripts/seed-sample.mjs` — this file loads it automatically.
// Or inline env (your standard Atlassian API token — NOT the Forge scoped
// token; create one at https://id.atlassian.com/manage/api-tokens):
//
//   JIRA_BASE=https://agentstestingvipul.atlassian.net \
//   JIRA_EMAIL=you@example.com \
//   JIRA_API_TOKEN=xxxx \
//   JIRA_PROJECT_KEY=ABC \
//   node scripts/seed-sample.mjs
//
// JIRA_PROJECT_KEY is optional: without it, the first project on the site is
// used. Idempotent: seeded issues carry the label `converge-sample` and a
// re-run skips creation unless you pass --force.
import { getSampleWorkspace } from '../src/engine/sample.js';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import nodePath from 'node:path';

// Mutable: populated in main() after .env load. Env presence is checked
// inside main() so importing this module in tests has no side effects.
let BASE = 'https://agentstestingvipul.atlassian.net';
let EMAIL;
let TOKEN;
const FORCE = process.argv.includes('--force');

/** Minimal .env parser (KEY=VALUE lines, # comments, optional quotes). */
export function parseDotEnv(text) {
  const out = {};
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) out[key] = value;
  }
  return out;
}

/** Load repo-root .env into process.env without overriding real env vars. */
export function loadDotEnvFile() {
  const repoRoot = nodePath.resolve(nodePath.dirname(fileURLToPath(import.meta.url)), '..');
  const envPath = nodePath.join(repoRoot, '.env');
  if (!existsSync(envPath)) return false;
  const parsed = parseDotEnv(readFileSync(envPath, 'utf8'));
  for (const [k, v] of Object.entries(parsed)) {
    if (!(k in process.env)) process.env[k] = v;
  }
  return true;
}

async function jira(pathname, init = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64')}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* keep raw in error below */ }
  if (!res.ok) {
    const detail = json?.errorMessages?.join('; ') || json?.message || text.slice(0, 200);
    throw new Error(`${init.method || 'GET'} ${pathname} -> ${res.status}: ${detail}`);
  }
  return json;
}

function adf(text) {
  return {
    type: 'doc',
    version: 1,
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  };
}

/**
 * Jira project keys: 2-10 chars, uppercase letters/digits/underscore,
 * must start with a letter. 'converge-demo' -> 'CONVERGEDE'.
 */
export function sanitizeProjectKey(input, fallback = 'CD') {
  let key = String(input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '');
  if (!key) key = fallback;
  if (/^[0-9]/.test(key)) key = `P${key}`;
  if (key.length < 2) key = `${key}X`;
  return key.slice(0, 10);
}

async function firstProjectKey() {
  const projects = await jira('/rest/api/3/project');
  return projects?.[0]?.key || null;
}

async function ensureProject(rawKey) {
  const key = sanitizeProjectKey(rawKey);
  // Exists already?
  try {
    await jira(`/rest/api/3/project/${encodeURIComponent(key)}`);
    console.log(`[seed] using existing project ${key}`);
    return key;
  } catch { /* fall through to create */ }
  console.log(`[seed] creating project ${key}…`);
  // Docs (Create project, Cloud REST v3): a projectTemplateKey is required —
  // software basic template below. Omitting it returns 401 on Cloud (found
  // 2026-12-13 against a real site). leadAccountId is best-effort.
  let leadAccountId;
  try {
    leadAccountId = (await jira('/rest/api/3/myself'))?.accountId;
  } catch { /* omit lead if lookup fails */ }
  try {
    await jira('/rest/api/3/project', {
      method: 'POST',
      body: JSON.stringify({
        key,
        name: 'Converge Demo',
        projectTypeKey: 'software',
        projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-basic',
        assigneeType: 'PROJECT_LEAD',
        ...(leadAccountId ? { leadAccountId } : {}),
      }),
    });
  } catch (e) {
    throw new Error(
      `${e.message} — project creation needs the "Administer Jira" global ` +
      'permission. If your token user lacks it, create the project once in ' +
      'the Jira UI (Create project → Team-managed software), then re-run.',
    );
  }
  console.log(`[seed] created project ${key}`);
  return key;
}

async function alreadySeeded(projectKey) {
  const jql = `project = ${projectKey} AND labels = converge-sample`;
  const res = await jira('/rest/api/3/search/jql', {
    method: 'POST',
    body: JSON.stringify({ jql, fields: ['summary'], maxResults: 10 }),
  });
  return (res.issues || []).length;
}

async function main() {
  loadDotEnvFile();
  BASE = (process.env.JIRA_BASE || BASE).replace(/\/$/, '');
  EMAIL = process.env.JIRA_EMAIL;
  TOKEN = process.env.JIRA_API_TOKEN;
  if (!EMAIL || !TOKEN) {
    throw new Error(
      'Missing JIRA_EMAIL and/or JIRA_API_TOKEN. Create a standard API token ' +
      'at https://id.atlassian.com/manage/api-tokens (the Forge CLI scoped ' +
      'token used for `forge login` does NOT work for Jira REST).',
    );
  }
  // Fail fast on bad credentials: several Jira endpoints answer anonymously
  // (GET /project returns []), which masked an invalid token/email pair as a
  // confusing 401 at project-creation time (found 2026-12-13).
  try {
    const me = await jira('/rest/api/3/myself');
    console.log(`[seed] authenticated as ${me.displayName || me.emailAddress || 'unknown'} (${me.accountId || 'no-account-id'})`);
  } catch (e) {
    throw new Error(
      `${e.message} — authentication failed. The API token must be created ` +
      `under the SAME Atlassian account as JIRA_EMAIL=${EMAIL} ` +
      '(sign in at https://id.atlassian.com/manage/api-tokens with that ' +
      'account, create a token there, and retry).',
    );
  }
  // Env key → ensure it exists. No env key → first project, or auto-create
  // 'CD'. (Fixed 2026-12-13: fresh sites have no project, which used to fail
  // the seed before any ticket was created.)
  const requested = process.env.JIRA_PROJECT_KEY;
  let projectKey;
  if (requested) {
    projectKey = await ensureProject(requested);
  } else {
    const existing = await firstProjectKey();
    if (existing) {
      console.log(`[seed] using first project ${existing}`);
      projectKey = existing;
    } else {
      projectKey = await ensureProject('CD');
    }
  }
  console.log(`[seed] project: ${projectKey} on ${BASE}`);

  if (!FORCE && (await alreadySeeded(projectKey)) > 0) {
    console.log('[seed] converge-sample issues already exist — skipping (pass --force to re-seed).');
    return;
  }

  const ws = getSampleWorkspace();
  const items = [
    ...ws.requests.map((r) => ({ ...r, issueTypeName: 'Task' })),
    ...ws.bugs.map((b) => ({ ...b, description: b.description, issueTypeName: 'Bug' })),
  ];

  const created = [];
  for (const item of items) {
    const labels = [
      'converge-sample',
      `area:${item.area}`,
      ...(item.org ? [`org:${item.org.replace(/[^A-Za-z0-9_-]/g, '_')}`] : []),
    ];
    const json = await jira('/rest/api/3/issue', {
      method: 'POST',
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          summary: item.summary,
          description: adf(item.description || ''),
          issuetype: { name: item.issueTypeName },
          labels,
          // Bugs carry their release so Converge's suspect-change ranking has
          // a fixVersion hop in live mode too (parity with sample mode).
          ...(item.issueTypeName === 'Bug' && item.fixVersions?.length
            ? { fixVersions: item.fixVersions.map((v) => ({ name: v.ref })) }
            : {}),
          ...(item.duedate ? { duedate: item.duedate } : {}),
        },
      }),
    });
    created.push(json.key);
    console.log(`[seed] created ${json.key} (${item.issueTypeName}) — ${item.summary}`);
  }
  console.log(`[seed] done: ${created.join(', ')}`);
  console.log('[seed] Now open Apps → Converge in Jira, enter project key', projectKey, 'in the banner, and analyse live.');
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) main().catch((e) => {
  console.error('[seed] FAILED:', e.message);
  if (/401|403/.test(e.message)) {
    console.error('[seed] Hint: use a standard Atlassian API token (https://id.atlassian.com/manage/api-tokens) for the same account that is a site admin.');
  }
  process.exit(1);
});
