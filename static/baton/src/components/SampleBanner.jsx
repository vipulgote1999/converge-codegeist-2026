import { useState } from 'react';

export default function SampleBanner({ source, onSwitch }) {
  const [projectKey, setProjectKey] = useState('');
  if (source !== 'sample') return null;
  return (
    <div
      style={{
        padding: '8px 12px', marginBottom: 12, borderRadius: 4,
        background: 'var(--ds-background-warning, #fff7d6)',
        color: 'var(--ds-text, #172b4d)', fontSize: 14,
      }}
    >
      <strong>Sample data</strong> — Northwind Pay (fictional). Everything below works live;
      switch to a real Jira project to analyse your own requests:
      <span style={{ marginLeft: 8 }}>
        <input
          value={projectKey}
          onChange={(e) => setProjectKey(e.target.value.toUpperCase())}
          placeholder="PROJECTKEY"
          style={{ width: 130, padding: '2px 6px' }}
          aria-label="Jira project key"
        />{' '}
        <button type="button" onClick={() => projectKey && onSwitch(projectKey)}>
          Analyse live project
        </button>
      </span>
    </div>
  );
}
