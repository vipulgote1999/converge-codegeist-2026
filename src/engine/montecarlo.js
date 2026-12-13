// Pure seeded Monte Carlo absence rehearsal (cycle 39).
// Concept inspired by NexusTwin's Monte Carlo simulation; model is ours:
// each knowledge holder is independently unavailable with probability p,
// replayed `runs` times with a deterministic LCG so results reproduce.
import { simulateAbsence, collectPeople } from './whatif.js';

function lcg(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * @returns {Array<{clusterId, requestKeys, matchedBugKey, fullRisk: number, anyRisk: number}>}
 *   sorted by fullRisk desc. fullRisk = P(all holders unavailable);
 *   anyRisk = P(full or assignee-out partial).
 */
export function simulateAbsenceRisk(clusters = [], packets = {}, { runs = 1000, seed = 42, p = 0.2 } = {}) {
  const people = collectPeople(packets);
  if (!people.length || !clusters.length) return [];
  const rng = lcg(seed);
  const counts = new Map(clusters.map((c) => [c.id, { full: 0, any: 0 }]));

  for (let r = 0; r < runs; r += 1) {
    const unavailable = people.filter(() => rng() < p);
    if (!unavailable.length) continue;
    const { affected } = simulateAbsence(clusters, packets, unavailable);
    for (const a of affected) {
      const rec = counts.get(a.clusterId);
      if (!rec) continue;
      rec.any += 1;
      if (a.severity === 'full') rec.full += 1;
    }
  }

  return clusters
    .map((c) => ({
      clusterId: c.id,
      requestKeys: c.requestKeys,
      matchedBugKey: c.matchedBugKey,
      fullRisk: Math.round((counts.get(c.id).full / runs) * 1000) / 1000,
      anyRisk: Math.round((counts.get(c.id).any / runs) * 1000) / 1000,
    }))
    .sort((a, b) => b.fullRisk - a.fullRisk || b.anyRisk - a.anyRisk);
}
