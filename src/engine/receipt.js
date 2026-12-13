import { collectPeopleWithLoad } from './whatif.js';

// Pure plain-text evidence receipt builder (cycle 4). Format is ours;
// the copyable-receipt concept is inspired by competitor entries
// (see research/competitor-ideas-log.md). No I/O.
export function buildReceiptText({ packet, cluster, generatedAt = null } = {}) {
  if (!packet || !cluster) return 'Converge evidence packet (no cluster selected)';
  const lines = [];
  lines.push('Converge evidence packet');
  lines.push(`Cluster: ${(cluster.requestKeys || []).join(', ')}`);
  if (cluster.orgs?.length) lines.push(`Organisations: ${cluster.orgs.join(', ')}`);
  if (packet.symptom) lines.push(`Symptom: ${packet.symptom}`);
  lines.push('');
  lines.push('Evidence chain:');
  (packet.chain || []).forEach((hop, i) => {
    lines.push(`${i + 1}. ${hop.from} -> ${hop.to}`);
    lines.push(`   Evidence: ${hop.evidence}`);
  });
  lines.push('');
  if (cluster.matchedBugKey) {
    const pct = Math.round((cluster.confidence || 0) * 100);
    const quality = cluster.matchQuality || 'none';
    lines.push(`Verdict: likely ${cluster.matchedBugKey} (${pct}% signature overlap, ${quality} match)`);
  } else {
    lines.push('Verdict: no existing bug matched — escalation would create one');
  }
  if (packet.driftSignals?.length) {
    lines.push('');
    lines.push('Decision drift:');
    for (const d of packet.driftSignals) lines.push(`- ${d.ref}: ${d.detail}`);
  }
  if (packet.contextHolders?.length) {
    lines.push('');
    lines.push('Who knows this — ask them:');
    for (const h of packet.contextHolders) {
      lines.push(`- ${h.person} (${h.role}): "${h.question}"`);
    }
  }
  if (packet.verifiedStamp?.against) {
    lines.push('');
    lines.push(`Verified against: ${packet.verifiedStamp.against} · first reported ${packet.verifiedStamp.asOf || 'n/a'}`);
  }
  if (generatedAt) lines.push(`Generated: ${generatedAt}`);
  return lines.join('\n');
}

/**
 * Dashboard-level sweep digest (cycle 9): stale clusters + holder workload
 * as one copyable text block for standups/handover notes.
 */
export function buildDigestText({ clusters = [], packets = {}, sweep = null, staleDays = 14, generatedAt = null } = {}) {
  const stale = clusters.filter((c) => c.signals?.some((s) => s.type === 'stale-cluster'));
  const lines = [];
  lines.push('Converge sweep digest');
  lines.push(`Stale threshold: ${staleDays} days · Clusters analysed: ${clusters.length} · Stale: ${stale.length}`);
  if (sweep?.at) lines.push(`Last daily sweep: ${sweep.at} (${sweep.staleCount} stale cluster${sweep.staleCount === 1 ? '' : 's'} recorded)`);
  lines.push('');
  if (!stale.length) {
    lines.push('No stale clusters. Quiet work older than the threshold would be listed here.');
  } else {
    lines.push('Stale clusters:');
    for (const c of stale) {
      const staleSignal = c.signals.find((s) => s.type === 'stale-cluster');
      lines.push(`- ${c.requestKeys.join(', ')}${c.matchedBugKey ? ` -> likely ${c.matchedBugKey}` : ''}: ${staleSignal.detail}`);
    }
  }
  const workload = collectPeopleWithLoad(packets);
  if (workload.length) {
    lines.push('');
    lines.push('Knowledge holders by load:');
    for (const w of workload) {
      lines.push(`- ${w.person}: ${w.clusterCount} cluster(s), ${w.bugCount} as bug assignee`);
    }
  }
  if (generatedAt) lines.push(`\nGenerated: ${generatedAt}`);
  return lines.join('\n');
}
