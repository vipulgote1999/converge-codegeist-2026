import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../src/service.js';
import { normalizeIssue } from '../src/jira/client.js';

function fakeClient(overrides = {}) {
  const calls = [];
  return {
    calls,
    async getProject(key) { calls.push(`getProject:${key}`); return { key }; },
    async listProjects() { calls.push('listProjects'); return overrides.projects || []; },
    async searchProjectIssues(key) {
      calls.push(`search:${key}`);
      return overrides.items || [];
    },
    async createIssue() { calls.push('createIssue'); return 'ENG-500'; },
    async linkIssues(a, b) { calls.push(`link:${a}->${b}`); return {}; },
    async addComment(key) { calls.push(`comment:${key}`); return { id: `c-${key}` }; },
  };
}

function fakeKvs() {
  const map = new Map();
  const order = [];
  return {
    map, order,
    async get(k) { order.push(`get:${k}`); return map.get(k) || null; },
    async set(k, v) { order.push(`set:${k}`); map.set(k, v); },
  };
}

const liveItems = [
  { key: 'SUP-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', issueType: 'Service Request', createdAt: '2026-12-10T09:00:00Z', fixVersions: [] },
  { key: 'ENG-9', summary: 'Payment gateway checkout timeout', description: 'checkout payment timeout gateway', org: null, area: 'checkout', issueType: 'Bug', assignee: 'maya', commenters: [], createdAt: '2026-12-11T08:00:00Z', fixVersions: [{ ref: 'v2.14.0', at: '2026-12-09T18:00:00Z' }] },
];

test('sample mode: dashboard short-circuits, zero Jira calls', async () => {
  const client = fakeClient();
  const svc = createService({ jiraClient: client, kvs: fakeKvs() });
  const dash = await svc.getDashboard('sample');
  assert.equal(dash.source, 'sample');
  assert.ok(dash.clusters.length >= 1);
  assert.equal(client.calls.length, 0);
});

test('live mode: permission check happens before cache read', async () => {
  const client = fakeClient({ items: liveItems });
  const kvs = fakeKvs();
  const svc = createService({ jiraClient: client, kvs });
  const seq = [];
  const origGet = client.getProject;
  client.getProject = async (k) => { seq.push('permission'); return origGet(k); };
  const origKvsGet = kvs.get;
  kvs.get = async (k) => { seq.push('cache'); return origKvsGet(k); };
  await svc.getDashboard('ABC');
  assert.deepEqual(seq.slice(0, 2), ['permission', 'cache']);
});

test('live mode: fresh cache skips search; contents hold no comment bodies', async () => {
  const client = fakeClient({ items: liveItems });
  const kvs = fakeKvs();
  let t = 1000;
  const svc = createService({ jiraClient: client, kvs, now: () => t });
  await svc.getDashboard('ABC');
  const searchesAfterFirst = client.calls.filter((c) => c.startsWith('search')).length;
  t += 60 * 1000; // 1 minute later, within 6h TTL
  await svc.getDashboard('ABC');
  assert.equal(client.calls.filter((c) => c.startsWith('search')).length, searchesAfterFirst);
  const cached = [...kvs.map.values()][0];
  assert.ok(!JSON.stringify(cached).includes('SECRET_COMMENT_BODY'));
  assert.ok(cached.items.every((i) => !('comment' in i)));
});

test('escalate sample mode: performs no writes', async () => {
  const client = fakeClient();
  const svc = createService({ jiraClient: client, kvs: fakeKvs() });
  const res = await svc.escalate({ requestKey: 'SUP-101' });
  assert.equal(res.sample, true);
  assert.ok(res.linkedRequests.includes('SUP-101'));
  assert.equal(client.calls.length, 0);
});

