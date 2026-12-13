import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReceiptText, buildDigestText, buildMarkdownReceipt, receiptHash, buildReleaseNotesText, verifyReceipt, buildFaqText } from '../src/engine/receipt.js';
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
  assert.ok(text.includes('Handover checklist:'));
  assert.ok(text.includes('- [x] Owner identified: maya'));
  assert.ok(text.includes('Generated: 2026-12-13T10:00:00Z'));
});

test('receipt: drift section only when drift signals exist', () => {
  const { packet, cluster } = samplePacket();
  assert.ok(packet.driftSignals.length >= 1); // CONF-88 in sample
  const text = buildReceiptText({ packet, cluster });
  assert.ok(text.includes('Decision drift:'));
  assert.ok(text.includes('CONF-88'));
});

test('digest: lists stale clusters + workload, handles empty inputs', () => {
  const ws = getSampleWorkspace();
  const clusters = clusterRequests(ws.requests, ws.bugs, '2026-12-13T09:00:00Z');
  const packets = {};
  for (const c of clusters) {
    packets[c.id] = buildPacket({
      cluster: c,
      bug: ws.bugs.find((b) => b.key === c.matchedBugKey) || null,
      suspects: rankSuspects(c, ws.changes),
      links: ws.links,
      requests: ws.requests,
    });
  }
  const text = buildDigestText({
    clusters,
    packets,
    staleDays: 14,
    generatedAt: '2026-12-13T10:00:00Z',
  });
  assert.ok(text.startsWith('Converge sweep digest'));
  assert.ok(text.includes('SUP-104'), 'stale password cluster listed');
  assert.ok(text.includes('maya: 1 cluster(s), 1 as bug assignee'));
  assert.ok(text.includes('priya: 2 cluster(s), 1 as bug assignee — overloaded'));
  assert.ok(text.includes('Suspect blast radius'), 'digest includes blast radius section');
  assert.ok(text.includes('ENG-190 ships 2026-12-05 vs promised 2026-12-01 (+4d slip)'), 'digest lists promise-at-risk slip');
  assert.ok(text.includes('Implicated decisions:'), 'digest lists implicated decisions');
  assert.ok(text.includes('CONF-88:'), 'digest names the implicated decision ref');
  assert.ok(text.includes('Generated: 2026-12-13T10:00:00Z'));
  assert.ok(buildDigestText({}).includes('No stale clusters'));
});

