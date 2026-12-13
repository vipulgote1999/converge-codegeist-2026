import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rotateBugTexts, scrambleRequestTexts, rotateOrgLabels } from '../eval/sabotage.mjs';

const cases = [{
  name: 't',
  requests: [
    { key: 'R-1', summary: 'alpha beta gamma', description: 'alpha beta' },
    { key: 'R-2', summary: 'delta epsilon zeta', description: 'delta epsilon' },
  ],
  bugs: [
    { key: 'B-1', summary: 'alpha bug', description: 'alpha' },
    { key: 'B-2', summary: 'delta bug', description: 'delta' },
  ],
  truthClusters: [['R-1'], ['R-2']],
}];

test('rotateBugTexts: texts rotate, keys and originals unchanged', () => {
  const out = rotateBugTexts(cases);
  assert.equal(out[0].bugs[0].key, 'B-1');
  assert.equal(out[0].bugs[0].summary, 'delta bug');
  assert.equal(out[0].bugs[1].summary, 'alpha bug');
  assert.equal(cases[0].bugs[0].summary, 'alpha bug', 'input not mutated');
});

test('rotateOrgLabels: orgs rotate by one, everything else unchanged, input intact', () => {
  const withOrgs = [{
    name: 't',
    requests: [
      { key: 'R-1', summary: 'alpha beta gamma', description: 'alpha beta', org: 'Acme' },
      { key: 'R-2', summary: 'delta epsilon zeta', description: 'delta epsilon', org: 'Globex' },
    ],
    bugs: [],
    truthClusters: [['R-1'], ['R-2']],
  }];
  const out = rotateOrgLabels(withOrgs);
  assert.equal(out[0].requests[0].org, 'Globex');
  assert.equal(out[0].requests[1].org, 'Acme');
  assert.equal(out[0].requests[0].summary, 'alpha beta gamma');
  assert.equal(withOrgs[0].requests[0].org, 'Acme', 'input not mutated');
});

test('scrambleRequestTexts: unique nonsense per request, keys preserved', () => {
  const out = scrambleRequestTexts(cases);
  assert.equal(out[0].requests[0].key, 'R-1');
  assert.notEqual(out[0].requests[0].summary, out[0].requests[1].summary);
  assert.ok(out[0].requests[0].summary.includes('zqx'));
  assert.equal(cases[0].requests[0].summary, 'alpha beta gamma', 'input not mutated');
});
