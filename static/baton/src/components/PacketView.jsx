import EvidenceReceipt from './EvidenceReceipt.jsx';

export default function PacketView({ packet, cluster, onEscalate, escalateResult, confirming, setConfirming }) {
  if (!packet || !cluster) return <p>Select a cluster to see its evidence packet.</p>;
  return (
    <div>
      <h3 style={{ marginTop: 0 }}>Evidence packet</h3>
      {packet.symptom && <p><strong>Symptom:</strong> {packet.symptom}</p>}

      <h4>How Converge connected this (evidence chain)</h4>
      <ol>
        {packet.chain.map((hop, i) => (
          <li key={i}>
            {hop.from} → <strong>{hop.to}</strong>
            <EvidenceReceipt label={hop.to} evidence={hop.evidence} />
          </li>
        ))}
      </ol>

      {packet.driftSignals?.length > 0 && (
        <>
          <h4>Decision drift</h4>
          {packet.driftSignals.map((d) => (
            <p key={d.ref} style={{ color: '#974f00' }}>
              ⚠ {d.ref}: {d.detail}
            </p>
          ))}
        </>
      )}

      {packet.contextHolders?.length > 0 && (
        <>
          <h4>Who knows this — ask them</h4>
          {packet.contextHolders.map((h) => (
            <p key={h.person} style={{ margin: '2px 0' }}>
              <strong>{h.person}</strong> ({h.role}): “{h.question}”
            </p>
          ))}
        </>
      )}

      {packet.verifiedStamp?.against && (
        <p style={{ color: '#626f86', fontSize: 13 }}>
          Verified against change {packet.verifiedStamp.against} · first reported {packet.verifiedStamp.asOf}
        </p>
      )}

      {!escalateResult && !confirming && (
        <button id="converge-escalate" type="button" onClick={() => setConfirming(true)} style={{ padding: '6px 12px' }}>
          Escalate — link {cluster.requestKeys.join(', ')}
          {cluster.matchedBugKey ? ` to ${cluster.matchedBugKey}` : ''}
        </button>
      )}
      {confirming && !escalateResult && (
        <span>
          <button id="converge-confirm-escalate" type="button" onClick={onEscalate} style={{ padding: '6px 12px' }}>
            Confirm escalation
          </button>{' '}
          <button type="button" onClick={() => setConfirming(false)} style={{ padding: '6px 12px' }}>
            Cancel
          </button>
        </span>
      )}
      {escalateResult && (
        <p>
          ✓ Escalated: bug <strong>{escalateResult.bugKey}</strong> linked to{' '}
          {escalateResult.linkedRequests.join(', ')}
          {escalateResult.sample ? ' (sample mode — nothing was written)' : ''}.
        </p>
      )}
    </div>
  );
}
