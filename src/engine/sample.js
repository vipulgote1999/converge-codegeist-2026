// Deterministic sample workspace (fictional company "Northwind Pay").
// Shape deliberately mirrors the live normalizer output so engine/UI treat
// sample and live data identically. Judges see a full demo on a virgin site.
export function getSampleWorkspace() {
  const requests = [
    {
      key: 'SUP-101',
      summary: 'Checkout payment timeout at payment step',
      description: 'Customers cannot complete checkout. Payment step times out after gateway retry.',
      org: 'Acme Retail',
      area: 'checkout',
      issueType: 'Service Request',
      createdAt: '2026-12-10T09:00:00Z',
      duedate: '2026-12-15', // near-term promise: due-soon demo (cycle 23)
    },
    {
      key: 'SUP-102',
      summary: 'Checkout fails: payment timeout during checkout',
      description: 'Multiple shoppers report payment timeout at checkout since this morning.',
      org: 'Globex',
      area: 'checkout',
      issueType: 'Service Request',
      createdAt: '2026-12-10T10:15:00Z',
    },
    {
      key: 'SUP-103',
      summary: 'Payment step timeout blocks checkout completion',
      description: 'Checkout payment gateway timeout, shoppers abandoning carts.',
      org: 'Umbrella Health',
      area: 'checkout',
      issueType: 'Service Request',
      createdAt: '2026-12-10T11:40:00Z',
    },
    {
      key: 'SUP-104',
      summary: 'Password reset email never arrives',
      description: 'Account recovery mail missing. Users cannot reset password.',
      org: 'Acme Retail',
      area: 'identity',
      issueType: 'Service Request',
      createdAt: '2026-12-10T12:05:00Z',
      updatedAt: '2026-11-20T12:05:00Z', // stale on purpose: demo nudges (cycle 2)
      duedate: '2026-12-01', // promised date already passed: demo promise-missed (cycle 20)
    },
    {
      key: 'SUP-105',
      summary: 'Export button downloads empty CSV file',
      description: 'csv export downloads empty file spreadsheet billing report',
      org: 'Globex',
      area: 'billing',
      issueType: 'Service Request',
      status: 'Done',
      createdAt: '2026-12-05T09:00:00Z',
    },
  ];

  const bugs = [
    {
      key: 'ENG-214',
      summary: 'Payment gateway retry causes checkout timeout regression',
      description: 'Checkout payment gateway timeout began after retry change. Rollback candidate.',
      area: 'checkout',
      issueType: 'Bug',
      status: 'In Progress',
      assignee: 'maya',
      commenters: ['omar', 'priya'],
      fixVersions: [{ ref: 'v2.14.0', at: '2026-12-09T18:00:00Z' }],
      createdAt: '2026-12-10T13:00:00Z',
    },
    {
      key: 'ENG-190',
      summary: 'Password reset mail delayed by queue saturation',
      description: 'Identity mail queue saturation delays reset messages.',
      area: 'identity',
      issueType: 'Bug',
      status: 'Open',
      assignee: 'lee',
      commenters: [],
      fixVersions: [{ ref: 'v2.13.2', at: '2026-12-05T18:00:00Z' }],
      createdAt: '2026-12-09T15:00:00Z',
    },
    {
      key: 'ENG-180',
      summary: 'CSV export downloads empty file',
      description: 'csv export empty file spreadsheet billing',
      area: 'billing',
      issueType: 'Bug',
      status: 'Done',
      assignee: 'priya',
      commenters: [],
      fixVersions: [{ ref: 'v2.13.0', at: '2026-12-06T18:00:00Z' }],
      createdAt: '2026-12-04T15:00:00Z',
    },
  ];

  const changes = [
    {
      ref: 'PR-812',
      kind: 'linkedPR',
      at: '2026-12-10T07:30:00Z',
      paths: ['checkout/', 'payments/gateway'],
      summary: 'gateway retry logic for checkout payments',
    },
    {
      ref: 'v2.14.0',
      kind: 'fixVersion',
      at: '2026-12-09T18:00:00Z',
      paths: ['checkout/'],
      summary: 'Release 2.14.0 containing PR-812',
    },
  ];

  const links = [
    {
      type: 'decision',
      ref: 'CONF-77',
      title: 'Incident decision: roll back gateway retry if timeouts persist',
      evidence: 'Decided in incident channel: roll back PR-812 if payment timeouts persist past noon.',
      contradicts: false,
    },
    {
      type: 'decision',
      ref: 'CONF-88',
      title: 'Decision: keep gateway retry enabled while investigating',
      evidence: 'Later decision supersedes CONF-77 rollback guidance: keep PR-812 retry enabled until timeout rate is understood.',
      contradicts: true,
    },
    {
      type: 'page',
      ref: 'CONF-31',
      title: 'Checkout runbook (payment timeout section)',
      evidence: 'Runbook says: check gateway retry budget first.',
      contradicts: false,
    },
  ];

  return { requests, bugs, changes, links, source: 'sample', label: 'Sample data — Northwind Pay (fictional)' };
}
