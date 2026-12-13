export default function EvidenceReceipt({ label, evidence }) {
  return (
    <details style={{ margin: '4px 0 4px 16px' }}>
      <summary style={{ cursor: 'pointer', color: '#626f86' }}>Evidence — {label}</summary>
      <p style={{ margin: '4px 0', padding: '6px 8px', background: 'var(--ds-surface-sunken, #f4f5f7)', borderRadius: 4 }}>
        {evidence}
      </p>
    </details>
  );
}