test('live mode: plain Jira Task items cluster and match bugs (not just JSM requests)', async () => {
  const items = [
    { key: 'ABC-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', issueType: 'Task', createdAt: '2026-12-10T09:00:00Z', fixVersions: [] },
    { key: 'ABC-2', summary: 'Checkout fails payment timeout', description: 'checkout payment timeout', org: 'Globex', area: 'checkout', issueType: 'Story', createdAt: '2026-12-10T10:00:00Z', fixVersions: [] },
    { key: 'ABC-9', summary: 'Payment gateway checkout timeout', description: 'checkout payment timeout gateway', org: null, area: 'checkout', issueType: 'Bug', assignee: 'maya', commenters: [], createdAt: '2026-12-11T08:00:00Z', fixVersions: [] },
  ];
  const svc = createService({ jiraClient: fakeClient({ items }), kvs: fakeKvs() });
  const dash = await svc.getDashboard('ABC');
  const cluster = dash.clusters.find((c) => c.requestKeys.includes('ABC-1'));
  assert.ok(cluster, 'task cluster exists');
  assert.ok(cluster.requestKeys.includes('ABC-2'));
  assert.equal(cluster.matchedBugKey, 'ABC-9');
});

test('sample dashboard: coverage reported and suspect hop present via fixVersions', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs() });
  const dash = await svc.getDashboard('sample');
  assert.ok(dash.coverage.requests >= 4);
  assert.ok(dash.coverage.bugs >= 2);
  assert.equal(dash.coverage.capped, false);
  const main = dash.clusters.find((c) => c.requestKeys.includes('SUP-101'));
  assert.ok(main.matchQuality === 'strong' || main.matchQuality === 'weak');
  const packet = dash.packets[main.id];
  assert.ok(packet.chain.some((h) => h.to === 'v2.14.0'), JSON.stringify(packet.chain));
  assert.ok(packet.driftSignals.some((d) => d.ref === 'CONF-88'));
});

test('nudge sample mode: first nudge ok, repeat within 7d -> cooldown', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs(), now: () => 1000000 });
  const first = await svc.nudge({ issueKey: 'SUP-104', projectKey: 'sample' });
  assert.equal(first.nudged, true);
  assert.equal(first.sample, true);
  const second = await svc.nudge({ issueKey: 'SUP-104', projectKey: 'sample' });
  assert.equal(second.nudged, false);
  assert.equal(second.reason, 'cooldown');
  assert.ok(second.nextAllowedAt);
});

test('nudge live mode: comments once, then cooldown blocks repeats', async () => {
  const client = fakeClient();
  const svc = createService({ jiraClient: client, kvs: fakeKvs(), now: () => 1000000 });
  const res = await svc.nudge({ issueKey: 'ABC-1', projectKey: 'ABC' });
  assert.equal(res.nudged, true);
  assert.equal(res.sample, false);
  assert.ok(client.calls.some((c) => c === 'comment:ABC-1'));
  const again = await svc.nudge({ issueKey: 'ABC-1', projectKey: 'ABC' });
  assert.equal(again.nudged, false);
  assert.equal(client.calls.filter((c) => c === 'comment:ABC-1').length, 1);
});

test('sweep: stale clusters recorded per project and surfaced on dashboard', async () => {
  const items = [
    { key: 'ABC-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', issueType: 'Task', createdAt: '2026-10-20T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z', fixVersions: [] },
    { key: 'ABC-9', summary: 'Payment gateway checkout timeout', description: 'checkout payment timeout gateway', org: null, area: 'checkout', issueType: 'Bug', assignee: 'maya', commenters: [], createdAt: '2026-10-21T08:00:00Z', updatedAt: '2026-11-02T08:00:00Z', fixVersions: [] },
  ];
  const client = fakeClient({ items, projects: [{ key: 'ABC' }] });
  const kvs = fakeKvs();
  const now = () => Date.parse('2026-12-13T09:00:00Z');
  const svc = createService({ jiraClient: client, kvs, now });

  const res = await svc.runStalenessSweep();
  assert.equal(res.projectsScanned, 1);
  assert.equal(res.staleTotal, 1);
  const rec = kvs.map.get('baton:sweep:ABC');
  assert.ok(rec.staleClusters[0].requestKeys.includes('ABC-1'));
  assert.ok(!JSON.stringify(rec).includes('Checkout payment timeout'), 'keys only, no issue text stored');

  const dash = await svc.getDashboard('ABC');
  assert.equal(dash.sweep.staleCount, 1);
  assert.ok(dash.sweep.at.startsWith('2026-12-13'));
});

