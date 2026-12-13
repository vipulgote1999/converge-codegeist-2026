import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packetToDocumentObject, storeConnection, TWG_CONNECTION_KEY } from '../src/twg/publish.js';
import { getSampleWorkspace } from '../src/engine/sample.js';
import { clusterRequests } from '../src/engine/cluster.js';
import { rankSuspects } from '../src/engine/rank.js';
import { buildPacket } from '../src/engine/packet.js';

test('packetToDocumentObject: TWG Document shape with receipt text + workspace perms', () => {
  const ws = getSampleWorkspace();
  const cluster = clusterRequests(ws.requests, ws.bugs, '2026-12-13T09:00:00Z').find((c) =>
    c.requestKeys.includes('SUP-101'),
  );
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

const fakeKvs = () => {
  const m = new Map();
  return {
    map: m,
    async get(k) { return m.get(k) || null; },
    async set(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
};

test('storeConnection: CREATED stores, DELETED clears, incomplete payloads ignored', async () => {
  const kvs = fakeKvs();
  const rec = await storeConnection(kvs, {
    action: 'CREATED',
    connectionId: 'conn-1',
    configProperties: { projectKey: 'CONVERGEDE' },
  });
  assert.equal(rec.connectionId, 'conn-1');
  assert.equal(kvs.map.get(TWG_CONNECTION_KEY).projectKey, 'CONVERGEDE');

  assert.equal(await storeConnection(kvs, { action: 'CREATED', connectionId: 'x' }), null);
  assert.equal(kvs.map.get(TWG_CONNECTION_KEY).connectionId, 'conn-1', 'incomplete payload does not clear');

  assert.equal(await storeConnection(kvs, { action: 'DELETED', connectionId: 'conn-1' }), null);
  assert.equal(kvs.map.has(TWG_CONNECTION_KEY), false);
});
