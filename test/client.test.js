import { test } from 'node:test';
import assert from 'node:assert/strict';
import { route } from '@forge/api';
import { makeJiraClient } from '../src/jira/client.js';

test('client: uses @forge/api route objects (v8 requirement), values escaped', async () => {
  const seen = [];
  const client = makeJiraClient(async (rt, init) => {
    seen.push(rt);
    return { status: 200, json: async () => ({ key: 'ABC-1', issues: [] }) };
  }, route);

  await client.getProject('ABC');
  assert.equal(seen[0].value, '/rest/api/3/project/ABC');

  await client.addComment('ABC-1', 'hello');
  assert.equal(seen[1].value, '/rest/api/3/issue/ABC-1/comment');

  // Path-manipulation attempts in parameters are rejected by route().
  assert.throws(() => route`/rest/api/3/project/${'../etc'}`, /Disallowing path/);
});

test('client: HTTP errors surface status + path, not [object Object]', async () => {
  const client = makeJiraClient(
    async () => ({ status: 404, json: async () => ({ errorMessages: ['No project'] }) }),
    route,
  );
  await assert.rejects(() => client.getProject('NOPE'), /Jira 404 on \/rest\/api\/3\/project\/NOPE: No project/);
});
