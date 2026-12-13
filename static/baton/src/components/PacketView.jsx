import { useRef, useState } from 'react';
import EvidenceReceipt from './EvidenceReceipt.jsx';
import { buildReceiptText, buildMarkdownReceipt } from '../../../../src/engine/receipt.js';
import { escalationReadiness } from '../../../../src/engine/readiness.js';
import { buildHandoverChecklist } from '../../../../src/engine/handover.js';

export default function PacketView({ packet, cluster, onEscalate, escalateResult, confirming, setConfirming, onNudge, generatedAt }) {
  const [nudgeStage, setNudgeStage] = useState('idle');
  const [nudgeResult, setNudgeResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const receiptRef = useRef(null);
  const stale = cluster?.signals?.some(
    (s) => s.type === 'stale-cluster' || s.type === 'promise-missed',
  );
  const [receiptFormat, setReceiptFormat] = useState('text');
  const receiptText =
    receiptFormat === 'markdown'
      ? buildMarkdownReceipt({ packet, cluster, generatedAt })
      : buildReceiptText({ packet, cluster, generatedAt });
  if (!packet || !cluster) return <p>Select a cluster to see its evidence packet.</p>;
  return (
    <div>
      <h3 style={{ marginTop: 0 }}>Evidence packet</h3>
      {packet.symptom && <p><strong>Symptom:</strong> {packet.symptom}</p>}
      {(() => {
        const r = escalationReadiness(packet, cluster);
        return (
          <p style={{ fontSize: 14 }}>
            Escalation readiness:{' '}
            <strong
              style={{
                color: r.band === 'Ready' ? '#216e4e' : r.band === 'Caution' ? '#974f00' : '#ae2e24',
              }}
            >
              {r.score}/100 ({r.band})
            </strong>
            {r.reasons.length ? ` — ${r.reasons.join(' · ')}` : ''}
            <span className="cv-muted"> (advisory — escalate still posts after confirm)</span>
          </p>
        );
      })()}

      {(() => {
        const cl = buildHandoverChecklist(packet, cluster);
        if (!cl.items.length) return null;
        return (
          <div>
            <h4>Handover checklist</h4>
            <ul style={{ fontSize: 14, marginTop: 0 }}>
              {cl.items.map((it, i) => (
                <li key={i}>
                  {it.status === 'ok' ? '✓' : it.status === 'watch' ? '⚠' : '✗'}{' '}
                  <strong>{it.label}</strong> — {it.detail}
                </li>
              ))}
            </ul>
          </div>
        );
      })()}
      <h4>How Converge connected this (evidence chain)</h4>
      <ol className="cv-evidence-chain">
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
              <strong>{h.person}</strong> ({h.role})
              {h.awayUntil && (
                <span style={{ color: '#974f00', fontWeight: 600 }}> · away until {h.awayUntil}</span>
              )}
              : “{h.question}”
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
        <button id="converge-escalate" className="cv-primary" type="button" onClick={() => setConfirming(true)} style={{ padding: '6px 12px' }}>
          Escalate — link {cluster.requestKeys.join(', ')}
          {cluster.matchedBugKey ? ` to ${cluster.matchedBugKey}` : ''}
        </button>
      )}
      {confirming && !escalateResult && (
        <span>
          <p style={{ fontSize: 13 }}>
            Preview: link {cluster.requestKeys.join(', ')} to{' '}
            {cluster.matchedBugKey || 'a new bug'} and post on each:
            “Linked to {cluster.matchedBugKey || 'the new bug'} as the same underlying issue (
            {cluster.requestKeys.length} reports, orgs: {cluster.orgs?.join(', ') || 'n/a'}).”
          </p>
          <button id="converge-confirm-escalate" type="button" onClick={onEscalate} style={{ padding: '6px 12px' }}>
            Confirm escalation
          </button>{' '}
          <button type="button" onClick={() => setConfirming(false)} style={{ padding: '6px 12px' }}>
            Cancel
          </button>
        </span>
      )}
      {escalateResult?.blocked && (
        <p role="status">
          ⛔ Converge writes are disabled for this project (policy) — escalation not posted.
        </p>
      )}
      {escalateResult?.alreadyApplied && (
        <p role="status">
          ✓ Already escalated — bug <strong>{escalateResult.bugKey}</strong> already linked to{' '}
          {escalateResult.linkedRequests.join(', ')} (no duplicates posted).
        </p>
      )}
      {escalateResult && !escalateResult.blocked && !escalateResult.alreadyApplied && (
        <p role="status">
          ✓ Escalated: bug <strong>{escalateResult.bugKey}</strong> linked to{' '}
          {escalateResult.linkedRequests.join(', ')}
          {escalateResult.sample ? ' (sample mode — nothing was written)' : ''}.
        </p>
      )}

      {stale && nudgeStage === 'idle' && (
        <p>
          <button
            id="converge-nudge"
            type="button"
            onClick={() => setNudgeStage('confirming')}
            style={{ padding: '6px 12px' }}
          >
            Nudge assignee — needs attention (stale or overdue)
          </button>
        </p>
      )}
      {stale && nudgeStage === 'confirming' && (
        <p>
          <button
            id="converge-confirm-nudge"
            type="button"
            onClick={async () => {
              const result = await onNudge(cluster.requestKeys[0]);
              setNudgeResult(result);
              setNudgeStage('done');
            }}
            style={{ padding: '6px 12px' }}
          >
            Confirm nudge on {cluster.requestKeys[0]}
          </button>{' '}
          <button type="button" onClick={() => setNudgeStage('idle')} style={{ padding: '6px 12px' }}>
            Cancel
          </button>
        </p>
      )}
      {stale && nudgeStage === 'done' && nudgeResult && (
        <p role="status">
          {nudgeResult.blocked
            ? '⛔ Converge writes are disabled for this project (policy) — nudge not posted.'
            : nudgeResult.nudged
              ? `✓ Nudged ${nudgeResult.issueKey}${nudgeResult.sample ? ' (sample mode — nothing was written)' : ''}.`
              : `Nudge already sent recently — next allowed ${nudgeResult.nextAllowedAt || 'soon'}.`}
        </p>
      )}

      <details style={{ marginTop: 16 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Copyable receipt (plain text)</summary>
        <p style={{ color: '#626f86', fontSize: 13 }}>
          The full packet as text — paste it into a ticket comment, chat, or handover note.
        </p>
        <p style={{ fontSize: 13 }}>
          Format:{' '}
          <button
            id="receipt-format-text"
            type="button"
            aria-pressed={receiptFormat === 'text'}
            onClick={() => setReceiptFormat('text')}
            style={{ fontWeight: receiptFormat === 'text' ? 700 : 400 }}
          >
            Plain text
          </button>{' '}
          <button
            id="receipt-format-markdown"
            type="button"
            aria-pressed={receiptFormat === 'markdown'}
            onClick={() => setReceiptFormat('markdown')}
            style={{ fontWeight: receiptFormat === 'markdown' ? 700 : 400 }}
          >
            Markdown (for coding agents)
          </button>
        </p>
        <textarea
          ref={receiptRef}
          readOnly
          aria-label="Evidence receipt plain text"
          value={receiptText}
          rows={12}
          onFocus={(e) => e.target.select()}
          style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, padding: 8 }}
        />
        <button
          type="button"
          style={{ padding: '6px 12px', marginTop: 6 }}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(receiptText);
              setCopied(true);
            } catch {
              receiptRef.current?.focus();
              receiptRef.current?.select();
            }
          }}
        >
          {copied ? 'Copied ✓' : 'Copy receipt'}
        </button>
      </details>
    </div>
  );
}
