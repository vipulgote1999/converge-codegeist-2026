import { test } from 'node:test';
import assert from 'node:assert/strict';
import baseline from '../eval/baseline.json' with { type: 'json' };

test('eval baseline: generated artifact passes the same gates as the runner', () => {
  assert.ok(baseline.pairwise.f1 >= 0.8, `f1 ${baseline.pairwise.f1}`);
  assert.ok(baseline.bugMatch.accuracy >= 0.8, `accuracy ${baseline.bugMatch.accuracy}`);
  assert.equal(baseline.bugMatch.correct, baseline.bugMatch.total);
  assert.ok(baseline.cases.includes('sample-workspace'));
  assert.ok(baseline.cases.length >= 5);
});
