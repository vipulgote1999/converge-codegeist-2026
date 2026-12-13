#!/usr/bin/env node
// Seed the Converge sample workspace (Northwind Pay) as REAL Jira issues in
// your project, so live mode can be tested end-to-end on your site.
// The app itself already defaults to an in-app sample workspace — this script
// is only for testing against real project data.
//
// Usage (your standard Atlassian API token — NOT the Forge scoped token;
// create one at https://id.atlassian.com/manage/api-tokens):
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

const BASE = (process.env.JIRA_BASE || 'https://agentstestingvipul.atlassian.net').replace(/\/$/, '');
const EMAIL = process.env.JIRA_EMAIL;
const TOKEN = process.env.JIRA_API_TOKEN;
const FORCE = process.argv.includes('--force');

if (!EMAIL || !TOKEN) {
  console.error('Missing JIRA_EMAIL and/or JIRA_API_TOKEN.');
  console.error('Create a standard API token at https://id.atlassian.com/manage/api-tokens');
  console.error('(the Forge CLI scoped token used for `forge login` does NOT work for Jira REST).');
  process.exit(2);
}

const auth = Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64');

async function jira(pathname, init = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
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

async function firstProjectKey() {
  const projects = await jira('/rest/api/3/project');
  const first = projects?.[0];
  if (!first) throw new Error('No projects found on this site. Create a project in Jira first (Create project → Team-managed software).');
  return first.key;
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
  const projectKey = process.env.JIRA_PROJECT_KEY || (await firstProjectKey());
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
        },
      }),
    });
    created.push(json.key);
    console.log(`[seed] created ${json.key} (${item.issueTypeName}) — ${item.summary}`);
  }
  console.log(`[seed] done: ${created.join(', ')}`);
  console.log('[seed] Now open Apps → Converge in Jira, enter project key', projectKey, 'in the banner, and analyse live.');
}

main().catch((e) => {
  console.error('[seed] FAILED:', e.message);
  if (/401|403/.test(e.message)) {
    console.error('[seed] Hint: use a standard Atlassian API token (https://id.atlassian.com/manage/api-tokens) for the same account that is a site admin.');
  }
  process.exit(1);
});
