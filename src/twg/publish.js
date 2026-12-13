// Teamwork Graph connector publishing (cycle 29, phase 1).
// Publishes escalation packets as atlassian:document objects so Rovo/Search
// can find them. Dev-environment only until admin configuration is verified
// on a real site (see research/twg-connector-spike.md).
import { graph } from '@forge/teamwork-graph';
import { buildReceiptText } from '../engine/receipt.js';

export function packetToDocumentObject(cluster, packet, { cloudId, appId, nowMs = Date.now() } = {}) {
  const generatedAt = new Date(nowMs).toISOString();
  const text = buildReceiptText({ packet, cluster, generatedAt });
  return {
    schemaVersion: '1.0',
    id: `converge-packet-${cluster.id}`,
    updateSequenceNumber: nowMs,
    displayName: `Converge packet: ${(cluster.requestKeys || []).join(', ')}`,
    url: cloudId ? `https://${cloudId}.atlassian.net/jira/apps/${appId}` : 'https://developer.atlassian.com/',
    createdAt: cluster.firstSeenAt || generatedAt,
    lastUpdatedAt: generatedAt,
    permissions: [{ accessControls: [{ principals: [{ type: 'ATLASSIAN_WORKSPACE' }] }] }],
    'atlassian:document': {
      type: { category: 'DOCUMENT' },
      content: { mimeType: 'text/plain', text },
    },
  };
}

export const TWG_CONNECTION_KEY = 'baton:twgConnection';

/**
 * Persist/clear the active connector connection (phase 2: the daily sweep
 * reads this record to re-publish without needing SDK task registration).
 * @returns the stored record or null when cleared/ignored
 */
export async function storeConnection(kvs, payload) {
  if (!kvs) return null;
  if (payload?.action === 'DELETED') {
    try { await kvs.delete(TWG_CONNECTION_KEY); } catch { /* best-effort */ }
    return null;
  }
  const projectKey = String(payload?.configProperties?.projectKey || '').trim();
  const connectionId = payload?.connectionId;
  if (!projectKey || !connectionId) return null;
  const record = { connectionId, projectKey, at: Date.now() };
  try { await kvs.set(TWG_CONNECTION_KEY, record); } catch { /* best-effort */ }
  return record;
}

export async function publishPackets({ connectionId, projectKey, cloudId, appId, getDashboard }) {
  const dash = await getDashboard(projectKey);
  const objects = (dash.clusters || [])
    .slice(0, 100)
    .map((c) => packetToDocumentObject(c, dash.packets?.[c.id], { cloudId, appId }));
  if (!objects.length) return { published: 0 };
  const response = await graph.setObjects({ objects, connectionId });
  return { published: objects.length, response };
}
