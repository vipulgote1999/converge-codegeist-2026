import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSampleWorkspace } from '../src/engine/sample.js';
import { clusterRequests } from '../src/engine/cluster.js';
import { rankSuspects } from '../src/engine/rank.js';
import { buildPacket } from '../src/engine/packet.js';

test('sample workspace: engine finds the seeded checkout cluster with bug match', () => {
  const ws = getSampleWorkspace();
  const clusters = clusterRequests(ws.requests, ws.bugs);
  const main = clusters.find((c) => c.requestKeys.includes('SUP-101'));
  assert.ok(main, 'main cluster exists');
  assert.equal(main.requestKeys.length, 3);
  assert.equal(main.orgs.length, 3);
  assert.equal(main.matchedBugKey, 'ENG-214');
  assert.ok(main.confidence > 0.25, `confidence ${main.confidence}`);
});

test('sample workspace: packet chain complete with suspect, holders, stamp', () => {
  const ws = getSampleWorkspace();
  const clusters = clusterRequests(ws.requests, ws.bugs);
  const main = clusters.find((c) => c.requestKeys.includes('SUP-101'));
  const bug = ws.bugs.find((b) => b.key === main.matchedBugKey);
  const suspects = rankSuspects(main, ws.changes);
  assert.ok(suspects.length >= 1);
  const packet = buildPacket({ cluster: main, bug, suspects, links: ws.links, requests: ws.requests });
  assert.ok(packet.chain.length >= 3);
  assert.ok(packet.contextHolders.length >= 2);
  assert.ok(['PR-812', 'v2.14.0'].includes(packet.verifiedStamp.against));
});

test('sample workspace: deterministic across calls', () => {
  assert.deepEqual(getSampleWorkspace(), getSampleWorkspace());
});
