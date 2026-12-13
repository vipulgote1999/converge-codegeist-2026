import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProjectKey, parseDotEnv } from '../scripts/seed-sample.mjs';

test('sanitizeProjectKey: converge-demo (invalid) becomes a valid key', () => {
  const k = sanitizeProjectKey('converge-demo');
  assert.match(k, /^[A-Z][A-Z0-9_]{1,9}$/);
  assert.equal(k, 'CONVERGEDE');
});

test('parseDotEnv: comments, quotes, blanks, and = inside values', () => {
  const parsed = parseDotEnv([
    '# comment',
    '',
    'JIRA_EMAIL=user@example.com',
    'JIRA_API_TOKEN="tok=with=equals"',
    "JIRA_PROJECT_KEY='CD'",
    'NOEQUALS',
    'EMPTY=',
  ].join('\n'));
  assert.equal(parsed.JIRA_EMAIL, 'user@example.com');
  assert.equal(parsed.JIRA_API_TOKEN, 'tok=with=equals');
  assert.equal(parsed.JIRA_PROJECT_KEY, 'CD');
  assert.equal(parsed.EMPTY, '');
  assert.equal('NOEQUALS' in parsed, false);
});

test('sanitizeProjectKey: valid keys pass through, edge cases handled', () => {
  assert.equal(sanitizeProjectKey('SUP'), 'SUP');
  assert.equal(sanitizeProjectKey(''), 'CD');
  assert.equal(sanitizeProjectKey(undefined), 'CD');
  assert.equal(sanitizeProjectKey('9x'), 'P9X');
  assert.equal(sanitizeProjectKey('c'), 'CX');
  assert.equal(sanitizeProjectKey('verylongprojectkey'), 'VERYLONGPR');
});
