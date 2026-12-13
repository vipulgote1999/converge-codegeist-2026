import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractSignature, termSimilarity } from '../src/engine/signature.js';
import { clusterRequests } from '../src/engine/cluster.js';
import { rankSuspects } from '../src/engine/rank.js';
import { buildPacket } from '../src/engine/packet.js';
import { simulateAbsence, collectPeople, collectPeopleWithLoad } from '../src/engine/whatif.js';
import { blastRadius } from '../src/engine/blast.js';
import { escalationReadiness } from '../src/engine/readiness.js';
import { simulateAbsenceRisk } from '../src/engine/montecarlo.js';
import { decisionImpact } from '../src/engine/drift.js';
import { buildHandoverChecklist } from '../src/engine/handover.js';
import { buildLedger } from '../src/engine/ledger.js';
import { verifyOutcomes, releaseGate } from '../src/engine/outcome.js';

const requests = [
  {
    key: 'SUP-1',
    summary: 'Checkout payment fails with timeout at payment step',
    description: 'Customers cannot complete checkout, payment timeout',
    org: 'Acme',
    area: 'checkout',
    createdAt: '2026-12-10T09:00:00Z',
  },
  {
    key: 'SUP-2',
    summary: 'Checkout payment timeout during checkout for customers',
    description: 'payment step times out, checkout broken',
    org: 'Globex',
    area: 'checkout',
    createdAt: '2026-12-10T11:00:00Z',
  },
  {
    key: 'SUP-3',
    summary: 'Password reset email never arrives',
    description: 'reset mail missing for account recovery',
    org: 'Acme',
    area: 'identity',
    createdAt: '2026-12-10T12:00:00Z',
  },
];

const bugs = [
  {
    key: 'ENG-9',
    summary: 'Payment checkout timeout after gateway change',
    description: 'checkout payment gateway timeout regression',
    area: 'checkout',
    assignee: 'maya',
    commenters: ['omar'],
    createdAt: '2026-12-11T08:00:00Z',
  },
];

const changes = [
  { ref: 'PR-812', kind: 'linkedPR', at: '2026-12-10T07:30:00Z', paths: ['checkout/', 'payments/'], summary: 'gateway retry checkout' },
  { ref: 'v2.13', kind: 'fixVersion', at: '2026-12-01T07:30:00Z', paths: ['docs/'], summary: 'docs release' },
];

test('signature: extracts content terms, drops stopwords', () => {
  const sig = extractSignature('The checkout payment timeout for users');
  assert.ok(sig.terms.includes('checkout'));
  assert.ok(sig.terms.includes('payment'));
  assert.ok(!sig.terms.includes('the'));
  assert.ok(!sig.terms.includes('for'));
});

test('termSimilarity: identical > disjoint', () => {
  assert.equal(termSimilarity(['a-b', 'c'], ['a-b', 'c']), 1);
  assert.equal(termSimilarity(['checkout'], ['identity']), 0);
});

test('cluster: duplicate checkout requests from 2 orgs merge and match bug', () => {
  const clusters = clusterRequests(requests, bugs);
  const checkout = clusters.find((c) => c.requestKeys.includes('SUP-1'));
  assert.ok(checkout, 'checkout cluster exists');
  assert.ok(checkout.requestKeys.includes('SUP-2'));
  assert.equal(checkout.orgs.length, 2);
  assert.equal(checkout.matchedBugKey, 'ENG-9');
  assert.ok(checkout.confidence >= 0.25);
  assert.ok(checkout.signals.some((s) => s.type === 'cross-org'));
});

test('cluster: matchQuality labels strong vs weak vs none', () => {
  const clusters = clusterRequests(requests, bugs);
  const checkout = clusters.find((c) => c.requestKeys.includes('SUP-1'));
  assert.equal(checkout.matchQuality, checkout.confidence >= 0.5 ? 'strong' : 'weak');
  const identity = clusters.find((c) => c.requestKeys.includes('SUP-3'));
  assert.equal(identity.matchQuality, 'none');
});

