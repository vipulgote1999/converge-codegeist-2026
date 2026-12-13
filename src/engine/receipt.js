import { collectPeopleWithLoad } from './whatif.js';
import { blastRadius } from './blast.js';

/** djb2 fingerprint (8 hex chars) — pin a receipt to its exact content. */
export function receiptHash(text) {
  let h = 5381;
  const s = String(text);
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, '0');
}

function withReceiptId(body) {
  return `${body}\nReceipt-ID: #${receiptHash(body)}`;
}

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
  return withReceiptId(lines.join('\n'));
}

/**
 * Dashboard-level sweep digest (cycle 9): stale clusters + holder workload
 * as one copyable text block for standups/handover notes.
 */
export function buildDigestText({ clusters = [], packets = {}, sweep = null, staleDays = 14, generatedAt = null, outcomes = [] } = {}) {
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
  const blast = blastRadius(clusters, packets);
  if (blast.length) {
    lines.push('');
    lines.push('Suspect blast radius (top suspect per cluster):');
    for (const b of blast) {
      lines.push(`- ${b.ref}: ${b.clusterCount} cluster(s), ${b.requestCount} request(s)`);
    }
  }
  if (outcomes?.length) {
    lines.push('');
    lines.push('Post-release outcomes:');
    for (const o of outcomes) {
      lines.push(`- ${o.bugKey} (${o.version || 'no version'}): ${o.verdict} — ${o.detail}`);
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
  return withReceiptId(lines.join('\n'));
}

/**
 * Markdown variant of the packet receipt (cycle 11): structured for pasting
 * into coding agents / docs. Same data, same hash pinning as plain text.
 */
export function buildMarkdownReceipt({ packet, cluster, generatedAt = null } = {}) {
  if (!packet || !cluster) return '# Converge evidence packet\n\n(no cluster selected)';
  const lines = [];
  lines.push('# Converge evidence packet');
  lines.push('');
  lines.push(`**Cluster:** ${(cluster.requestKeys || []).join(', ')}`);
  if (cluster.orgs?.length) lines.push(`**Organisations:** ${cluster.orgs.join(', ')}`);
  if (packet.symptom) lines.push(`**Symptom:** ${packet.symptom}`);
  lines.push('');
  lines.push('## Evidence chain');
  lines.push('');
  (packet.chain || []).forEach((hop, i) => {
    lines.push(`${i + 1}. **${hop.from} → ${hop.to}**`);
    lines.push(`   - Evidence: “${hop.evidence}”`);
  });
  lines.push('');
  if (cluster.matchedBugKey) {
    const pct = Math.round((cluster.confidence || 0) * 100);
    lines.push(`## Verdict`);
    lines.push('');
    lines.push(`Likely ${cluster.matchedBugKey} (${pct}% signature overlap, ${cluster.matchQuality || 'none'} match).`);
  } else {
    lines.push('## Verdict');
    lines.push('');
    lines.push('No existing bug matched — escalation would create one.');
  }
  if (packet.driftSignals?.length) {
    lines.push('');
    lines.push('## Decision drift');
    lines.push('');
    for (const d of packet.driftSignals) lines.push(`- ⚠ **${d.ref}**: ${d.detail}`);
  }
  if (packet.contextHolders?.length) {
    lines.push('');
    lines.push('## Who knows this — ask them');
    lines.push('');
    for (const h of packet.contextHolders) lines.push(`- **${h.person}** (${h.role}): “${h.question}”`);
  }
  if (packet.verifiedStamp?.against) {
    lines.push('');
    lines.push(`Verified against ${packet.verifiedStamp.against} · first reported ${packet.verifiedStamp.asOf || 'n/a'}.`);
  }
  if (generatedAt) lines.push(`\nGenerated: ${generatedAt}`);
  return withReceiptId(lines.join('\n'));
}
