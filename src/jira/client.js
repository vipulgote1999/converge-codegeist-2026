// Jira REST access via @forge/api requestJira (as the signed-in user).
// Normalizers are pure and exported for tests; the network wrapper is a thin
// factory over an injected fetch function so service tests can fake it.

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join(' ');
  if (node.type === 'text') return node.text || '';
  return adfToText(node.content || []);
}

function orgFromFields(fields) {
  const labelled = (fields.labels || []).find((l) => String(l).startsWith('org:'));
  if (labelled) return labelled.slice(4);
  return null;
}

function areaFromFields(fields) {
  const component = fields.components?.[0]?.name;
  if (component) return component.toLowerCase();
  const orgLabel = (fields.labels || []).find((l) => String(l).startsWith('area:'));
  if (orgLabel) return orgLabel.slice(5).toLowerCase();
  return (fields.labels?.[0] || fields.issuetype?.name || 'general').toLowerCase();
}

/**
 * Normalize one Jira issue (v3 search shape) into the engine's item shape.
 * Comment BODIES are never kept — only author display names (cache hygiene:
 * what we store in KVS can never leak restricted comment text).
 */
export function normalizeIssue(raw) {
  const f = raw.fields || {};
  return {
    key: raw.key,
    summary: f.summary || '',
    description: adfToText(f.description),
    org: orgFromFields(f),
    area: areaFromFields(f),
    createdAt: f.created || null,
    updatedAt: f.updated || null,
    duedate: f.duedate || null,
    status: f.status?.name || null,
    issueType: f.issuetype?.name || null,
    assignee: f.assignee?.displayName || null,
    commenters: [
      ...new Set(
        (f.comment?.comments || [])
          .map((c) => c.author?.displayName)
          .filter(Boolean),
      ),
    ],
    fixVersions: (f.fixVersions || []).map((v) => ({
      ref: v.name,
      at: v.releaseDate || f.updated || null,
    })),
    remoteLinks: (raw.renderedFields?._linksMayBeStale ? [] : raw.links || []) || [],
  };
}

export function normalizeSearchResponse(json) {
  return (json?.issues || []).map(normalizeIssue);
}

const FIELDS = [
  'summary', 'description', 'status', 'issuetype', 'components', 'labels',
  'fixVersions', 'created', 'updated', 'duedate', 'assignee', 'comment',
];

/**
 * @param {(route: any, init?) => Promise<{json(): Promise<any>, status: number}>} fetchAsUser
 *   In production: api.asUser().requestJira bound. In tests: a fake.
 * @param {Function} routeFn Tagged-template from @forge/api (`route` export).
 *   REQUIRED by @forge/api v8: plain string URLs are rejected at runtime
 *   ("You must create your route using the 'route' export") — found in live
 *   site rehearsal 2026-12-13. Tests may pass a joining identity tag.
 */
export function makeJiraClient(fetchAsUser, routeFn) {
  const r =
    routeFn ||
    ((strings, ...values) =>
      strings.reduce((acc, s, i) => acc + s + (values[i] ?? ''), ''));

  async function call(route, init) {
    const res = await fetchAsUser(route, init);
    if (res.status >= 400) {
      const body = await res.json().catch(() => ({}));
      const where = route?.value || String(route);
      throw new Error(`Jira ${res.status} on ${where}: ${body?.errorMessages?.join('; ') || 'request failed'}`);
    }
    return res.json();
  }

  return {
    async getProject(projectKey) {
      return call(r`/rest/api/3/project/${projectKey}`);
    },
    async listProjects() {
      const json = await call(r`/rest/api/3/project`);
      return (Array.isArray(json) ? json : []).map((p) => ({ key: p.key, name: p.name }));
    },
    async searchProjectIssues(projectKey, maxResults = 300) {
      const jql =
        `project = ${projectKey} AND updated >= -12M ORDER BY updated DESC`;
      const json = await call(r`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jql, fields: FIELDS, maxResults }),
      });
      return normalizeSearchResponse(json);
    },
    async createIssue({ projectKey, summary, description }) {
      const json = await call(r`/rest/api/3/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            project: { key: projectKey },
            summary,
            description: {
              type: 'doc',
              version: 1,
              content: [{ type: 'paragraph', content: [{ type: 'text', text: description }] }],
            },
            issuetype: { name: 'Bug' },
          },
        }),
      });
      return json.key;
    },
    async addComment(issueKey, text) {
      // Text is labelled as app-generated data, never as instructions.
      const body = `[Converge packet] ${text}`;
      return call(r`/rest/api/3/issue/${issueKey}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: {
            type: 'doc',
            version: 1,
            content: [{ type: 'paragraph', content: [{ type: 'text', text: body }] }],
          },
        }),
      });
    },
    async linkIssues(inwardKey, outwardKey) {
      return call(r`/rest/api/3/issueLink`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: { name: 'Relates' },
          inwardIssue: { key: inwardKey },
          outwardIssue: { key: outwardKey },
        }),
      });
    },
    // Exposed for tests / service wiring.
    _call: call,
  };
}