test('cluster: stale signal fires only with injected now', () => {
  const staleReqs = requests.map((r) => ({ ...r, updatedAt: '2026-11-01T09:00:00Z' }));
  const withNow = clusterRequests(staleReqs, bugs, '2026-12-13T09:00:00Z');
  const c = withNow.find((x) => x.requestKeys.includes('SUP-1'));
  assert.ok(c.signals.some((s) => s.type === 'stale-cluster' && /42d|41d/.test(s.detail)), JSON.stringify(c.signals));
  const withoutNow = clusterRequests(staleReqs, bugs);
  const c2 = withoutNow.find((x) => x.requestKeys.includes('SUP-1'));
  assert.ok(!c2.signals.some((s) => s.type === 'stale-cluster'));
});

test('cluster: unrelated request stays separate, no false bug match', () => {
  const clusters = clusterRequests(requests, bugs);
  const identity = clusters.find((c) => c.requestKeys.includes('SUP-3'));
  assert.ok(identity);
  assert.deepEqual(identity.requestKeys, ['SUP-3']);
  assert.equal(identity.matchedBugKey, null);
});

test('rank: recent checkout change outranks old docs change', () => {
  const clusters = clusterRequests(requests, bugs);
  const checkout = clusters.find((c) => c.requestKeys.includes('SUP-1'));
  const suspects = rankSuspects(checkout, changes);
  assert.ok(suspects.length >= 1);
  assert.equal(suspects[0].ref, 'PR-812');
  assert.ok(suspects[0].reasons.length > 0);
});

test('cluster: stale threshold parameter controls the stale signal', () => {
  const staleReqs = requests.map((r) => ({ ...r, updatedAt: '2026-11-20T09:00:00Z' }));
  const at30 = clusterRequests(staleReqs, bugs, '2026-12-13T09:00:00Z', 30);
  const c30 = at30.find((x) => x.requestKeys.includes('SUP-1'));
  assert.ok(!c30.signals.some((s) => s.type === 'stale-cluster'), '23d old is not stale at 30d threshold');
  const at7 = clusterRequests(staleReqs, bugs, '2026-12-13T09:00:00Z', 7);
  const c7 = at7.find((x) => x.requestKeys.includes('SUP-1'));
  assert.ok(c7.signals.some((s) => s.type === 'stale-cluster'), '23d old is stale at 7d threshold');
});

test('outcome: verified / still-open / cannot-check verdicts', () => {
  const clusters = [{ id: 'c-1', requestKeys: ['R-1'], matchedBugKey: 'B-1' }];
  const itemsByKey = { 'R-1': { status: 'Done' }, 'B-1': { status: 'Done' } };
  const bugs = [
    { key: 'B-1', status: 'Done', issueType: 'Bug', fixVersions: [{ ref: 'v1', at: '2026-12-01' }] },
    { key: 'B-2', status: 'In Progress', fixVersions: [{ ref: 'v2', at: '2026-12-02' }] },
    { key: 'B-3', status: 'Open', fixVersions: [] },
  ];
  const out = verifyOutcomes(clusters, bugs, itemsByKey);
  const byKey = Object.fromEntries(out.map((o) => [o.bugKey, o.verdict]));
  assert.equal(byKey['B-1'], 'verified');
  assert.equal(out.find((o) => o.bugKey === 'B-1').issueType, 'Bug');
  assert.equal(byKey['B-2'], 'still-open');
  assert.equal(byKey['B-3'], 'cannot-check');
  assert.equal(out[0].verdict, 'still-open'); // sorted worst-first
});

