// Pure escalation-readiness scoring (cycle 36, FlightDeck-inspired concept).
// Advisory only: never blocks escalate/nudge writes (policy does that).
export function escalationReadiness(packet, cluster) {
  const reasons = [];
  let score = cluster?.matchedBugKey
    ? Math.round((cluster.confidence || 0) * 100)
    : 20;
  if (!cluster?.matchedBugKey) reasons.push('no existing bug matched (new escalation)');

  if (cluster?.matchQuality === 'weak') {
    score -= 15;
    reasons.push('weak match −15');
  }

  const signals = cluster?.signals || [];
  const stale = signals.find((s) => s.type === 'stale-cluster');
  if (stale) {
    const penalty = stale.detail.startsWith('Critical') ? 20 : stale.detail.startsWith('Very stale') ? 10 : 5;
    score -= penalty;
    reasons.push(`stale −${penalty}`);
  }
  if (signals.some((s) => s.type === 'promise-missed')) {
    score -= 25;
    reasons.push('promise missed −25');
  }
  if (signals.some((s) => s.type === 'promise-at-risk')) {
    score -= 15;
    reasons.push('promise at risk −15');
  }
  if (signals.some((s) => s.type === 'due-soon')) {
    score -= 5;
    reasons.push('due soon −5');
  }

  const drift = packet?.driftSignals?.length || 0;
  if (drift) {
    const penalty = Math.min(20, drift * 10);
    score -= penalty;
    reasons.push(`decision drift (${drift}) −${penalty}`);
  }

  score = Math.max(0, Math.min(100, score));
  const band = score >= 70 ? 'Ready' : score >= 40 ? 'Caution' : 'Needs attention';
  return { score, band, reasons };
}
