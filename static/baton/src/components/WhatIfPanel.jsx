import { useMemo, useState } from 'react';
import { simulateAbsence, collectPeopleWithLoad } from '../../../../src/engine/whatif.js';
import { simulateAbsenceRisk } from '../../../../src/engine/montecarlo.js';

export default function WhatIfPanel({ clusters, packets, initialAway = [] }) {
  const [selected, setSelected] = useState(() => [...initialAway]);
  const people = useMemo(() => collectPeopleWithLoad(packets || {}), [packets]);
  const result = useMemo(
    () => simulateAbsence(clusters || [], packets || {}, selected),
    [clusters, packets, selected],
  );
  const mc = useMemo(() => simulateAbsenceRisk(clusters || [], packets || {}), [clusters, packets]);

  if (!people.length) return null;

  const toggle = (person) =>
    setSelected((prev) => (prev.includes(person) ? prev.filter((p) => p !== person) : [...prev, person]));

  return (
    <section style={{ margin: '16px 0' }}>
      <h3 style={{ marginBottom: 4 }}>What-if: simulate absences</h3>
      <p style={{ color: '#626f86', fontSize: 13, marginTop: 0 }}>
        Toggle people as unavailable to see which clusters lose their knowledge holders.
      </p>
      <div>
        {people.map(({ person, clusterCount }) => {
          const active = selected.includes(person);
          return (
            <button
              key={person}
              id={`whatif-person-${person}`}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(person)}
              style={{
                padding: '4px 10px', margin: '0 6px 6px 0', borderRadius: 999, cursor: 'pointer',
                border: active ? '2px solid #ae2e24' : '1px solid #dfe1e6',
                background: active ? '#ffedeb' : 'var(--ds-surface-raised, #fff)',
                fontWeight: active ? 700 : 400,
              }}
            >
              {person} ({clusterCount} cluster{clusterCount === 1 ? '' : 's'})
              {clusterCount >= 2 ? ' · overloaded' : ''}
            </button>
          );
        })}
      </div>
      {selected.length === 0 && <p style={{ color: '#626f86', fontSize: 13 }}>No absences simulated.</p>}
      {selected.length > 0 && result.affected.length === 0 && (
        <p style={{ fontSize: 14 }}>
          No cluster loses its holders with {selected.join(', ')} unavailable.
        </p>
      )}
      {result.affected.map((a) => (
        <p key={a.clusterId} style={{ fontSize: 14, color: a.severity === 'full' ? '#ae2e24' : '#974f00' }}>
          ⚠ <strong>{a.matchedBugKey}</strong> ({a.severity}) — {a.reason} · requests {a.requestKeys.join(', ')}
        </p>
      ))}
      {mc.some((r) => r.fullRisk > 0) && (
        <div style={{ marginTop: 12 }}>
          <h4 style={{ marginBottom: 2 }}>Monte Carlo rehearsal</h4>
          <p style={{ color: '#626f86', fontSize: 13, marginTop: 0 }}>
            Seeded simulation (seed 42, 1000 runs): each holder independently unavailable with p=0.20.
          </p>
          <ul style={{ fontSize: 14, marginTop: 0 }}>
            {mc
              .filter((r) => r.fullRisk > 0)
              .slice(0, 5)
              .map((r) => (
                <li key={r.clusterId}>
                  <strong>{r.matchedBugKey || r.clusterId}</strong>: {Math.round(r.fullRisk * 100)}% full-loss risk (
                  {Math.round(r.anyRisk * 100)}% any impact)
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}