test('sweep: dashboard sweep is null for sample mode', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs() });
  const dash = await svc.getDashboard('sample');
  assert.equal(dash.sweep, null);
});

test('settings: stale threshold defaults to 14, persists per project, validates input', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs() });
  const before = await svc.getDashboard('sample');
  assert.equal(before.staleDays, 14);

  const saved = await svc.setStaleThreshold('sample', 7);
  assert.deepEqual(saved, { projectKey: 'sample', staleDays: 7 });
  const after = await svc.getDashboard('sample');
  assert.equal(after.staleDays, 7);

  await assert.rejects(() => svc.setStaleThreshold('sample', 10), /must be one of 7, 14, 30/);
});

test('settings: live setStaleThreshold permission-checks the project first', async () => {
  const client = fakeClient();
  const svc = createService({ jiraClient: client, kvs: fakeKvs() });
  await svc.setStaleThreshold('ABC', 30);
  assert.ok(client.calls.includes('getProject:ABC'));
});

test('audit: escalate+nudge recorded with actor, dashboard surfaces recentActions', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs(), now: () => 1000000 });
  await svc.escalate({ requestKey: 'SUP-101', actor: 'acct-1' });
  await svc.nudge({ issueKey: 'SUP-104', projectKey: 'sample', actor: 'acct-2' });
  const dash = await svc.getDashboard('sample');
  assert.equal(dash.recentActions.length, 2);
  assert.equal(dash.recentActions[0].action, 'nudge');
  assert.equal(dash.recentActions[0].actor, 'acct-2');
  assert.equal(dash.recentActions[1].action, 'escalate');
  assert.equal(dash.recentActions[1].actor, 'acct-1');
  assert.equal(dash.recentActions[1].sample, true);
  assert.ok(dash.recentActions[1].issueKeys.includes('SUP-101'));
});

test('audit: list capped at 50, newest first', async () => {
  const kvs = fakeKvs();
  kvs.map.set('baton:audit', Array.from({ length: 50 }, (_, i) => ({ action: `old-${i}` })));
  const svc = createService({ jiraClient: fakeClient(), kvs, now: () => 1000000 });
  await svc.nudge({ issueKey: 'SUP-104', projectKey: 'sample' });
  const list = kvs.map.get('baton:audit');
  assert.equal(list.length, 50);
  assert.equal(list[0].action, 'nudge');
});

test('availability: self-only, validated, flags holders until date passes', async () => {
  const svc = createService({
    jiraClient: fakeClient({ items: liveItems }),
    kvs: fakeKvs(),
    now: () => Date.parse('2026-12-13T09:00:00Z'),
  });
  await assert.rejects(() => svc.setMyAvailability(null, '2026-12-20'), /accountId required/);
  await assert.rejects(() => svc.setMyAvailability('maya', '20-12-2026'), /YYYY-MM-DD/);

  const saved = await svc.setMyAvailability('maya', '2026-12-20');
  assert.equal(saved.awayUntil, '2026-12-20');
  const dash = await svc.getDashboard('ABC');
  const packet = dash.packets[dash.clusters[0].id];
  const maya = packet.contextHolders.find((h) => h.person === 'maya');
  assert.equal(maya.awayUntil, '2026-12-20');

  const cleared = await svc.setMyAvailability('maya', null);
  assert.equal(cleared.awayUntil, null);
  const dash2 = await svc.getDashboard('ABC');
  const maya2 = dash2.packets[dash2.clusters[0].id].contextHolders.find((h) => h.person === 'maya');
  assert.equal(maya2.awayUntil, undefined);
});

