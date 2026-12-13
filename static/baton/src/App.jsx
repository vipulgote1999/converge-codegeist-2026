import { useEffect, useState } from 'react';

// Local-dev stand-in: outside Jira the Forge bridge rejects, so we fall back
// to sample mode. On a real site getContext() tells us panel vs global page.
async function detectMode() {
  try {
    const { getContext } = await import('@forge/bridge');
    const ctx = await getContext();
    return ctx?.extension?.type || 'unknown';
  } catch {
    return 'local-dev';
  }
}

export default function App() {
  const [mode, setMode] = useState('loading');
  const [ping, setPing] = useState(null);

  useEffect(() => {
    (async () => {
      setMode(await detectMode());
      try {
        const { invoke } = await import('@forge/bridge');
        setPing(await invoke('ping'));
      } catch {
        setPing({ ok: true, local: true });
      }
    })();
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui', padding: 16 }}>
      <h2>Baton</h2>
      <p>Mode: {mode}</p>
      <p>Resolver: {ping ? JSON.stringify(ping) : '…'}</p>
      <p>Support escalations that arrive engineering-ready.</p>
    </main>
  );
}
