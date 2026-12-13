import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProjectKey } from '../scripts/seed-sample.mjs';

test('sanitizeProjectKey: converge-demo (invalid) becomes a valid key', () => {
  const k = sanitizeProjectKey('converge-demo');
  assert.match(k, /^[A-Z][A-Z0-9_]{1,9}$/);
  assert.equal(k, 'CONVERGEDE');
});

test('sanitizeProjectKey: valid keys pass through, edge cases handled', () => {
  assert.equal(sanitizeProjectKey('SUP'), 'SUP');
  assert.equal(sanitizeProjectKey(''), 'CD');
  assert.equal(sanitizeProjectKey(undefined), 'CD');
  assert.equal(sanitizeProjectKey('9x'), 'P9X');
  assert.equal(sanitizeProjectKey('c'), 'CX');
  assert.equal(sanitizeProjectKey('verylongprojectkey'), 'VERYLONGPR');
});