test('sweep trend: history appends per run, caps at 7, surfaces on dashboard', async () => {
  const items = [
    { key: 'ABC-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', issueType: 'Task', createdAt: '2026-10-20T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z', fixVersions: [] },
  ];
  const client = fakeClient({ items, projects: [{ key: 'ABC' }] });
  const kvs = fakeKvs();
  let t = Date.parse('2026-12-13T09:00:00Z');
  const svc = createService({ jiraClient: client, kvs, now: () => t });

  await svc.runStalenessSweep(); // stale (Nov 1 -> Dec 13 = 42d)
  t = Date.parse('2026-12-14T09:00:00Z');
  items.length = 0; // fresh items on second run: no stale clusters
  items.push({ ...liveItems[0] });
  await svc.runStalenessSweep();

  const hist = kvs.map.get('baton:sweepHistory:ABC');
  assert.equal(hist.length, 2);
  assert.deepEqual(hist.map((h) => h.staleCount), [1, 0]);

  const dash = await svc.getDashboard('ABC');
  assert.deepEqual(dash.sweep.trend, [1, 0]);
  assert.equal(dash.sweep.staleCount, 0);
});

test('outcomes: sample dashboard reports ENG-214 still-open after v2.14.0', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs() });
  const dash = await svc.getDashboard('sample');
  const eng214 = dash.outcomes.find((o) => o.bugKey === 'ENG-214');
  assert.ok(eng214);
  assert.equal(eng214.version, 'v2.14.0');
  assert.equal(eng214.verdict, 'still-open');
});

test('sample dashboard: SUP-104 carries promise-missed + stale signals', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs(), now: () => Date.parse('2026-12-13T09:00:00Z') });
  const dash = await svc.getDashboard('sample');
  const c104 = dash.clusters.find((c) => c.requestKeys.includes('SUP-104'));
  assert.ok(c104.signals.some((s) => s.type === 'promise-missed'));
  assert.ok(c104.signals.some((s) => s.type === 'stale-cluster'));
});

test('policy: agentWrites=false blocks escalate+nudge writes, settings merge preserves staleDays', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs() });
  await svc.setStaleThreshold('sample', 7);
  const saved = await svc.setAgentWrites('sample', false);
  assert.deepEqual(saved, { projectKey: 'sample', agentWrites: false });

  const esc = await svc.escalate({ requestKey: 'SUP-101', projectKey: 'sample', actor: 'acct-1' });
  assert.equal(esc.blocked, true);
  assert.equal(esc.reason, 'agent-writes-disabled');
  const nud = await svc.nudge({ issueKey: 'SUP-104', projectKey: 'sample', actor: 'acct-1' });
  assert.equal(nud.blocked, true);

  const dash = await svc.getDashboard('sample');
  assert.equal(dash.agentWrites, false);
  assert.equal(dash.staleDays, 7, 'staleDays preserved across policy write');
  assert.equal(dash.recentActions.length, 0, 'blocked writes are not audited as performed');

  await assert.rejects(() => svc.setAgentWrites('sample', 'yes'), /boolean/);
  await svc.setAgentWrites('sample', true);
  const esc2 = await svc.escalate({ requestKey: 'SUP-101', projectKey: 'sample' });
  assert.equal(esc2.sample, true);
});

test('regressions: sweep records verified->still-open transition, dashboard surfaces it', async () => {
  const bug = { key: 'ABC-9', summary: 'Payment gateway checkout timeout', description: 'checkout payment timeout gateway', org: null, area: 'checkout', issueType: 'Bug', assignee: 'maya', commenters: [], status: 'Done', createdAt: '2026-12-01T08:00:00Z', fixVersions: [{ ref: 'v1', at: '2026-12-05T18:00:00Z' }] };
  const items = [
    { key: 'ABC-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', issueType: 'Task', status: 'Done', createdAt: '2026-12-01T09:00:00Z', fixVersions: [] },
    bug,
  ];
  const client = fakeClient({ items, projects: [{ key: 'ABC' }] });
  const kvs = fakeKvs();
  let t = Date.parse('2026-12-13T09:00:00Z');
  const svc = createService({ jiraClient: client, kvs, now: () => t });

  await svc.runStalenessSweep(); // records verified baseline, no transitions yet
  let dash = await svc.getDashboard('ABC');
  assert.equal(dash.outcomes.find((o) => o.bugKey === 'ABC-9').verdict, 'verified');
  assert.equal(dash.outcomeEvents.length, 0);

  bug.status = 'In Progress'; // regression: fix stopped being true
  t = Date.parse('2026-12-14T09:00:00Z'); // +24h busts the 6h items cache
  await svc.runStalenessSweep();

  dash = await svc.getDashboard('ABC');
  assert.equal(dash.outcomes.find((o) => o.bugKey === 'ABC-9').verdict, 'still-open');
  assert.equal(dash.outcomeEvents.length, 1);
  assert.equal(dash.outcomeEvents[0].from, 'verified');
  assert.equal(dash.outcomeEvents[0].to, 'still-open');
  assert.equal(dash.outcomeEvents[0].bugKey, 'ABC-9');
});

