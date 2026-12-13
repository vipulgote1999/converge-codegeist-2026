// Pure what-if absence simulation over escalation clusters (cycle 5).
// Concept inspired by competitor what-if views; logic/data model are ours:
// we simulate holder absence over Converge packets, not an area graph.

/**
 * @param {Array<{id, requestKeys, matchedBugKey, matchedHolder?}>} clusters
 * @param {Object<string,{contextHolders?: Array<{person, role}>}>} packetsByClusterId
 * @param {string[]} unavailablePeople
 * @returns {{unavailable: string[], affected: Array<{clusterId, requestKeys, matchedBugKey, holders, severity: 'full'|'partial', reason}>, unaffectedCount: number}}
 */
export function simulateAbsence(clusters = [], packetsByClusterId = {}, unavailablePeople = []) {
  const unavailable = new Set(unavailablePeople);
  const affected = [];
  let unaffectedCount = 0;

  for (const cluster of clusters) {
    const packet = packetsByClusterId[cluster.id];
    const holders = (packet?.contextHolders || []).map((h) => h.person);
    const assigneeHolder = (packet?.contextHolders || []).find((h) => h.role === 'bug-assignee');
    if (!cluster.matchedBugKey || holders.length === 0) {
      unaffectedCount += 1;
      continue;
    }
    const outHolders = holders.filter((p) => unavailable.has(p));
    if (outHolders.length === 0) {
      unaffectedCount += 1;
      continue;
    }
    const allOut = outHolders.length === holders.length;
    const assigneeOut = assigneeHolder ? unavailable.has(assigneeHolder.person) : false;
    if (allOut) {
      affected.push({
        clusterId: cluster.id,
        requestKeys: cluster.requestKeys,
        matchedBugKey: cluster.matchedBugKey,
        holders,
        severity: 'full',
        reason: `All ${holders.length} knowledge holder${holders.length === 1 ? '' : 's'} unavailable (${outHolders.join(', ')})`,
      });
    } else if (assigneeOut) {
      affected.push({
        clusterId: cluster.id,
        requestKeys: cluster.requestKeys,
        matchedBugKey: cluster.matchedBugKey,
        holders,
        severity: 'partial',
        reason: `Bug assignee ${assigneeHolder.person} unavailable; ${holders.length - outHolders.length} holder(s) remain`,
      });
    } else {
      unaffectedCount += 1;
    }
  }

  return { unavailable: [...unavailable], affected, unaffectedCount };
}

/** Unique context-holder people across all packets (for picker chips). */
export function collectPeople(packetsByClusterId = {}) {
  const people = new Set();
  for (const packet of Object.values(packetsByClusterId)) {
    for (const h of packet?.contextHolders || []) people.add(h.person);
  }
  return [...people].sort();
}

/**
 * Workload per holder (Context Radar grouping concept, our data):
 * clusterCount = packets where the person is any holder;
 * bugCount = packets where the person is the bug assignee.
 */
export function collectPeopleWithLoad(packetsByClusterId = {}) {
  const byPerson = new Map();
  for (const packet of Object.values(packetsByClusterId)) {
    for (const h of packet?.contextHolders || []) {
      const rec = byPerson.get(h.person) || { person: h.person, clusterCount: 0, bugCount: 0 };
      rec.clusterCount += 1;
      if (h.role === 'bug-assignee') rec.bugCount += 1;
      byPerson.set(h.person, rec);
    }
  }
  return [...byPerson.values()].sort((a, b) => b.clusterCount - a.clusterCount || a.person.localeCompare(b.person));
}