test('releaseGate: blocked on capped/still-open, unknown on unchecked, clear when verified', () => {
  const verified = [{ bugKey: 'B-1', version: 'v1', verdict: 'verified' }];
  const stillOpen = [{ bugKey: 'B-2', version: 'v2', verdict: 'still-open' }];
  const unchecked = [{ bugKey: 'B-3', version: null, verdict: 'cannot-check' }];

  assert.equal(releaseGate(verified, {}).status, 'clear');
  assert.equal(releaseGate(stillOpen, {}).status, 'blocked');
  assert.equal(releaseGate(verified, { capped: true }).status, 'blocked');
  assert.equal(releaseGate(unchecked, {}).status, 'unknown');
  assert.equal(releaseGate([], {}).status, 'unknown');
  assert.equal(releaseGate([...verified, ...unchecked], {}).status, 'unknown');

  const excepted = [{ bugKey: 'B-9', version: 'v9', verdict: 'still-open' }];
  const active = { 'B-9': { until: '2026-12-20' } };
  const expired = { 'B-9': { until: '2026-12-01' } };
  const gateActive = releaseGate(excepted, {}, active, '2026-12-13');
  assert.equal(gateActive.status, 'clear');
  assert.ok(gateActive.detail.includes('explained exception'));
  assert.equal(releaseGate(excepted, {}, expired, '2026-12-13').status, 'blocked');
});

test('cluster: promise-missed fires only for past duedate + not done', () => {
  const now = '2026-12-13T09:00:00Z';
  const base = { key: 'P-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', createdAt: '2026-12-10T09:00:00Z' };
  const hasPromise = (req) =>
    clusterRequests([req], [], now)[0].signals.some((s) => s.type === 'promise-missed');

  assert.equal(hasPromise({ ...base, duedate: '2026-12-01', status: 'In Progress' }), true);
  assert.equal(hasPromise({ ...base, duedate: '2026-12-20', status: 'Open' }), false);
  assert.equal(hasPromise({ ...base, duedate: '2026-12-01', status: 'Done' }), false);
  assert.equal(hasPromise({ ...base, status: 'Open' }), false);

  const [c] = clusterRequests([{ ...base, duedate: '2026-12-01', status: 'Open' }], [], now);
  assert.ok(c.signals.find((s) => s.type === 'promise-missed').detail.includes('12d overdue'));
});

test('cluster: stale tiers prefix Critical / Very stale by age', () => {
  const now = '2026-12-13T09:00:00Z';
  const mk = (updatedAt) => [{ key: 'T-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', createdAt: '2026-09-01T09:00:00Z', updatedAt }];
  const crit = clusterRequests(mk('2026-10-09T09:00:00Z'), [], now)[0];
  assert.ok(crit.signals.find((s) => s.type === 'stale-cluster').detail.startsWith('Critical — '));
  const very = clusterRequests(mk('2026-11-08T09:00:00Z'), [], now)[0];
  assert.ok(very.signals.find((s) => s.type === 'stale-cluster').detail.startsWith('Very stale — '));
  const plain = clusterRequests(mk('2026-11-20T09:00:00Z'), [], now)[0];
  assert.ok(plain.signals.find((s) => s.type === 'stale-cluster').detail.startsWith('No update'));
});

test('cluster: due-soon fires within 3d, not beyond, not when done', () => {
  const now = '2026-12-13T09:00:00Z';
  const base = { key: 'D-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', createdAt: '2026-12-10T09:00:00Z' };
  const sig = (req) => clusterRequests([req], [], now)[0].signals.find((s) => s.type === 'due-soon');
  assert.ok(sig({ ...base, duedate: '2026-12-15', status: 'Open' }).detail.includes('due in 2d'));
  assert.equal(sig({ ...base, duedate: '2026-12-24', status: 'Open' }), undefined);
  assert.equal(sig({ ...base, duedate: '2026-12-15', status: 'Done' }), undefined);
});

