import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../src/service.js';
import { normalizeIssue } from '../src/jira/client.js';

function fakeClient(overrides = {}) {
  const calls = [];
  return {
    calls,
    async getProject(key) { calls.push(`getProject:${key}`); return { key }; },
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
    },
  };
  const n = normalizeIssue(raw);
  assert.equal(n.description, 'payment timeout');
  assert.equal(n.org, 'Acme');
  assert.equal(n.area, 'checkout');
  assert.deepEqual(n.commenters, ['Omar']);
  assert.ok(!JSON.stringify(n).includes('SECRET_COMMENT_BODY'));
});
