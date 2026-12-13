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

  // Dynamic next step (cycle 48): derived from the packet's top signal.
  let nextStep = 'Escalate (confirm-gated) or nudge if stale — see actions below';
  if (signals.some((s) => s.type === 'promise-missed')) {
    nextStep = 'Nudge the owner and update the customer on the missed promise';
  } else if (signals.some((s) => s.type === 'promise-at-risk')) {
    nextStep = 'Confirm the planned ship date still holds before promising again';
  } else if (drift > 0) {
    nextStep = 'Confirm with the decision owner which decision stands';
  } else if (!cluster.matchedBugKey) {
    nextStep = 'Review the weak/no match manually before escalating';
  } else if (signals.some((s) => s.type === 'stale-cluster')) {
    nextStep = 'Nudge the assignee, then escalate';
  }
  items.push({
    label: 'Next step',
    status: 'ok',
    detail: nextStep,
  });

  return {
    items,
    readyCount: items.filter((i) => i.status === 'ok').length,
  };
}