test('cluster: promise-at-risk when planned ship date slips past promise', () => {
  const now = '2026-12-13T09:00:00Z';
  const req = { key: 'R-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', duedate: '2026-12-01', status: 'Open', createdAt: '2026-11-20T09:00:00Z' };
  const mkBug = (at) => [{ key: 'B-1', summary: 'Payment gateway checkout timeout', description: 'checkout payment timeout gateway', area: 'checkout', fixVersions: at ? [{ ref: 'v1', at }] : [] }];
  const sig = (bugs) => clusterRequests([req], bugs, now)[0].signals.find((s) => s.type === 'promise-at-risk');

  const slipped = sig(mkBug('2026-12-05T18:00:00Z'));
  assert.ok(slipped.detail.includes('B-1 ships 2026-12-05 vs promised 2026-12-01 (+4d slip)'));
  assert.equal(sig(mkBug('2026-11-30T18:00:00Z')), undefined);
  assert.equal(sig(mkBug(null)), undefined);
});

test('cluster: attentionScore orders promise-missed first regardless of org count', () => {
  const now = '2026-12-13T09:00:00Z';
  const reqs = [
    { key: 'A-1', summary: 'Checkout payment timeout', description: 'payment timeout checkout', org: 'Acme', area: 'checkout', createdAt: '2026-12-10T09:00:00Z' },
    { key: 'A-2', summary: 'Checkout fails payment timeout', description: 'checkout payment timeout', org: 'Globex', area: 'checkout', createdAt: '2026-12-10T10:00:00Z' },
    { key: 'P-1', summary: 'Password reset email not arriving', description: 'reset mail missing account recovery', org: 'Acme', area: 'identity', duedate: '2026-12-01', status: 'Open', createdAt: '2026-11-20T09:00:00Z', updatedAt: '2026-11-20T09:00:00Z' },
  ];
  const clusters = clusterRequests(reqs, [], now);
  assert.equal(clusters[0].requestKeys[0], 'P-1');
  assert.equal(clusters[0].attentionScore, 90);
  const clean = clusters.find((c) => c.requestKeys.includes('A-1'));
  assert.equal(clean.attentionScore, 0);
});

test('readiness: strong clean scores high, penalties clamp, no-bug baseline', () => {
  const clean = escalationReadiness(
    { driftSignals: [] },
    { matchedBugKey: 'B-1', confidence: 0.9, matchQuality: 'strong', signals: [] },
  );
  assert.equal(clean.score, 90);
  assert.equal(clean.band, 'Ready');

  const rough = escalationReadiness(
    { driftSignals: [{ ref: 'C-1', detail: 'x' }] },
    {
      matchedBugKey: 'B-2',
      confidence: 0.48,
      matchQuality: 'weak',
      signals: [
        { type: 'promise-missed', detail: 'R-1 promised 2026-12-01 — 12d overdue' },
        { type: 'stale-cluster', detail: 'Critical — No update in 65d — may need a nudge' },
      ],
    },
  );
  assert.equal(rough.score, 0);
  assert.equal(rough.band, 'Needs attention');

  const noBug = escalationReadiness(
    { driftSignals: [] },
    { matchedBugKey: null, confidence: 0, matchQuality: 'none', signals: [] },
  );
  assert.equal(noBug.score, 20);
  assert.ok(noBug.reasons.some((r) => r.includes('no existing bug')));
});

test('decisionImpact: groups drift by ref with clusters and bugs, sorted by blast', () => {
  const clusters = [
    { id: 'c-1', requestKeys: ['R-1'], matchedBugKey: 'B-1' },
    { id: 'c-2', requestKeys: ['R-2'], matchedBugKey: 'B-2' },
    { id: 'c-3', requestKeys: ['R-3'], matchedBugKey: null },
  ];
  const packets = {
    'c-1': { driftSignals: [{ ref: 'CONF-1', detail: 'contradicts rollback' }] },
    'c-2': { driftSignals: [{ ref: 'CONF-1', detail: 'superseded guidance' }, { ref: 'CONF-9', detail: 'stale assumption' }] },
    'c-3': { driftSignals: [] },
  };
  const idx = decisionImpact(clusters, packets);
  assert.equal(idx.length, 2);
  assert.equal(idx[0].ref, 'CONF-1');
  assert.equal(idx[0].clusterIds.length, 2);
  assert.deepEqual(idx[0].bugKeys, ['B-1', 'B-2']);
  assert.equal(idx[1].ref, 'CONF-9');
});

