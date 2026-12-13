// Pure handover checklist builder (cycle 40, ShiftBridge-inspired concept).
// Deterministic items over packet/cluster signals; statuses are
// ok | watch | missing (text-first, never colour-only).
export function buildHandoverChecklist(packet, cluster) {
  const items = [];
  if (!packet || !cluster) return { items, readyCount: 0 };

  const assignee = (packet.contextHolders || []).find((h) => h.role === 'bug-assignee');
  items.push(
    assignee
      ? { label: 'Owner identified', status: 'ok', detail: assignee.person }
      : { label: 'Owner identified', status: 'missing', detail: 'no bug assignee known' },
  );

  const hops = packet.chain?.length || 0;
  items.push(
    hops >= 3
      ? { label: 'Evidence chain complete', status: 'ok', detail: `${hops} hops with receipts` }
      : { label: 'Evidence chain complete', status: 'watch', detail: `only ${hops} hop(s) — thin evidence` },
  );

  const signals = cluster.signals || [];
  if (signals.some((s) => s.type === 'promise-missed')) {
    items.push({ label: 'Promise status', status: 'watch', detail: 'promised date already passed — update the customer' });
  } else if (signals.some((s) => s.type === 'promise-at-risk')) {
    items.push({ label: 'Promise status', status: 'watch', detail: 'planned fix lands after the promised date' });
  } else {
    items.push({ label: 'Promise status', status: 'ok', detail: 'no promise risk detected' });
  }

  const stale = signals.find((s) => s.type === 'stale-cluster');
  items.push(
    stale
      ? { label: 'Freshness', status: 'watch', detail: stale.detail }
      : { label: 'Freshness', status: 'ok', detail: 'active recently' },
  );

  const drift = packet.driftSignals?.length || 0;
  items.push(
    drift
      ? { label: 'Decision drift', status: 'watch', detail: `${drift} decision(s) drifted — confirm which stands` }
      : { label: 'Decision drift', status: 'ok', detail: 'no drifted decisions' },
  );

  items.push({
    label: 'Next step',
    status: 'ok',
    detail: 'Escalate (confirm-gated) or nudge if stale — see actions below',
  });

  return {
    items,
    readyCount: items.filter((i) => i.status === 'ok').length,
  };
}
