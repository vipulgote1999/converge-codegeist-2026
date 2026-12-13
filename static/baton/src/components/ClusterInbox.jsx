export default function ClusterInbox({ clusters, selectedId, onSelect }) {
  if (!clusters?.length) {
    return <p>No escalation clusters found. Duplicate reports will appear here as they arrive.</p>;
  }
  return (
    <div>
      {clusters.map((c) => (
        <button
          type="button"
          key={c.id}
          onClick={() => onSelect(c.id)}
          style={{
            display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer',
            padding: '10px 12px', marginBottom: 8, borderRadius: 6,
            border: selectedId === c.id ? '2px solid #0052cc' : '1px solid #dfe1e6',
            background: 'var(--ds-surface-raised, #fff)',
          }}
        >
          <strong>{c.requestKeys.join(', ')}</strong>
          {' · '}
          {c.orgs.length} org{c.orgs.length === 1 ? '' : 's'}
          {c.matchedBugKey
            ? ` · likely ${c.matchedBugKey} (${Math.round(c.confidence * 100)}%)`
            : ' · no bug matched yet'}
          {c.matchQuality === 'weak' && (
            <span style={{ color: '#974f00', fontWeight: 600 }}> · weak match — verify</span>
          )}
          <div style={{ color: '#626f86', fontSize: 13, marginTop: 4 }}>
            {c.signals.map((s) => s.detail).join(' · ')}
          </div>
        </button>
      ))}
    </div>
  );
}