test('exceptions: set validates + persists, dashboard surfaces map, clear removes', async () => {
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs() });
  await assert.rejects(() => svc.setOutcomeException('sample', 'ENG-214', '20-12-2026'), /YYYY-MM-DD/);
  await assert.rejects(() => svc.setOutcomeException('sample', '', '2026-12-20'), /bugKey required/);

  const saved = await svc.setOutcomeException('sample', 'ENG-214', '2026-12-20', 'acct-9');
  assert.equal(saved.exception.until, '2026-12-20');
  assert.equal(saved.exception.actor, 'acct-9');

  const dash = await svc.getDashboard('sample');
  assert.equal(dash.exceptions['ENG-214'].until, '2026-12-20');

  await svc.setOutcomeException('sample', 'ENG-214', null);
  const dash2 = await svc.getDashboard('sample');
  assert.equal(dash2.exceptions['ENG-214'], undefined);
});

test('escalate idempotency: repeat escalate posts nothing twice (sample + live)', async () => {
  // Sample path
  const svc = createService({ jiraClient: fakeClient(), kvs: fakeKvs() });
  const first = await svc.escalate({ requestKey: 'SUP-101', projectKey: 'sample', actor: 'a' });
  assert.equal(first.alreadyApplied, undefined);
  const second = await svc.escalate({ requestKey: 'SUP-101', projectKey: 'sample', actor: 'a' });
  assert.equal(second.alreadyApplied, true);
  const dash = await svc.getDashboard('sample');
  assert.equal(dash.recentActions.filter((a) => a.action === 'escalate').length, 1);

  // Live path
  const client = fakeClient({ items: liveItems });
  const live = createService({ jiraClient: client, kvs: fakeKvs() });
  const l1 = await live.escalate({ requestKey: 'SUP-1', projectKey: 'ABC' });
  assert.equal(l1.sample, false);
  const commentsAfterFirst = client.calls.filter((c) => c.startsWith('comment:')).length;
  const l2 = await live.escalate({ requestKey: 'SUP-1', projectKey: 'ABC' });
  assert.equal(l2.alreadyApplied, true);
  assert.equal(client.calls.filter((c) => c.startsWith('comment:')).length, commentsAfterFirst);
});

test('normalizeIssue: ADF text flattened, comment bodies dropped, authors kept', () => {
  const raw = {
    key: 'SUP-7',
    fields: {
      summary: 'Checkout timeout',
      description: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'payment timeout' }] }] },
      issuetype: { name: 'Service Request' },
      components: [{ name: 'Checkout' }],
      labels: ['org:Acme'],
      assignee: { displayName: 'Maya' },
      comment: { comments: [{ author: { displayName: 'Omar' }, body: 'SECRET_COMMENT_BODY' }] },
      fixVersions: [],
      duedate: '2026-12-01',
    },
  };
  const n = normalizeIssue(raw);
  assert.equal(n.duedate, '2026-12-01');
  assert.equal(n.description, 'payment timeout');
  assert.equal(n.org, 'Acme');
  assert.equal(n.area, 'checkout');
  assert.deepEqual(n.commenters, ['Omar']);
  assert.ok(!JSON.stringify(n).includes('SECRET_COMMENT_BODY'));
});