test('montecarlo: seeded deterministic; single-holder risk >> three-holder', () => {
  const clusters = [
    { id: 'c-1', requestKeys: ['R-1'], matchedBugKey: 'B-1' },
    { id: 'c-2', requestKeys: ['R-2'], matchedBugKey: 'B-2' },
  ];
  const packets = {
    'c-1': { contextHolders: [{ person: 'solo', role: 'bug-assignee' }] },
    'c-2': {
      contextHolders: [
        { person: 'a', role: 'bug-assignee' },
        { person: 'b', role: 'bug-commenter' },
        { person: 'c', role: 'bug-commenter' },
      ],
    },
  };
  const run1 = simulateAbsenceRisk(clusters, packets);
  const run2 = simulateAbsenceRisk(clusters, packets);
  assert.deepEqual(run1, run2);
  const solo = run1.find((r) => r.clusterId === 'c-1');
  const trio = run1.find((r) => r.clusterId === 'c-2');
  assert.ok(solo.fullRisk > 0.1 && solo.fullRisk < 0.3, `solo ~p=0.2 got ${solo.fullRisk}`);
  assert.ok(trio.fullRisk < 0.05, `trio ~p^3=0.008 got ${trio.fullRisk}`);
  assert.equal(run1[0].clusterId, 'c-1', 'sorted by fullRisk desc');
});

test('handover: checklist derives ok/watch/missing from packet signals', () => {
  const packet = {
    chain: [{}, {}, {}],
    contextHolders: [{ person: 'maya', role: 'bug-assignee' }],
    driftSignals: [{ ref: 'CONF-1', detail: 'x' }],
  };
  const cluster = { signals: [{ type: 'promise-missed', detail: 'overdue' }] };
  const cl = buildHandoverChecklist(packet, cluster);
  const byLabel = Object.fromEntries(cl.items.map((i) => [i.label, i]));
  assert.equal(byLabel['Owner identified'].status, 'ok');
  assert.equal(byLabel['Evidence chain complete'].status, 'ok');
  assert.equal(byLabel['Promise status'].status, 'watch');
  assert.equal(byLabel['Decision drift'].status, 'watch');
  assert.equal(cl.readyCount, 4);

  const bare = buildHandoverChecklist({ chain: [{}], contextHolders: [], driftSignals: [] }, { signals: [] });
  assert.equal(bare.items.find((i) => i.label === 'Owner identified').status, 'missing');
  assert.equal(bare.items.find((i) => i.label === 'Evidence chain complete').status, 'watch');
  assert.ok(
    bare.items.find((i) => i.label === 'Next step').detail.includes('Review the weak/no match'),
  );
});

test('ledger: merges actions/events/sweep chronologically, newest first', () => {
  const ledger = buildLedger({
    actions: [
      { at: '2026-12-13T10:00:00Z', action: 'escalate', issueKeys: ['A-1'], bugKey: 'B-1', actor: 'acct-1' },
      { at: '2026-12-11T10:00:00Z', action: 'nudge', issueKeys: ['A-2'], actor: 'acct-2', sample: true },
    ],
    events: [{ at: '2026-12-12T09:00:00Z', bugKey: 'B-9', from: 'verified', to: 'still-open' }],
    sweep: { at: '2026-12-13T09:00:00Z', staleCount: 2 },
  });
  assert.equal(ledger.length, 4);
  assert.ok(ledger[0].label.includes('escalate A-1 -> B-1 by acct-1'));
  assert.ok(ledger[1].label.includes('daily sweep: 2 stale'));
  assert.ok(ledger[2].label.includes('outcome B-9: verified -> still-open'));
  assert.ok(ledger[3].label.includes('(sample)'));
  assert.deepEqual(buildLedger({}), []);
});

