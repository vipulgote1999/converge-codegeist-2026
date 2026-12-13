// Pure suspect blast-radius aggregation (cycle 16).
// Definition (v1, documented in UI): a cluster's blast counts toward its
// packet's TOP suspect change (verifiedStamp.against) only.
export function blastRadius(clusters = [], packetsByClusterId = {}) {
  const byRef = new Map();
  for (const cluster of clusters) {
    const ref = packetsByClusterId[cluster.id]?.verifiedStamp?.against;
    if (!ref) continue;
    const rec = byRef.get(ref) || { ref, clusterIds: [], requestKeys: [], bugKeys: [] };
    rec.clusterIds.push(cluster.id);
    rec.requestKeys.push(...(cluster.requestKeys || []));
    if (cluster.matchedBugKey) rec.bugKeys.push(cluster.matchedBugKey);
    byRef.set(ref, rec);
  }
  return [...byRef.values()]
    .map((r) => ({ ...r, clusterCount: r.clusterIds.length, requestCount: r.requestKeys.length }))
    .sort((a, b) => b.requestCount - a.requestCount || a.ref.localeCompare(b.ref));
}
