import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReceiptText } from '../src/engine/receipt.js';
import { getSampleWorkspace } from '../src/engine/sample.js';
import { clusterRequests } from '../src/engine/cluster.js';
import { rankSuspects } from '../src/engine/rank.js';
import { buildPacket } from '../src/engine/packet.js';

function samplePacket() {
  const ws = getSampleWorkspace();
  const clusters = clusterRequests(ws.requests, ws.bugs, '2026-12-13T09:00:00Z');
  const cluster = clusters.find((c) => c.requestKeys.includes('SUP-101'));
  const bug = ws.bugs.find((b) => b.key === cluster.matchedBugKey);
  const packet = buildPacket({
    cluster,
    bug,
    suspects: rankSuspects(cluster, ws.changes),
    links: ws.links,
    requests: ws.requests,
  });
  return { packet, cluster };
}

test('receipt: contains header, chain with evidence, verdict, holders, stamp', () => {
  const { packet, cluster } = samplePacket();
  const text = buildReceiptText({ packet, cluster, generatedAt: '2026-12-13T10:00:00Z' });
  assert.ok(text.startsWith('Converge evidence packet'));
  assert.ok(text.includes('SUP-101, SUP-102, SUP-103'));
  assert.ok(text.includes('1. customer symptom -> SUP-101'));
  assert.ok(text.includes('Evidence:'));
  assert.ok(/Verdict: likely ENG-214 \(\d+% signature overlap, (strong|weak) match\)/.test(text));
  assert.ok(text.includes('Who knows this'));
  assert.ok(text.includes('maya'));
  assert.ok(text.includes('Verified against: PR-812'));
  assert.ok(text.includes('Generated: 2026-12-13T10:00:00Z'));
});

test('receipt: drift section only when drift signals exist', () => {
  const { packet, cluster } = samplePacket();
  assert.ok(packet.driftSignals.length >= 1); // CONF-88 in sample
  const text = buildReceiptText({ packet, cluster });
  assert.ok(text.includes('Decision drift:'));
  assert.ok(text.includes('CONF-88'));
});

test('receipt: null packet degrades gracefully', () => {
  assert.ok(buildReceiptText({}).includes('no cluster selected'));
  assert.ok(buildReceiptText().includes('no cluster selected'));
});
