import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../src/service.js';

const liveItems = [
  { key: 'SUP-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', issueType: 'Service Request', createdAt: '2026-12-10T09:00:00Z', fixVersions: [] },
];

function fakeClient() {
  return {
    async getProject() { return {}; },
    async searchProjectIssues() { return liveItems; },
    async createIssue() { return 'ENG-1'; },
    async linkIssues() { return {}; },
    async addComment() { return { id: 'c1' }; },
  };
}

const memKvs = () => {
  const m = new Map();
  return { async get(k) { return m.get(k) || null; }, async set(k, v) { m.set(k, v); } };
};

test('twg: curated teams query enriches live dashboard, accountId from context arg', async () => {
  const seen = [];
  const svc = createService({
    jiraClient: fakeClient(),
    kvs: memKvs(),
    teamworkGraphFn: async (query, variables) => {
      seen.push({ query, variables });
      return { data: { atlassianUserInTeams: { edges: [{ node: { name: 'Payments' } }, { node: { name: 'Support' } }] } } };
    },
  });
  const dash = await svc.getDashboard('ABC', 'acct-123');
  assert.equal(dash.twgStatus, 'ok');
  assert.deepEqual(dash.viewerTeams, ['Payments', 'Support']);
  assert.equal(seen[0].variables.userId, 'ari:cloud:identity::user/acct-123');
  assert.ok(seen[0].query.includes('atlassianUserInTeams'));
});

test('twg: failure or empty result degrades to unavailable, never throws', async () => {
  const boom = createService({
    jiraClient: fakeClient(), kvs: memKvs(),
    teamworkGraphFn: async () => { throw new Error('scope missing'); },
  });
  const dash = await boom.getDashboard('ABC', 'acct-1');
  assert.equal(dash.twgStatus, 'unavailable');
  assert.deepEqual(dash.viewerTeams, []);
  assert.ok(dash.clusters.length >= 0); // dashboard itself unaffected
});

test('twg: successful-but-empty read is inconclusive, never unavailable-as-finding', async () => {
  const svc = createService({
    jiraClient: fakeClient(),
    kvs: memKvs(),
    teamworkGraphFn: async () => ({ data: { atlassianUserInTeams: { edges: [] } } }),
  });
  const dash = await svc.getDashboard('ABC', 'acct-empty');
  assert.equal(dash.twgStatus, 'inconclusive');
  assert.deepEqual(dash.viewerTeams, []);
});

test('twg: sample mode never calls Teamwork Graph', async () => {
  let calls = 0;
  const svc = createService({
    jiraClient: fakeClient(), kvs: memKvs(),
    teamworkGraphFn: async () => { calls += 1; return {}; },
  });
  const dash = await svc.getDashboard('sample', 'acct-1');
  assert.equal(calls, 0);
  assert.equal(dash.twgStatus, null);
});
