import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchClusters, getPacket, createEscalation, nudgeAssignee } from '../src/index.js';

test('action searchClusters: sample dashboard search by org finds checkout cluster', async () => {
  const res = await searchClusters({ query: 'Globex', projectKey: 'sample' });
  assert.ok(res.notice.includes('DATA'));
  assert.ok(res.clusters.length >= 1);
  // Both Globex clusters match (SUP-101..103 and SUP-105); order between
  // equal-score ties is by confidence, so assert presence not position.
  assert.ok(res.clusters.some((c) => c.requestKeys.includes('SUP-101')));
});

test('action searchClusters: natural symptom words rank the right cluster first', async () => {
  const res = await searchClusters({ query: 'checkout timeout', projectKey: 'sample' });
  assert.ok(res.clusters.length >= 1);
  assert.ok(res.clusters[0].requestKeys.includes('SUP-101'));
  assert.ok(res.clusters[0].matchScore >= 0.5);
});

test('action searchClusters: nonsense query returns silence (empty)', async () => {
  const res = await searchClusters({ query: 'nonexistentxyzzy', projectKey: 'sample' });
  assert.equal(res.clusters.length, 0);
});

test('action searchClusters: by bug key', async () => {
  const res = await searchClusters({ query: 'ENG-214', projectKey: 'sample' });
  assert.equal(res.clusters[0].matchedBugKey, 'ENG-214');
});

test('action getPacket: returns packet with chain, unknown id errors cleanly', async () => {
  const found = await searchClusters({ query: 'ENG-214', projectKey: 'sample' });
  const res = await getPacket({ clusterId: found.clusters[0].clusterId, projectKey: 'sample' });
  assert.ok(res.packet.chain.length >= 3);
  const missing = await getPacket({ clusterId: 'c-NOPE', projectKey: 'sample' });
  assert.ok(missing.error);
});

test('action nudgeAssignee: confirmation-gated, sample mode reports nudged', async () => {
  const refused = await nudgeAssignee({ issueKey: 'SUP-104', projectKey: 'sample' });
  assert.ok(refused.error.includes('Confirmation required'));
  const ok = await nudgeAssignee({ issueKey: 'SUP-104', projectKey: 'sample', confirmed: true });
  assert.equal(ok.nudged, true);
  assert.equal(ok.sample, true);
});

test('action createEscalation: refuses without explicit confirmation', async () => {
  const res = await createEscalation({ requestKey: 'SUP-101', projectKey: 'sample' });
  assert.ok(res.error.includes('Confirmation required'));
});

test('action createEscalation: confirmed sample escalation writes nothing', async () => {
  const res = await createEscalation({
    requestKey: 'SUP-101',
    bugKey: 'ENG-214',
    confirmed: true,
    projectKey: 'sample',
  });
  assert.equal(res.sample, true);
  assert.equal(res.bugKey, 'ENG-214');
  assert.ok(res.linkedRequests.includes('SUP-101'));
});
