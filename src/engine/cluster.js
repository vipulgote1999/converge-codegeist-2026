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
  const sigSets = sigs.map((s) => new Set(s));
  for (let i = 0; i < requests.length; i += 1) {
    for (let j = i + 1; j < requests.length; j += 1) {
      // Eval-driven precision fix (cycle 6): overlap ratio alone merges
      // distinct symptoms sharing 2 generic words (e.g. "password reset
      // email" into "account locked after password change"). Require at
      // least 3 shared terms for a merge edge.
      let shared = 0;
      for (const t of sigSets[i]) if (sigSets[j].has(t)) shared += 1;
      if (shared >= 3 && overlapCoefficient(sigs[i], sigs[j]) >= CLUSTER_THRESHOLD) union(i, j);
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
export function clusterRequests(requests = [], bugs = [], nowISO = null, staleDays = 14) {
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
    // Staleness (Context Radar concept, our logic): quiet cluster = escalation
    // value decays; surface it as a signal, never silently drop the cluster.
    let staleIdleDays = 0;
    if (nowISO) {
      const latest = sorted
        .map((m) => m.updatedAt || m.createdAt)
        .filter(Boolean)
        .sort()
        .at(-1);
      if (latest) {
        const days = Math.floor((new Date(nowISO) - new Date(latest)) / 86400000);
        staleIdleDays = days;
        if (days >= staleDays) {
          // Sprint Scout-style tiers (cycle 21), our thresholds.
          const tier = days >= 60 ? 'Critical — ' : days >= 30 ? 'Very stale — ' : '';
          signals.push({
            type: 'stale-cluster',
            detail: `${tier}No update in ${days}d — may need a nudge`,
          });
        }
      }
    }
    // Promise-missed (cycle 20): a request whose promised duedate has
    // passed while not done. One signal per cluster is enough to act on.
    if (nowISO) {
      const today = nowISO.slice(0, 10);
      for (const m of sorted) {
        if (m.duedate && m.duedate < today && !/done|resolved|closed/i.test(m.status || '')) {
          const overdue = Math.floor((new Date(today) - new Date(m.duedate)) / 86400000);
          signals.push({
            type: 'promise-missed',
            detail: `${m.key} promised ${m.duedate} — ${overdue}d overdue`,
          });
          break;
        }
      }
    }
    // Due-soon countdown (cycle 23, Clockwork-inspired concept): nearest
    // future promise within 3 days on a not-done request.
    if (nowISO) {
      const today = nowISO.slice(0, 10);
      let soonest = null;
      for (const m of sorted) {
        if (
          m.duedate &&
          m.duedate >= today &&
          !/done|resolved|closed/i.test(m.status || '') &&
          (!soonest || m.duedate < soonest.duedate)
        ) {
          soonest = m;
        }
      }
      if (soonest) {
        const inDays = Math.floor((new Date(soonest.duedate) - new Date(today)) / 86400000);
        if (inDays <= 3) {
          signals.push({
            type: 'due-soon',
            detail: `${soonest.key} promised ${soonest.duedate} — due in ${inDays}d`,
          });
        }
      }
    }
    // Promise-at-risk (cycle 24, Kept-inspired preventive slip check):
    // matched bug's planned fix version lands after the promised date.
    if (bug) {
      const latestVersionAt = (bug.fixVersions || []).map((v) => v.at).filter(Boolean).sort().at(-1);
      const earliestPromise = sorted.map((m) => m.duedate).filter(Boolean).sort()[0];
      if (latestVersionAt && earliestPromise) {
        const shipDate = String(latestVersionAt).slice(0, 10);
        if (shipDate > earliestPromise) {
          const slipDays = Math.floor((new Date(shipDate) - new Date(earliestPromise)) / 86400000);
          signals.push({
            type: 'promise-at-risk',
            detail: `${bug.key} ships ${shipDate} vs promised ${earliestPromise} (+${slipDays}d slip)`,
          });
        }
      }
    }
    // Attention priority (cycle 35, our scoring): most urgent first.
    let attentionScore = 0;
    for (const s of signals) {
      if (s.type === 'promise-missed') attentionScore = Math.max(attentionScore, 90);
      else if (s.type === 'promise-at-risk') attentionScore = Math.max(attentionScore, 70);
      else if (s.type === 'due-soon') attentionScore = Math.max(attentionScore, 40);
      else if (s.type === 'stale-cluster')
        attentionScore = Math.max(attentionScore, Math.min(60, staleIdleDays));
    }
    return {
      attentionScore,
      id: `c-${sorted[0].key}`,
      requestKeys: sorted.map((m) => m.key),
      orgs,
      matchedBugKey: bug ? bug.key : null,
      confidence,
      // Precedent-inspired confidence floor, our thresholds: weak matches are
      // labelled as such in UI instead of presented as certainties.
      matchQuality: !bug ? 'none' : confidence >= 0.5 ? 'strong' : 'weak',
      signals,
      firstSeenAt: sorted[0].createdAt || null,
      area: sorted[0].area || null,
    };
  });
  clusters.sort(
    (a, b) =>
      (b.attentionScore || 0) - (a.attentionScore || 0) ||
      b.orgs.length - a.orgs.length ||
      String(a.firstSeenAt || '').localeCompare(String(b.firstSeenAt || '')),
  );
  return clusters;
}
