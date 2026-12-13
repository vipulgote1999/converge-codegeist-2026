import { collectPeopleWithLoad } from './whatif.js';
import { blastRadius } from './blast.js';
import { releaseGate } from './outcome.js';
import { decisionImpact } from './drift.js';
import { buildHandoverChecklist } from './handover.js';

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

/**
 * Verify a pasted receipt (cycle 28): recompute the Receipt-ID over the
 * body preceding the final Receipt-ID line.
 * @returns {{status: 'match'|'mismatch'|'no-id', expectedId: string|null, actualId: string|null}}
 */
export function verifyReceipt(text, nowMs = Date.now()) {
  const raw = String(text || '');
  const m = raw.match(/\nReceipt-ID: #([0-9a-f]{8})\s*$/);
  if (!m) return { status: 'no-id', expectedId: null, actualId: null, generatedAt: null, ageHours: null, fresh: null };
  const body = raw.slice(0, m.index);
  const expectedId = receiptHash(body);
  const genMatch = body.match(/Generated: (\S+)/);
  const generatedAt = genMatch ? genMatch[1] : null;
  const parsed = generatedAt ? Date.parse(generatedAt) : NaN;
  const ageHours = Number.isNaN(parsed) ? null : Math.round(((nowMs - parsed) / 3600000) * 10) / 10;
  return {
    status: expectedId === m[1] ? 'match' : 'mismatch',
    expectedId,
    actualId: m[1],
    generatedAt,
    ageHours,
    fresh: ageHours === null ? null : ageHours <= 24,
  };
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
  const checklist = buildHandoverChecklist(packet, cluster);
  if (checklist.items.length) {
    lines.push('');
    lines.push('Handover checklist:');
    for (const item of checklist.items) {
      const mark = item.status === 'ok' ? 'x' : item.status === 'watch' ? '!' : ' ';
      lines.push(`- [${mark}] ${item.label}: ${item.detail}`);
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
export function buildDigestText({ clusters = [], packets = {}, sweep = null, staleDays = 14, generatedAt = null, outcomes = [], coverage = {}, exceptions = {} } = {}) {
  const stale = clusters.filter((c) =>
    c.signals?.some((s) => ['stale-cluster', 'promise-missed', 'promise-at-risk'].includes(s.type)),
  );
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
      const attention = c.signals
        .filter((s) => ['stale-cluster', 'promise-missed', 'promise-at-risk'].includes(s.type))
        .map((s) => s.detail)
        .join(' · ');
      lines.push(`- ${c.requestKeys.join(', ')}${c.matchedBugKey ? ` -> likely ${c.matchedBugKey}` : ''}: ${attention}`);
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
    const gate = releaseGate(outcomes, coverage, exceptions);
    lines.push(`Release gate: ${gate.status.toUpperCase()} — ${gate.detail}`);
  }
  const implicated = decisionImpact(clusters, packets);
  if (implicated.length) {
    lines.push('');
    lines.push('Implicated decisions:');
    for (const d of implicated) {
      lines.push(`- ${d.ref}: ${d.clusterIds.length} cluster(s)${d.bugKeys.length ? `, bugs ${d.bugKeys.join(', ')}` : ''} — ${d.details.join(' · ')}`);
    }
  }
  const workload = collectPeopleWithLoad(packets);
  if (workload.length) {
    lines.push('');
    lines.push('Knowledge holders by load:');
    for (const w of workload) {
      lines.push(`- ${w.person}: ${w.clusterCount} cluster(s), ${w.bugCount} as bug assignee${w.clusterCount >= 2 ? ' — overloaded' : ''}`);
    }
  }
  if (generatedAt) lines.push(`\nGenerated: ${generatedAt}`);
  return withReceiptId(lines.join('\n'));
}

/**
 * Release-notes draft grouped by fix version (cycle 22), from outcome
 * verdicts: verified bugs under Shipped, still-open listed separately,
 * can't-check called out honestly. Same Receipt-ID pinning as receipts.
 */
export function buildReleaseNotesText(outcomes = [], generatedAt = null) {
  const byVersion = new Map();
  for (const o of outcomes) {
    const v = o.version || 'no version';
    if (!byVersion.has(v)) byVersion.set(v, []);
    byVersion.get(v).push(o);
  }
  const lines = ['Release notes draft (from Converge outcome check)', ''];
  if (!byVersion.size) lines.push('No fix-version outcomes to report yet.');
  for (const [version, list] of [...byVersion.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`## ${version}`);
    const shipped = list.filter((o) => o.verdict === 'verified');
    const open = list.filter((o) => o.verdict === 'still-open');
    const unknown = list.filter((o) => o.verdict === 'cannot-check');
    lines.push('Shipped:');
    if (shipped.length) for (const o of shipped) lines.push(`- ${o.bugKey}${o.issueType ? ` (${o.issueType})` : ''}`);
    else lines.push('- none yet');
    if (open.length) {
      lines.push('Still open:');
      for (const o of open) lines.push(`- ${o.bugKey} — ${o.detail}`);
    }
    if (unknown.length) {
      lines.push("Can't verify yet:");
      for (const o of unknown) lines.push(`- ${o.bugKey} — ${o.detail}`);
    }
    lines.push('');
  }
  if (generatedAt) lines.push(`Generated: ${generatedAt}`);
  return withReceiptId(lines.join('\n'));
}

/**
 * Answer-once FAQ (cycle 38, Unwritten-inspired): each duplicate cluster is
 * a repeated question — emit Q (symptom) + A (verdict, evidence, who to ask).
 */
export function buildFaqText(clusters = [], packets = {}, generatedAt = null) {
  const lines = ['# Converge FAQ (answer once)', ''];
  const repeated = clusters.filter((c) => (c.requestKeys || []).length > 1);
  if (!repeated.length) {
    lines.push('No repeated questions yet — duplicate reports will appear here as answered entries.');
  }
  for (const cluster of repeated) {
    const packet = packets[cluster.id];
    lines.push(`## Q: ${packet?.symptom || cluster.requestKeys.join(', ')}`);
    lines.push('');
    lines.push(`Asked ${cluster.requestKeys.length} times (${cluster.requestKeys.join(', ')})${cluster.orgs?.length ? ` · orgs: ${cluster.orgs.join(', ')}` : ''}`);
    const verdict = cluster.matchedBugKey
      ? `Likely ${cluster.matchedBugKey} (${Math.round((cluster.confidence || 0) * 100)}%, ${cluster.matchQuality || 'none'} match)`
      : 'No existing bug matched — escalation would create one';
    lines.push(`A: ${verdict}.`);
    const evidence = (packet?.chain || []).map((h) => h.evidence).filter(Boolean);
    if (evidence.length) lines.push(`Evidence: ${evidence.join(' · ')}`);
    const holder = packet?.contextHolders?.[0];
    if (holder) lines.push(`Ask: ${holder.person} (${holder.role}) — “${holder.question}”`);
    lines.push('');
  }
  if (generatedAt) lines.push(`Generated: ${generatedAt}`);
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
  const checklist = buildHandoverChecklist(packet, cluster);
  if (checklist.items.length) {
    lines.push('');
    lines.push('Handover checklist:');
    for (const item of checklist.items) {
      const mark = item.status === 'ok' ? 'x' : item.status === 'watch' ? '!' : ' ';
      lines.push(`- [${mark}] ${item.label}: ${item.detail}`);
    }
  }
  if (packet.verifiedStamp?.against) {
    lines.push('');
    lines.push(`Verified against ${packet.verifiedStamp.against} · first reported ${packet.verifiedStamp.asOf || 'n/a'}.`);
  }
  if (generatedAt) lines.push(`\nGenerated: ${generatedAt}`);
  return withReceiptId(lines.join('\n'));
}