test('packet: chain carries evidence at every hop; drift + holders present', () => {
  const clusters = clusterRequests(requests, bugs);
  const checkout = clusters.find((c) => c.requestKeys.includes('SUP-1'));
  const suspects = rankSuspects(checkout, changes);
  const packet = buildPacket({
    cluster: checkout,
    bug: bugs[0],
    suspects,
    requests,
    links: [
      { type: 'decision', ref: 'CONF-77', title: 'Rollback decision', evidence: 'Decided: roll back gateway change', contradicts: true },
    ],
  });
  assert.ok(packet.chain.length >= 3);
  for (const hop of packet.chain) assert.ok(hop.evidence, `evidence for ${hop.to}`);
  assert.equal(packet.driftSignals.length, 1);
  assert.equal(packet.driftSignals[0].ref, 'CONF-77');
  assert.ok(packet.contextHolders.some((h) => h.person === 'maya' && h.question.includes('maya') === false));
  assert.ok(packet.contextHolders[0].question.length > 10);
  assert.equal(packet.verifiedStamp.against, 'PR-812');
});

test('blastRadius: groups clusters by top suspect, ignores suspect-less packets', () => {
  const clusters = [
    { id: 'c-1', requestKeys: ['A-1', 'A-2'], matchedBugKey: 'B-1' },
    { id: 'c-2', requestKeys: ['A-3'], matchedBugKey: 'B-2' },
    { id: 'c-3', requestKeys: ['A-4'], matchedBugKey: null },
  ];
  const packets = {
    'c-1': { verifiedStamp: { against: 'PR-1' } },
    'c-2': { verifiedStamp: { against: 'PR-1' } },
    'c-3': { verifiedStamp: { against: null } },
  };
  const blast = blastRadius(clusters, packets);
  assert.equal(blast.length, 1);
  assert.equal(blast[0].ref, 'PR-1');
  assert.equal(blast[0].clusterCount, 2);
  assert.equal(blast[0].requestCount, 3);
  assert.deepEqual(blast[0].bugKeys, ['B-1', 'B-2']);
});

test('whatif: assignee-only absence is partial, all holders out is full, none out is clean', () => {
  const clusters = clusterRequests(requests, bugs);
  const packets = {};
  for (const c of clusters) {
    packets[c.id] = buildPacket({
      cluster: c,
      bug: bugs.find((b) => b.key === c.matchedBugKey) || null,
      suspects: [],
      requests,
      links: [],
    });
  }
  assert.deepEqual(collectPeople(packets), ['maya', 'omar']);

  const none = simulateAbsence(clusters, packets, []);
  assert.equal(none.affected.length, 0);
  assert.equal(none.unaffectedCount, clusters.length);

  const partial = simulateAbsence(clusters, packets, ['maya']);
  const p = partial.affected.find((a) => a.matchedBugKey === 'ENG-9');
  assert.ok(p, 'checkout cluster affected partially');
  assert.equal(p.severity, 'partial');

  const full = simulateAbsence(clusters, packets, ['maya', 'omar']);
  const f = full.affected.find((a) => a.matchedBugKey === 'ENG-9');
  assert.ok(f);
  assert.equal(f.severity, 'full');
  assert.ok(f.reason.includes('All 2'));
});

test('whatif: workload counts holders per cluster and bug-assignee load', () => {
  const clusters = clusterRequests(requests, bugs);
  const packets = {};
  for (const c of clusters) {
    packets[c.id] = buildPacket({
      cluster: c,
      bug: bugs.find((b) => b.key === c.matchedBugKey) || null,
      suspects: [],
      requests,
      links: [],
    });
  }
  const load = collectPeopleWithLoad(packets);
  const maya = load.find((w) => w.person === 'maya');
  assert.equal(maya.clusterCount, 1);
  assert.equal(maya.bugCount, 1);
  const omar = load.find((w) => w.person === 'omar');
  assert.equal(omar.clusterCount, 1);
  assert.equal(omar.bugCount, 0);
});
