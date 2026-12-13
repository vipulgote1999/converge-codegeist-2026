import { useCallback, useEffect, useState } from 'react';
import ClusterInbox from './components/ClusterInbox.jsx';
import WhatIfPanel from './components/WhatIfPanel.jsx';
import evalBaseline from '../../../eval/baseline.json';
import { buildDigestText, buildReleaseNotesText, verifyReceipt, buildFaqText } from '../../../src/engine/receipt.js';
import { releaseGate } from '../../../src/engine/outcome.js';
import { decisionImpact } from '../../../src/engine/drift.js';
import { buildLedger } from '../../../src/engine/ledger.js';
import { blastRadius } from '../../../src/engine/blast.js';
import PacketView from './components/PacketView.jsx';
import SampleBanner from './components/SampleBanner.jsx';

// Local-dev path: run the REAL engine in-browser against the sample workspace
// (same pattern Keystone proved). Imports reach the repo engine via fs.allow.
let localEngine = null;
async function loadLocalEngine() {
  if (!localEngine) {
    const [sample, cluster, rank, packet, outcome] = await Promise.all([
      import('../../../src/engine/sample.js'),
      import('../../../src/engine/cluster.js'),
      import('../../../src/engine/rank.js'),
      import('../../../src/engine/packet.js'),
      import('../../../src/engine/outcome.js'),
    ]);
    localEngine = { sample, cluster, rank, packet, outcome };
  }
  return localEngine;
}

function computeLocal(staleDays = 14) {
  return loadLocalEngine().then(({ sample, cluster, rank, packet, outcome }) => {
    const ws = sample.getSampleWorkspace();
    const items = ws.requests.concat(ws.bugs);
    const products = {};
    const clusters = cluster.clusterRequests(ws.requests, ws.bugs, new Date().toISOString(), staleDays);
    const changes = ws.changes;
    for (const c of clusters) {
      const bug = ws.bugs.find((b) => b.key === c.matchedBugKey) || null;
      products[c.id] = packet.buildPacket({
        cluster: c,
        bug,
        suspects: rank.rankSuspects(c, changes),
        links: ws.links,
        requests: ws.requests,
      });
    }
    const itemsByKey = Object.fromEntries(items.map((i) => [i.key, i]));
    return {
      clusters,
      packets: products,
      outcomes: outcome.verifyOutcomes(clusters, ws.bugs, itemsByKey),
      source: 'sample',
      coverage: { requests: ws.requests.length, bugs: ws.bugs.length, capped: false },
      generatedAt: new Date().toISOString(),
      staleDays,
    };
  });
}