test('markdown receipt: structured headings + verdict + hash pin', () => {
  const { packet, cluster } = samplePacket();
  const md = buildMarkdownReceipt({ packet, cluster, generatedAt: '2026-12-13T10:00:00Z' });
  assert.ok(md.startsWith('# Converge evidence packet'));
  assert.ok(md.includes('## Evidence chain'));
  assert.ok(md.includes('## Verdict'));
  assert.ok(md.includes('**customer symptom → SUP-101**'));
  assert.ok(/Receipt-ID: #[0-9a-f]{8}$/.test(md.trim()));
});

test('receipt hash: deterministic, content-sensitive, verifies its own body', () => {
  assert.equal(receiptHash('abc'), receiptHash('abc'));
  assert.notEqual(receiptHash('abc'), receiptHash('abd'));
  const { packet, cluster } = samplePacket();
  const text = buildReceiptText({ packet, cluster });
  const cut = text.lastIndexOf('\nReceipt-ID: #');
  const body = text.slice(0, cut);
  const id = text.slice(cut + '\nReceipt-ID: #'.length);
  assert.equal(receiptHash(body), id);
  const digest = buildDigestText({ clusters: [cluster], packets: { [cluster.id]: packet } });
  assert.ok(/Receipt-ID: #[0-9a-f]{8}$/.test(digest.trim()));
});

test('digest: outcomes section lists verdicts', () => {
  const text = buildDigestText({
    clusters: [],
    packets: {},
    outcomes: [{ bugKey: 'ENG-214', version: 'v2.14.0', verdict: 'still-open', detail: 'bug still In Progress after v2.14.0' }],
  });
  assert.ok(text.includes('Post-release outcomes:'));
  assert.ok(text.includes('ENG-214 (v2.14.0): still-open'));
  assert.ok(text.includes('Release gate: BLOCKED'));
});

test('release notes: groups by version with shipped/still-open/cant-check', () => {
  const text = buildReleaseNotesText([
    { bugKey: 'ENG-180', version: 'v2.13.0', verdict: 'verified', detail: 'bug closed in v2.13.0 and clustered requests done' },
    { bugKey: 'ENG-214', version: 'v2.14.0', verdict: 'still-open', detail: 'bug still In Progress after v2.14.0' },
    { bugKey: 'ENG-999', version: null, verdict: 'cannot-check', detail: 'no fix version recorded' },
  ], '2026-12-13T10:00:00Z');
  assert.ok(text.includes('## v2.13.0'));
  assert.ok(text.includes('Shipped:\n- ENG-180'));
  assert.ok(text.includes('Still open:\n- ENG-214'));
  assert.ok(text.includes("Can't verify yet:"));
  assert.ok(/Receipt-ID: #[0-9a-f]{8}$/.test(text.trim()));
  assert.ok(buildReleaseNotesText([]).includes('No fix-version outcomes'));
});

test('verifyReceipt: match for intact receipt, mismatch when tampered, no-id otherwise', () => {
  const { packet, cluster } = samplePacket();
  const text = buildReceiptText({ packet, cluster });
  const ok = verifyReceipt(text);
  assert.equal(ok.status, 'match');
  assert.equal(ok.expectedId, ok.actualId);

  const tampered = verifyReceipt(text.replace('SUP-101', 'SUP-999'));
  assert.equal(tampered.status, 'mismatch');

  assert.equal(verifyReceipt('just some text').status, 'no-id');
  assert.equal(verifyReceipt('').status, 'no-id');

  const md = buildMarkdownReceipt({ packet, cluster });
  assert.equal(verifyReceipt(md).status, 'match');
});

test('faq: repeated clusters become Q&A with verdict, evidence, holder', () => {
  const ws = getSampleWorkspace();
  const clusters = clusterRequests(ws.requests, ws.bugs, '2026-12-13T09:00:00Z');
  const packets = {};
  for (const c of clusters) {
    packets[c.id] = buildPacket({
      cluster: c,
      bug: ws.bugs.find((b) => b.key === c.matchedBugKey) || null,
      suspects: rankSuspects(c, ws.changes),
      links: ws.links,
      requests: ws.requests,
    });
  }
  const faq = buildFaqText(clusters, packets, '2026-12-13T10:00:00Z');
  assert.ok(faq.startsWith('# Converge FAQ (answer once)'));
  assert.ok(faq.includes('## Q: Checkout payment timeout at payment step'));
  assert.ok(faq.includes('Asked 3 times (SUP-101, SUP-102, SUP-103)'));
  assert.ok(faq.includes('A: Likely ENG-214'));
  assert.ok(faq.includes('maya'));
  assert.ok(/Receipt-ID: #[0-9a-f]{8}$/.test(faq.trim()));
  assert.ok(buildFaqText([], {}).includes('No repeated questions yet'));
  assert.equal(verifyReceipt(faq).status, 'match');
});

test('verifyReceipt freshness: age computed from Generated line, stale after 24h', () => {
  const { packet, cluster } = samplePacket();
  const text = buildReceiptText({ packet, cluster, generatedAt: '2026-12-13T10:00:00Z' });
  const fresh = verifyReceipt(text, Date.parse('2026-12-13T12:00:00Z'));
  assert.equal(fresh.status, 'match');
  assert.equal(fresh.ageHours, 2);
  assert.equal(fresh.fresh, true);
  const stale = verifyReceipt(text, Date.parse('2026-12-15T12:00:00Z'));
  assert.equal(stale.ageHours, 50);
  assert.equal(stale.fresh, false);
});

test('receipt: null packet degrades gracefully', () => {
  assert.ok(buildReceiptText({}).includes('no cluster selected'));
  assert.ok(buildReceiptText().includes('no cluster selected'));
});
