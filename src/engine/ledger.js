// Pure activity-ledger merge (cycle 41, Drift Ledger-inspired concept).
// One chronological trace from streams the app already collects:
// audit actions (escalate/nudge), outcome transitions, latest sweep.
export function buildLedger({ actions = [], events = [], sweep = null } = {}) {
  const entries = [];
  for (const a of actions) {
    entries.push({
      at: a.at || '',
      label: `${a.action} ${(a.issueKeys || []).join(', ')}${a.bugKey ? ` -> ${a.bugKey}` : ''} by ${a.actor || 'unknown'}${a.sample ? ' (sample)' : ''}`,
    });
  }
  for (const e of events) {
    entries.push({
      at: e.at || '',
      label: `outcome ${e.bugKey}: ${e.from} -> ${e.to}`,
    });
  }
  if (sweep?.at) {
    entries.push({
      at: sweep.at,
      label: `daily sweep: ${sweep.staleCount} stale cluster(s)`,
    });
  }
  return entries
    .filter((e) => e.at)
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, 20);
}
