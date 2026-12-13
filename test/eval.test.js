import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pairwiseMetrics, bugMatchMetrics } from '../src/engine/eval.js';

test('pairwiseMetrics: known TP/FP/FN and derived scores', () => {
  const m = pairwiseMetrics([['a', 'b'], ['c']], [['a', 'b', 'c']]);
  assert.deepEqual({ tp: m.tp, fp: m.fp, fn: m.fn }, { tp: 1, fp: 0, fn: 2 });
  assert.equal(m.precision, 1);
  assert.equal(m.recall, 0.333);
  assert.equal(m.f1, 0.5);
});

test('pairwiseMetrics: perfect clustering scores 1', () => {
  const m = pairwiseMetrics([['a', 'b'], ['c']], [['a', 'b'], ['c']]);
  assert.equal(m.f1, 1);
});

test('bugMatchMetrics: accuracy, calibration buckets, false matches', () => {
  const bm = bugMatchMetrics([
    { expectedBug: 'B1', predictedBug: 'B1', quality: 'strong' },
    { expectedBug: 'B2', predictedBug: 'BX', quality: 'strong' },
    { expectedBug: 'B3', predictedBug: 'B3', quality: 'weak' },
    { expectedBug: null, predictedBug: 'B9', quality: 'weak' },
  ]);
  assert.equal(bm.total, 3);
  assert.equal(bm.correct, 2);
  assert.equal(bm.accuracy, 0.667);
  assert.equal(bm.strongPrecision, 0.5);
  assert.equal(bm.weakPrecision, 1);
  assert.equal(bm.falseMatches, 1);
});
