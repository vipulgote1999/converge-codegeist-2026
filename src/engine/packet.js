// Pure evidence-packet builder. Every node in the chain carries the artifact
// that proves it (Attest steal, spec Round 2 R2-8). No I/O.
import { tokenize } from './signature.js';

/**
 * Round-3 amendment (R3-2): who actually knows this area, and the specific
 * question to ask them — derived from the matched bug's assignee/commenters.
 * @param {{assignee?, commenters?: string[], area?}} bug
 * @param {string} symptomTopTerm
 */
function contextHolders(bug, symptomTerm) {
  if (!bug) return [];
  const holders = [];
  const seen = new Set();
  const push = (person, role) => {
    if (!person || seen.has(person)) return;
    seen.add(person);
    holders.push({
      person,
      role,
      question: `What usually breaks first in ${bug.area || 'this area'} when "${symptomTerm}" shows up?`,
    });
  };
  push(bug.assignee, 'bug-assignee');
  for (const c of bug.commenters || []) push(c, 'bug-commenter');
  return holders;
}

/**
 * @param {{cluster, bug, suspects, links, requests}} input
 *   links: [{type:'decision'|'page'|'pr', ref, title, evidence, contradicts?}]
 * @returns {{symptom, chain, timeline, driftSignals, contextHolders, verifiedStamp}}
 */
export function buildPacket({ cluster, bug = null, suspects = [], links = [], requests = [] }) {
  const topRequest =
    requests.find((r) => r.key === (cluster.requestKeys || [])[0]) || requests[0] || {};
  const symptomTerms = tokenize(topRequest.summary || '');
  const topSuspect = suspects[0] || null;

  const chain = [
    {
      from: 'customer symptom',
      to: topRequest.key || 'request',
      evidence: topRequest.summary || cluster.requestKeys?.join(', ') || 'requests',
    },
  ];
  if (bug) {
    chain.push({
      from: topRequest.key || 'cluster',
      to: bug.key,
      evidence:
        cluster.signals.find((s) => s.type === 'bug-signature-match')?.detail ||
        `matched bug ${bug.key}`,
    });
  }
  if (topSuspect) {
    chain.push({
      from: bug?.key || 'cluster',
      to: topSuspect.ref,
      evidence: topSuspect.reasons.join('; ') || topSuspect.ref,
    });
  }
  for (const link of links) {
    chain.push({
      from: bug?.key || topRequest.key || 'cluster',
      to: link.ref,
      evidence: link.evidence || link.title || link.ref,
    });
  }

  const driftSignals = links
    .filter((l) => l.contradicts)
    .map((l) => ({
      type: 'decision-drift',
      ref: l.ref,
      detail: l.evidence || l.title || l.ref,
    }));

  const timeline = [
    ...(topSuspect ? [{ at: null, event: `Suspect change ${topSuspect.ref} (${topSuspect.kind})` }] : []),
    { at: cluster.firstSeenAt, event: `First report ${cluster.requestKeys?.[0] || ''}`.trim() },
    ...(bug?.createdAt ? [{ at: bug.createdAt, event: `Bug ${bug.key} filed` }] : []),
  ].sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));

  return {
    symptom: topRequest.summary || null,
    chain,
    timeline,
    driftSignals,
    contextHolders: contextHolders(
      bug,
      symptomTerms.find((t) => t !== (bug?.area || '')) || symptomTerms[0] || 'this symptom',
    ),
    verifiedStamp: {
      against: topSuspect?.ref || null,
      asOf: cluster.firstSeenAt,
    },
  };
}
