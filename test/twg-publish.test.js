import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packetToDocumentObject } from '../src/twg/publish.js';
import { getSampleWorkspace } from '../src/engine/sample.js';
import { clusterRequests } from '../src/engine/cluster.js';
import { rankSuspects } from '../src/engine/rank.js';
import { buildPacket } from '../src/engine/packet.js';

test('packetToDocumentObject: TWG Document shape with receipt text + workspace perms', () => {
  const ws = getSampleWorkspace();
  const cluster = clusterRequests(ws.requests, ws.bugs)[0];
  const bug = ws.bugs.find((b) => b.key === cluster.matchedBugKey) || null;
  const packet = buildPacket({
    cluster,
    bug,
    suspects: rankSuspects(cluster, ws.changes),
    links: ws.links,
    requests: ws.requests,
  });
  const doc = packetToDocumentObject(cluster, packet, {
    cloudId: 'testsite',
    appId: 'app-123',
    nowMs: Date.parse('2026-12-13T10:00:00Z'),
  });
  assert.equal(doc.schemaVersion, '1.0');
  assert.ok(doc.id.startsWith('converge-packet-'));
  assert.equal(doc.updateSequenceNumber, Date.parse('2026-12-13T10:00:00Z'));
  assert.ok(doc.displayName.includes('SUP-101'));
  assert.ok(doc.url.includes('testsite.atlassian.net'));
  assert.ok(doc.url.includes('app-123'));
  assert.equal(doc.createdAt, cluster.firstSeenAt);
  assert.equal(doc.permissions[0].accessControls[0].principals[0].type, 'ATLASSIAN_WORKSPACE');
  assert.equal(doc['atlassian:document'].type.category, 'DOCUMENT');
  assert.equal(doc['atlassian:document'].content.mimeType, 'text/plain');
  assert.ok(doc['atlassian:document'].content.text.includes('Converge evidence packet'));
  assert.ok(doc['atlassian:document'].content.text.includes('Receipt-ID: #'));
});
