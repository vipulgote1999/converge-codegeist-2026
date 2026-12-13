import ResolverPkg from '@forge/resolver';
import apiPkg from '@forge/api';

// @forge/* packages ship CJS with .default; Forge's bundler unwraps it, plain
// Node ESM does not. Unwrap defensively so both runtimes work.
const Resolver = ResolverPkg.default || ResolverPkg;
const api = apiPkg.default || apiPkg;
import { kvs } from '@forge/kvs';
import { makeJiraClient } from './jira/client.js';
import { createService } from './service.js';

const jiraClient = makeJiraClient((url, init) => api.asUser().requestJira(url, init));
const service = createService({ jiraClient, kvs });

const resolver = new Resolver();

resolver.define('ping', () => ({ ok: true, app: 'baton' }));

resolver.define('getDashboard', async ({ payload }) => {
  return service.getDashboard(payload?.projectKey || 'sample');
});

resolver.define('getIssuePanel', async ({ payload }) => {
  return service.getIssuePanel(payload?.issueKey);
});

resolver.define('escalate', async ({ payload }) => {
  return service.escalate(payload || {});
});

export const handler = resolver.getDefinitions();
