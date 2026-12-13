// Pure decision-impact index over packet drift signals (cycle 37).
// Groups every packet's driftSignals by decision ref so implicated
// decisions are visible once, with their clusters/bugs attached.
export function decisionImpact(clusters = [], packetsByClusterId = {}) {
  const byRef = new Map();
  for (const cluster of clusters) {
    const packet = packetsByClusterId[cluster.id];
    for (const d of packet?.driftSignals || []) {
      const rec = byRef.get(d.ref) || {
        ref: d.ref,
        clusterIds: [],
        bugKeys: [],
        details: [],
      };
      rec.clusterIds.push(cluster.id);
      if (cluster.matchedBugKey && !rec.bugKeys.includes(cluster.matchedBugKey)) {
        rec.bugKeys.push(cluster.matchedBugKey);
      }
      if (d.detail) rec.details.push(d.detail);
      byRef.set(d.ref, rec);
    }
  }
  return [...byRef.values()].sort(
    (a, b) => b.clusterIds.length - a.clusterIds.length || a.ref.localeCompare(b.ref),
  );
}
