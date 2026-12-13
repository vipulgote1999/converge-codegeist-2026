// Pure clustering of support requests against each other and known bugs. No I/O.
import { extractSignature, overlapCoefficient } from './signature.js';

const CLUSTER_THRESHOLD = 0.3; // request↔request term jaccard
const BUG_MATCH_THRESHOLD = 0.25; // cluster↔bug term jaccard

function sigOf(item) {
  return extractSignature(`${item.summary || ''} ${item.description || ''}`).terms;
}

function unionFindClusters(requests) {
  const parent = requests.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const sigs = requests.map(sigOf);
  for (let i = 0; i < requests.length; i += 1) {
    for (let j = i + 1; j < requests.length; j += 1) {
      if (overlapCoefficient(sigs[i], sigs[j]) >= CLUSTER_THRESHOLD) union(i, j);
    }
  }
  const groups = new Map();
  requests.forEach((req, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(req);
  });
  return [...groups.values()];
}

function bestBugMatch(members, bugs) {
  if (!bugs.length) return { bug: null, confidence: 0, bugSignals: [] };
  const memberSigs = members.map(sigOf);
  let best = null;
  for (const bug of bugs) {
    const bugSig = sigOf(bug);
    const sims = memberSigs.map((s) => overlapCoefficient(s, bugSig));
    const avg = sims.reduce((a, b) => a + b, 0) / sims.length;
    const memberArea = members[0]?.area;
    const areaBonus = memberArea && bug.area && memberArea === bug.area ? 0.15 : 0;
    const confidence = Math.min(1, avg + areaBonus);
    if (!best || confidence > best.confidence) {
      best = {
        bug,
        confidence: Math.round(confidence * 100) / 100,
        avgSim: avg,
      };
    }
  }
  if (!best || best.confidence < BUG_MATCH_THRESHOLD) {
    return { bug: null, confidence: best ? best.confidence : 0, bugSignals: [] };
  }
  return {
    bug: best.bug,
    confidence: best.confidence,
    bugSignals: [
      {
        type: 'bug-signature-match',
        detail: `Signature overlap with ${best.bug.key} (score ${best.confidence.toFixed(2)})`,
      },
    ],
  };
}

/**
 * @param {Array<{key,summary,description?,org?,createdAt?,area?}>} requests
 * @param {Array<{key,summary,description?,area?,createdAt?}>} bugs
 * @returns {Array<{id,requestKeys,orgs,matchedBugKey,confidence,signals,firstSeenAt,area}>}
 */
export function clusterRequests(requests = [], bugs = []) {
  const clusters = unionFindClusters(requests).map((members) => {
    const sorted = [...members].sort((a, b) =>
      String(a.createdAt || '').localeCompare(String(b.createdAt || '')),
    );
    const orgs = [...new Set(sorted.map((m) => m.org).filter(Boolean))];
    const { bug, confidence, bugSignals } = bestBugMatch(sorted, bugs);
    const signals = [...bugSignals];
    if (sorted.length > 1) {
      signals.push({
        type: 'similar-requests',
        detail: `${sorted.length} requests share one signature`,
      });
    }
    if (orgs.length > 1) {
      signals.push({
        type: 'cross-org',
        detail: `Same symptom reported by ${orgs.length} orgs: ${orgs.join(', ')}`,
      });
    }
    return {
      id: `c-${sorted[0].key}`,
      requestKeys: sorted.map((m) => m.key),
      orgs,
      matchedBugKey: bug ? bug.key : null,
      confidence,
      signals,
      firstSeenAt: sorted[0].createdAt || null,
      area: sorted[0].area || null,
    };
  });
  clusters.sort(
    (a, b) =>
      b.orgs.length - a.orgs.length ||
      String(a.firstSeenAt || '').localeCompare(String(b.firstSeenAt || '')),
  );
  return clusters;
}