export default function App() {
  const [mode, setMode] = useState('loading');
  const [data, setData] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [panelCluster, setPanelCluster] = useState(null);
  const [panelPacket, setPanelPacket] = useState(null);
  const [currentProjectKey, setCurrentProjectKey] = useState('sample');
  const [localStaleDays, setLocalStaleDays] = useState(14);
  const [awayDate, setAwayDate] = useState('');
  const [verifyText, setVerifyText] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [localAgentWrites, setLocalAgentWrites] = useState(true);
  const [localExceptions, setLocalExceptions] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [escalateResult, setEscalateResult] = useState(null);
  const [error, setError] = useState(null);

  const applyData = useCallback((d) => {
    setData(d);
    setSelectedId(d.clusters?.[0]?.id || null);
    setEscalateResult(null);
    setConfirming(false);
  }, []);

  useEffect(() => {
    (async () => {
      // Local panel simulation: ?panel=<ISSUEKEY> renders the issue-panel
      // branch against the local engine (e2e + screenshots, cycle 18).
      const panelKey = new URLSearchParams(window.location.search).get('panel');
      if (panelKey) {
        try {
          const d = await computeLocal();
          const cluster =
            d.clusters.find((c) => c.requestKeys.includes(panelKey)) ||
            d.clusters.find((c) => c.matchedBugKey === panelKey) ||
            null;
          setMode('panel');
          setPanelCluster(cluster);
          setPanelPacket(cluster ? d.packets[cluster.id] : null);
          setData({
            ...d,
            clusters: cluster ? [cluster] : [],
            packets: cluster ? { [cluster.id]: d.packets[cluster.id] } : {},
          });
          setSelectedId(cluster?.id || null);
        } catch (e) {
          setError(String(e?.message || e));
        }
        return;
      }
      try {
        const bridge = await import('@forge/bridge');
        const ctx = await bridge.getContext();
        const extType = ctx?.extension?.type || '';
        if (extType.includes('issuePanel')) {
          const issueKey =
            ctx.extension.issue?.key || ctx.extension.issueKey || ctx.context?.issueKey;
          const panel = await bridge.invoke('getIssuePanel', { issueKey });
          setMode('panel');
          setPanelCluster(panel.cluster);
          setPanelPacket(panel.packet);
          setData({ source: panel.source, clusters: panel.cluster ? [panel.cluster] : [], packets: panel.cluster ? { [panel.cluster.id]: panel.packet } : {} });
          setSelectedId(panel.cluster?.id || null);
          return;
        }
        setMode('site');
        applyData(await bridge.invoke('getDashboard', { projectKey: 'sample' }));
      } catch {
        setMode('local-dev');
        try {
          applyData(await computeLocal());
        } catch (e) {
          setError(String(e?.message || e));
        }
      }
    })();
  }, [applyData]);

  const handleStaleChange = useCallback(
    async (days) => {
      if (mode === 'local-dev') {
        setLocalStaleDays(days);
        applyData(await computeLocal(days));
        return;
      }
      try {
        const bridge = await import('@forge/bridge');
        await bridge.invoke('setStaleThreshold', { projectKey: currentProjectKey, staleDays: days });
        applyData(await bridge.invoke('getDashboard', { projectKey: currentProjectKey }));
      } catch (e) {
        setError(`Could not save stale threshold: ${e?.message || e}`);
      }
    },
    [applyData, currentProjectKey, mode],
  );

  const handleException = useCallback(
    async (bugKey, until) => {
      if (mode === 'local-dev') {
        setLocalExceptions((prev) => {
          const next = { ...prev };
          if (until) next[bugKey] = { until };
          else delete next[bugKey];
          return next;
        });
        return;
      }
      try {
        const bridge = await import('@forge/bridge');
        await bridge.invoke('setOutcomeException', { projectKey: currentProjectKey, bugKey, until });
        applyData(await bridge.invoke('getDashboard', { projectKey: currentProjectKey }));
      } catch (e) {
        setError(`Could not save exception: ${e?.message || e}`);
      }
    },
    [applyData, currentProjectKey, mode],
  );

  const switchProject = useCallback(
    async (projectKey) => {
      try {
        const bridge = await import('@forge/bridge');
        applyData(await bridge.invoke('getDashboard', { projectKey }));
        setCurrentProjectKey(projectKey);
      } catch (e) {
        setError(`Live analysis unavailable: ${e?.message || e}`);
      }
    },
    [applyData],
  );

  const doEscalate = useCallback(async () => {
    const cluster = data?.clusters?.find((c) => c.id === selectedId);
    if (!cluster) return;
    if (mode === 'local-dev') {
      if (!localAgentWrites) {
        setEscalateResult({ blocked: true, reason: 'agent-writes-disabled', sample: true });
        return;
      }
      setEscalateResult({
        sample: true,
        bugKey: cluster.matchedBugKey || 'ENG-214',
        linkedRequests: cluster.requestKeys,
      });
      return;
    }
    try {
      const bridge = await import('@forge/bridge');
      // Pass the actual analysed project key. Omitting it made the backend
      // default to sample mode, so live escalations wrote nothing
      // (found in site rehearsal screenshot, 2026-12-13).
      const projectKey =
        data.source === 'sample'
          ? 'sample'
          : currentProjectKey !== 'sample'
            ? currentProjectKey
            : cluster.requestKeys[0].split('-')[0];
      const res = await bridge.invoke('escalate', {
        requestKey: cluster.requestKeys[0],
        bugKey: cluster.matchedBugKey || undefined,
        projectKey,
      });
      setEscalateResult(res);
    } catch (e) {
      setError(`Escalation failed: ${e?.message || e}`);
    }
  }, [data, mode, selectedId, currentProjectKey, localAgentWrites]);

  const doNudge = useCallback(
    async (issueKey) => {
      if (mode === 'local-dev') {
        if (!localAgentWrites) {
          return { blocked: true, reason: 'agent-writes-disabled', nudged: false, sample: true, issueKey };
        }
        return { sample: true, nudged: true, issueKey };
      }
      const projectKey =
        data?.source === 'sample'
          ? 'sample'
          : currentProjectKey !== 'sample'
            ? currentProjectKey
            : String(issueKey).split('-')[0];
      try {
        const bridge = await import('@forge/bridge');
        return await bridge.invoke('nudge', { issueKey, projectKey });
      } catch (e) {
        return { nudged: false, reason: 'error', issueKey, nextAllowedAt: String(e?.message || e) };
      }
    },
    [data, mode, currentProjectKey, localAgentWrites],
  );

  if (mode === 'loading') return <main style={{ padding: 16 }}>Loading Converge…</main>;
  if (error && !data) return <main style={{ padding: 16 }}><p>{error}</p></main>;

  const effectiveExceptions = mode === 'local-dev' ? localExceptions : data?.exceptions || {};
  const blast = blastRadius(data?.clusters || [], data?.packets || {});
  const driftIndex = decisionImpact(data?.clusters || [], data?.packets || {});
  const ledger = buildLedger({
    actions: data?.recentActions || [],
    events: data?.outcomeEvents || [],
    sweep: data?.sweep || null,
  });

  const selected =
    data?.clusters?.find((c) => c.id === selectedId) ||
    panelCluster ||
    data?.clusters?.[0];
  const packet = selected ? data?.packets?.[selected.id] || panelPacket : null;

  return (
    <main
      style={{
        fontFamily: 'system-ui, sans-serif', padding: 16,
        color: 'var(--ds-text, #172b4d)',
        background: 'var(--ds-background-neutral, #fff)',
      }}
    >
      <style>{`
        :focus-visible { outline: 2px solid #0052cc; outline-offset: 2px; }
        button { min-height: 24px; }
        @media (prefers-reduced-motion: reduce) {
          * { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
        }
        .cv-muted { color: var(--ds-text-subtlest, #626f86); }
        .cv-stat-strip { display: flex; gap: 8px; flex-wrap: wrap; margin: 10px 0 16px; }
        .cv-stat {
          border: 1px solid var(--ds-border, #dfe1e6); border-radius: 999px;
          padding: 4px 12px; font-size: 12px; font-weight: 600;
          background: var(--ds-surface-raised, #fff); color: var(--ds-text, #172b4d);
        }
        .cv-stat[data-kind="warn"] { border-color: #b25f00; color: #974f00; }
        .cv-stat[data-kind="bad"] { border-color: #ae2e24; color: #ae2e24; }
        .cv-stat[data-kind="good"] { border-color: #216e4e; color: #216e4e; }
        .cv-cluster-card { transition: border-color 120ms ease; }
        .cv-cluster-card[data-severity="critical"] { border-left: 4px solid #ae2e24 !important; }
        .cv-cluster-card[data-severity="warn"] { border-left: 4px solid #b25f00 !important; }
        .cv-cluster-card[data-severity="ok"] { border-left: 4px solid var(--ds-border, #dfe1e6) !important; }
        .cv-primary { background: #0052cc !important; color: #fff !important; border-color: #0052cc !important; font-weight: 600; }
        .cv-evidence-chain { border-left: 2px dashed var(--ds-border, #dfe1e6); margin-left: 6px; padding-left: 18px; }
        input[type="text"], input[type="date"], select, textarea {
          border: 1px solid var(--ds-border, #b3bac5); border-radius: 3px;
          background: var(--ds-surface-raised, #fff); color: inherit;
        }
        input[type="text"], input[type="date"], select { padding: 5px 8px; }
        @media (max-width: 520px) { main { padding: 10px !important; } }
      `}</style>
      <h2 style={{ marginTop: 0, marginBottom: 2 }}>Converge — escalation bridge</h2>
      <p className="cv-muted" style={{ marginTop: 0, fontSize: 13 }}>
        Duplicate customer reports → one evidence-backed escalation.
      </p>
      {data?.clusters && (
        <div className="cv-stat-strip" aria-label="Summary">
          <span className="cv-stat">{data.clusters.length} clusters</span>
          <span
            className="cv-stat"
            data-kind={
              data.clusters.some((c) => c.signals?.some((s) => s.type === 'promise-missed'))
                ? 'bad'
                : data.clusters.some((c) =>
                    c.signals?.some((s) => s.type === 'stale-cluster'),
                  )
                  ? 'warn'
                  : undefined
            }
          >
            {
              data.clusters.filter((c) =>
                c.signals?.some((s) =>
                  ['stale-cluster', 'promise-missed', 'promise-at-risk'].includes(s.type),
                ),
              ).length
            }{' '}
            need attention
          </span>
          <span
            className="cv-stat"
            data-kind={
              (data.outcomes || []).some((o) => o.verdict === 'verified')
                ? 'good'
                : (data.outcomes || []).some((o) => o.verdict === 'still-open')
                  ? 'bad'
                  : undefined
            }
          >
            {(data.outcomes || []).filter((o) => o.verdict === 'verified').length} verified outcomes
          </span>
        </div>
      )}
      {mode === 'panel' && (
        <p style={{ color: '#626f86', fontSize: 13 }}>Issue panel · mode: {mode}</p>
      )}
      <SampleBanner source={data?.source} onSwitch={switchProject} />
      {mode !== 'panel' && (
        <p style={{ fontSize: 13, color: '#626f86' }}>
          <label>
            Stale after:{' '}
            <select
              aria-label="Stale threshold days"
              value={data?.staleDays ?? localStaleDays}
              onChange={(e) => handleStaleChange(Number(e.target.value))}
            >
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
            </select>
          </label>{' '}
          (clusters quiet longer than this get a stale signal + nudge)
        </p>
      )}
      {mode !== 'panel' && (
        <p style={{ fontSize: 13, color: '#626f86' }}>
          <label>
            <input
              id="converge-agent-writes"
              type="checkbox"
              checked={mode === 'local-dev' ? localAgentWrites : data?.agentWrites !== false}
              onChange={async (e) => {
                const enabled = e.target.checked;
                if (mode === 'local-dev') {
                  setLocalAgentWrites(enabled);
                  return;
                }
                try {
                  const bridge = await import('@forge/bridge');
                  await bridge.invoke('setAgentWrites', { projectKey: currentProjectKey, enabled });
                  applyData(await bridge.invoke('getDashboard', { projectKey: currentProjectKey }));
                } catch (err) {
                  setError(`Could not save write policy: ${err?.message || err}`);
                }
              }}
            />{' '}
            Allow Converge writes (escalation & nudge comments)
          </label>
        </p>
      )}
      {data?.twgStatus === 'unavailable' && (
        <p className="cv-muted" style={{ fontSize: 13 }}>
          Teamwork Graph context unavailable — your site admin may not have granted graph scopes yet.
        </p>
      )}
      {data?.twgStatus === 'inconclusive' && (
        <p className="cv-muted" style={{ fontSize: 13 }}>
          Teamwork Graph returned no teams for you — treat this context as inconclusive (graph scope unproven).
        </p>
      )}
      {data?.viewerTeams?.length > 0 && (
        <p style={{ color: '#626f86', fontSize: 13 }}>
          Your teams (Teamwork Graph): {data.viewerTeams.join(', ')}
        </p>
      )}
      {data?.sweep && (
        <p style={{ color: '#626f86', fontSize: 13 }}>
          Daily sweep: {data.sweep.staleCount} stale cluster{data.sweep.staleCount === 1 ? '' : 's'} · last run {data.sweep.at}
          {data.sweep.trend?.length > 1 && <> · trend {data.sweep.trend.join(' → ')}</>}
        </p>
      )}
      {error && (
        <p role="alert" style={{ color: '#ae2e24' }}>
          {error}
        </p>
      )}

      {mode !== 'panel' && (
        <ClusterInbox clusters={data?.clusters} selectedId={selectedId} onSelect={setSelectedId} />
      )}
      {mode === 'site' && (
        <p style={{ fontSize: 13, color: '#626f86' }}>
          <label>
            Mark yourself away until:{' '}
            <input
              type="date"
              aria-label="Away until date"
              value={awayDate}
              onChange={(e) => setAwayDate(e.target.value)}
            />
          </label>{' '}
          <button
            type="button"
            onClick={async () => {
              try {
                const bridge = await import('@forge/bridge');
                await bridge.invoke('setMyAvailability', { until: awayDate || null });
                applyData(await bridge.invoke('getDashboard', { projectKey: currentProjectKey }));
              } catch (e) {
                setError(`Could not save availability: ${e?.message || e}`);
              }
            }}
          >
            Save
          </button>{' '}
          <button
            type="button"
            onClick={async () => {
              try {
                const bridge = await import('@forge/bridge');
                await bridge.invoke('setMyAvailability', { until: null });
                setAwayDate('');
                applyData(await bridge.invoke('getDashboard', { projectKey: currentProjectKey }));
              } catch (e) {
                setError(`Could not clear availability: ${e?.message || e}`);
              }
            }}
          >
            Clear
          </button>{' '}
          (pre-selects you in what-if; flags your holder entries as away)
        </p>
      )}
      {mode !== 'panel' && (
        <WhatIfPanel
          key={`whatif-${Object.entries(data?.availability || {})
            .filter(([, d]) => d >= new Date().toISOString().slice(0, 10))
            .map(([p]) => p)
            .join('|')}`}
          clusters={data?.clusters}
          packets={data?.packets}
          initialAway={Object.entries(data?.availability || {})
            .filter(([, d]) => d >= new Date().toISOString().slice(0, 10))
            .map(([p]) => p)}
        />
      )}
      {mode !== 'panel' && (
        <details style={{ margin: '8px 0 16px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Copyable sweep digest (plain text)</summary>
          <textarea
            readOnly
            aria-label="Sweep digest plain text"
            rows={10}
            onFocus={(e) => e.target.select()}
            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, padding: 8, marginTop: 6 }}
            value={buildDigestText({
              clusters: data?.clusters || [],
              packets: data?.packets || {},
              sweep: data?.sweep || null,
              staleDays: data?.staleDays ?? 14,
              generatedAt: data?.generatedAt || null,
              outcomes: data?.outcomes || [],
              coverage: data?.coverage || {},
              exceptions: effectiveExceptions,
            })}
          />
        </details>
      )}
      {mode !== 'panel' && (
        <section style={{ margin: '16px 0' }}>
          <h3 style={{ marginBottom: 4 }}>Engine quality (offline eval)</h3>
          <p style={{ fontSize: 14, marginTop: 0 }}>
            Pairwise clustering F1 <strong>{evalBaseline.pairwise.f1}</strong> · Bug-match{' '}
            <strong>
              {evalBaseline.bugMatch.correct}/{evalBaseline.bugMatch.total}
            </strong>{' '}
            · Strong-match precision {evalBaseline.bugMatch.strongPrecision ?? 'n/a'} · Weak-match
            precision {evalBaseline.bugMatch.weakPrecision ?? 'n/a'}
          </p>
          <p style={{ color: '#626f86', fontSize: 12, marginTop: 0 }}>
            Measured by <code>npm run eval</code> on {evalBaseline.cases.length} hand-labelled
            cases incl. the sample workspace — small labelled set, see{' '}
            <code>eval/scorecard.md</code> in the repo.
          </p>
        </section>
      )}
      {mode !== 'panel' && blast.length > 0 && (
        <section style={{ margin: '16px 0' }}>
          <h3 style={{ marginBottom: 4 }}>Suspect blast radius</h3>
          <p style={{ color: '#626f86', fontSize: 13, marginTop: 0 }}>
            Exposure per top suspect change (one per cluster packet):
          </p>
          <ul style={{ fontSize: 14, marginTop: 0 }}>
            {blast.slice(0, 5).map((b) => (
              <li key={b.ref}>
                <strong>{b.ref}</strong> — {b.clusterCount} cluster{b.clusterCount === 1 ? '' : 's'},{' '}
                {b.requestCount} request{b.requestCount === 1 ? '' : 's'}
                {b.bugKeys.length ? ` · bugs ${b.bugKeys.join(', ')}` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}
      {mode !== 'panel' && data?.outcomes?.length > 0 && (
        <section style={{ margin: '16px 0' }}>
          <h3 style={{ marginBottom: 4 }}>
            Post-release outcome check ({(data.outcomes || []).filter((o) => o.verdict === 'verified').length}/
            {(data.outcomes || []).length} verified)
          </h3>
          {(() => {
            const gate = releaseGate(data.outcomes || [], data.coverage || {}, effectiveExceptions);
            return (
              <p style={{ fontSize: 14, marginTop: 0 }}>
                <strong>Release gate: {gate.status.toUpperCase()}</strong> — {gate.detail}
              </p>
            );
          })()}
          <ul style={{ fontSize: 14, marginTop: 0 }}>
            {data.outcomes.slice(0, 5).map((o) => (
              <li key={o.bugKey}>
                <strong>{o.bugKey}</strong> ({o.version || 'no version'}) —{' '}
                <span
                  style={{
                    fontWeight: 700,
                    color:
                      o.verdict === 'verified'
                        ? '#216e4e'
                        : o.verdict === 'still-open'
                          ? '#ae2e24'
                          : '#974f00',
                  }}
                >
                  {o.verdict}
                </span>
                : {o.detail}
                {o.verdict === 'still-open' &&
                  (() => {
                    const ex = effectiveExceptions[o.bugKey];
                    const active = typeof ex?.until === 'string' && ex.until >= new Date().toISOString().slice(0, 10);
                    return active ? (
                      <>
                        {' '}
                        · exception until {ex.until}{' '}
                        <button
                          id={`exception-clear-${o.bugKey}`}
                          type="button"
                          onClick={() => handleException(o.bugKey, null)}
                        >
                          Remove
                        </button>
                      </>
                    ) : (
                      <>
                        {' '}
                        <button
                          id={`exception-set-${o.bugKey}`}
                          type="button"
                          onClick={() =>
                            handleException(
                              o.bugKey,
                              new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                            )
                          }
                        >
                          Accept 30d exception
                        </button>
                      </>
                    );
                  })()}
              </li>
            ))}
          </ul>
        </section>
      )}
      {mode !== 'panel' && (
        <details style={{ margin: '8px 0 16px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Verify a receipt</summary>
          <p className="cv-muted" style={{ fontSize: 13 }}>
            Paste any Converge receipt (text, markdown, or digest) — we recompute its Receipt-ID in your browser.
          </p>
          <textarea
            aria-label="Paste receipt to verify"
            rows={8}
            value={verifyText}
            onChange={(e) => {
              setVerifyText(e.target.value);
              setVerifyResult(null);
            }}
            placeholder="Paste receipt text here…"
            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, padding: 8 }}
          />
          <p>
            <button
              id="converge-verify-receipt"
              type="button"
              onClick={() => setVerifyResult(verifyReceipt(verifyText))}
              style={{ padding: '6px 12px' }}
            >
              Verify receipt
            </button>
          </p>
          {verifyResult && (
            <p role="status" style={{ fontSize: 14 }}>
              {verifyResult.status === 'match' &&
                `✓ Receipt verified — Receipt-ID #${verifyResult.actualId} matches its content.` +
                  (verifyResult.generatedAt
                    ? ` Generated ${verifyResult.generatedAt} (${verifyResult.fresh ? 'fresh <24h' : 'stale >24h — re-generate before relying'}).`
                    : '')}
              {verifyResult.status === 'mismatch' &&
                `✗ Mismatch — content hashes to #${verifyResult.expectedId}, receipt claims #${verifyResult.actualId}.`}
              {verifyResult.status === 'no-id' &&
                'No Receipt-ID line found — paste a full Converge receipt including its final Receipt-ID line.'}
            </p>
          )}
        </details>
      )}
      {mode !== 'panel' && data?.outcomeEvents?.length > 0 && (
        <section style={{ margin: '16px 0' }}>
          <h3 style={{ marginBottom: 4 }}>Outcome regressions</h3>
          <ul style={{ fontSize: 14, marginTop: 0 }}>
            {[...data.outcomeEvents].slice(-5).reverse().map((e, i) => (
              <li key={i}>
                {String(e.at || '').slice(0, 10)} · <strong>{e.bugKey}</strong>: {e.from} →{' '}
                <span style={{ color: e.to === 'still-open' ? '#ae2e24' : '#216e4e', fontWeight: 700 }}>
                  {e.to}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {mode !== 'panel' && data?.outcomes?.length > 0 && (
        <details style={{ margin: '8px 0 16px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Release notes draft (copyable)</summary>
          <textarea
            readOnly
            aria-label="Release notes draft plain text"
            rows={10}
            onFocus={(e) => e.target.select()}
            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, padding: 8, marginTop: 6 }}
            value={buildReleaseNotesText(data.outcomes, data?.generatedAt || null)}
          />
        </details>
      )}
      {mode !== 'panel' && driftIndex.length > 0 && (
        <section style={{ margin: '16px 0' }}>
          <h3 style={{ marginBottom: 4 }}>Decisions implicated</h3>
          <ul style={{ fontSize: 14, marginTop: 0 }}>
            {driftIndex.map((d) => (
              <li key={d.ref}>
                <strong>{d.ref}</strong> — {d.clusterIds.length} cluster{d.clusterIds.length === 1 ? '' : 's'}
                {d.bugKeys.length ? ` · bugs ${d.bugKeys.join(', ')}` : ''}
                <div className="cv-muted" style={{ fontSize: 13 }}>
                  {d.details.join(' · ')}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {mode !== 'panel' && (
        <details style={{ margin: '8px 0 16px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Answer-once FAQ (copyable)</summary>
          <textarea
            readOnly
            aria-label="Answer-once FAQ plain text"
            rows={10}
            onFocus={(e) => e.target.select()}
            style={{ width: '100%', fontFamily: 'monospace', fontSize: 12, padding: 8, marginTop: 6 }}
            value={buildFaqText(data?.clusters || [], data?.packets || {}, data?.generatedAt || null)}
          />
        </details>
      )}
      <PacketView
        packet={packet}
        cluster={selected}
        onEscalate={doEscalate}
        escalateResult={escalateResult}
        confirming={confirming}
        setConfirming={setConfirming}
        onNudge={doNudge}
        generatedAt={data?.generatedAt || null}
      />
      {mode !== 'panel' && data?.recentActions?.length > 0 && (
        <section style={{ margin: '16px 0' }}>
          <h3 style={{ marginBottom: 4 }}>Recent Converge actions</h3>
          <ul style={{ fontSize: 13, color: '#626f86', marginTop: 0 }}>
            {data.recentActions.slice(0, 5).map((a, i) => (
              <li key={i}>
                {String(a.at).slice(0, 19).replace('T', ' ')} · {a.action}{' '}
                {(a.issueKeys || []).join(', ')}
                {a.bugKey ? ` → ${a.bugKey}` : ''} · by {a.actor || 'unknown'}
                {a.sample ? ' (sample)' : ''}
              </li>
            ))}
          </ul>
        </section>
      )}
      {mode !== 'panel' && ledger.length > 0 && (
        <section style={{ margin: '16px 0' }}>
          <h3 style={{ marginBottom: 4 }}>Activity ledger</h3>
          <ul style={{ fontSize: 13, color: '#626f86', marginTop: 0 }}>
            {ledger.slice(0, 8).map((e, i) => (
              <li key={i}>
                {String(e.at).slice(0, 19).replace('T', ' ')} · {e.label}
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* Debug footer: proves which exact bundle/mode this browser runs.
          If escalate says "sample mode" in live use, screenshot THIS line. */}
      <footer
        style={{
          marginTop: 20, paddingTop: 8, borderTop: '1px solid #dfe1e6',
          fontSize: 11, color: '#626f86',
        }}
      >
        Converge {typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'}
        {' · built '}{typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : 'dev'}
        {' · mode='}{mode}
        {' · source='}{data?.source || 'n/a'}
        {' · project='}{currentProjectKey}
        {' · twg='}{data?.twgStatus ?? 'n/a'}
        {' · generated='}{data?.generatedAt || 'n/a'}
        {' · analysed='}
        {data?.coverage
          ? `${data.coverage.requests} requests / ${data.coverage.bugs} bugs${data.coverage.capped ? ' (fetch capped at 300 — partial coverage)' : ''}`
          : 'n/a'}
        {' · sweep='}
        {data?.sweep ? `${data.sweep.staleCount} stale @ ${String(data.sweep.at).slice(0, 10)}` : 'none'}
      </footer>
    </main>
  );
}
