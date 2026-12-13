// Service layer: permission check -> cache (KVS, 6h) -> normalize -> engine.
// Dependency-injected (jiraClient, kvs) so tests run with fakes, no site needed.
import { clusterRequests } from './engine/cluster.js';
import { rankSuspects } from './engine/rank.js';
import { buildPacket } from './engine/packet.js';
import { getSampleWorkspace } from './engine/sample.js';
import { verifyOutcomes } from './engine/outcome.js';

export const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function isBug(item) {
  const t = (item.issueType || '').toLowerCase();
  return t.includes('bug') || t.includes('defect');
}
// Everything non-bug (Service Request, Task, Story, Support…) is clusterable
// "request" material. Classifying by exclusion keeps live mode working on
// plain Jira Software projects, not just JSM (found via sample-seed testing).

function toChanges(bugs) {
  const seen = new Set();
  const changes = [];
  for (const bug of bugs) {
    for (const fv of bug.fixVersions || []) {
      if (seen.has(fv.ref)) continue;
      seen.add(fv.ref);
      changes.push({
        ref: fv.ref,
        kind: 'fixVersion',
        at: fv.at,
        paths: [bug.area].filter(Boolean),
        summary: `${fv.ref} includes ${bug.key}`,
      });
    }
  }
  return changes;
}

function analyze(items, links = [], nowISO = null, staleDays = 14, availMap = {}) {
  const bugs = items.filter(isBug);
  const requests = items.filter((i) => !isBug(i));
  const clusterSource = requests;
  const bugSource = bugs;
  const clusters = clusterRequests(clusterSource, bugSource, nowISO, staleDays);
  const changes = toChanges(bugSource);
  const packets = {};
  for (const cluster of clusters) {
    const bug = bugSource.find((b) => b.key === cluster.matchedBugKey) || null;
    const suspects = rankSuspects(cluster, changes);
    packets[cluster.id] = buildPacket({
      cluster,
      bug,
      suspects,
      links,
      requests: clusterSource,
    });
  }
  // Availability enrichment (cycle 13): flag holders who are away (still
  // in the future by date string compare, YYYY-MM-DD lexicographic works).
  const todayStr = (nowISO || '').slice(0, 10);
  for (const packet of Object.values(packets)) {
    for (const holder of packet.contextHolders || []) {
      const until = availMap[holder.person];
      if (typeof until === 'string' && todayStr && until >= todayStr) holder.awayUntil = until;
    }
  }
  const itemsByKey = Object.fromEntries(items.map((i) => [i.key, i]));
  const outcomes = verifyOutcomes(clusters, bugSource, itemsByKey);
  return { clusters, packets, outcomes, coverage: { requests: clusterSource.length, bugs: bugSource.length, capped: items.length >= 300 } };
}

// Curated Teamwork Graph query (no registration needed). Relay connection,
// first capped at 25 by the API. Node field `name` on AtlassianTeam is the
// documented display field; ANY failure degrades to twgStatus='unavailable'
// (missing scopes fail silently in TWG — spec R2-4 — so we never throw here).
export const USER_TEAMS_QUERY = `
  query ConvergeUserTeams($userId: ID!) {
    atlassianUserInTeams(userId: $userId, first: 25) {
      edges { node { ... on AtlassianTeam { name } } }
    }
  }`;

export function createService({ jiraClient, kvs, now = () => Date.now(), teamworkGraphFn = null }) {
  async function enrichWithTeams(accountId) {
    if (!teamworkGraphFn || !accountId) return { twgStatus: 'unavailable', viewerTeams: [] };
    try {
      const json = await teamworkGraphFn(USER_TEAMS_QUERY, {
        userId: `ari:cloud:identity::user/${accountId}`,
      });
      const edges = json?.data?.atlassianUserInTeams?.edges || [];
      const viewerTeams = edges
        .map((e) => e?.node?.name)
        .filter((n) => typeof n === 'string' && n.length > 0);
      // Scope honesty (cycle 27): rows returned = scope proven ('ok');
      // a successful-but-empty read proves nothing ('inconclusive');
      // failures stay 'unavailable'. Never report empty as a finding.
      return viewerTeams.length
        ? { twgStatus: 'ok', viewerTeams }
        : { twgStatus: 'inconclusive', viewerTeams: [] };
    } catch {
      return { twgStatus: 'unavailable', viewerTeams: [] };
    }
  }
  const ALLOWED_STALE_DAYS = [7, 14, 30];
  async function getSettingsRecord(projectKey) {
    try {
      const rec = kvs ? await kvs.get(`baton:settings:${projectKey || 'sample'}`) : null;
      return rec && typeof rec === 'object' && !Array.isArray(rec) ? rec : {};
    } catch {
      return {};
    }
  }

  async function getStaleDays(projectKey) {
    const rec = await getSettingsRecord(projectKey);
    return ALLOWED_STALE_DAYS.includes(rec.staleDays) ? rec.staleDays : 14;
  }

  async function getAgentWrites(projectKey) {
    const rec = await getSettingsRecord(projectKey);
    return rec.agentWrites !== false;
  }

  // Append-only audit trail for writes (cycle 10). Best-effort: recording
  // never blocks or fails the action it describes. Capped at 50, newest first.
  async function recordAudit(entry) {
    try {
      if (!kvs) return;
      const prev = (await kvs.get('baton:audit')) || [];
      const list = Array.isArray(prev) ? prev : [];
      list.unshift({ at: new Date(now()).toISOString(), ...entry });
      await kvs.set('baton:audit', list.slice(0, 50));
    } catch { /* best-effort */ }
  }

  async function getExceptions(projectKey) {
    try {
      const rec = kvs ? await kvs.get(`baton:exceptions:${projectKey || 'sample'}`) : null;
      return rec && typeof rec === 'object' && !Array.isArray(rec) ? rec : {};
    } catch {
      return {};
    }
  }

  async function getRecentActions() {
    try {
      const rec = kvs ? await kvs.get('baton:audit') : null;
      return Array.isArray(rec) ? rec : [];
    } catch {
      return [];
    }
  }

  async function getAvailabilityMap() {
    try {
      const rec = kvs ? await kvs.get('baton:availability') : null;
      return rec && typeof rec === 'object' && !Array.isArray(rec) ? rec : {};
    } catch {
      return {};
    }
  }

  // Outcome regression tracking (cycle 34): diff verdicts vs last sweep.
  async function recordOutcomeTransitions(projectKey, outcomes) {
    if (!kvs || !outcomes?.length) return [];
    try {
      const mapKey = `baton:outcomes:${projectKey}`;
      const eventsKey = `baton:outcomeEvents:${projectKey}`;
      const prevMap = (await kvs.get(mapKey)) || {};
      const prevEvents = (await kvs.get(eventsKey)) || [];
      const events = Array.isArray(prevEvents) ? [...prevEvents] : [];
      const nextMap = { ...prevMap };
      const at = new Date(now()).toISOString();
      for (const o of outcomes) {
        const prev = prevMap[o.bugKey];
        if (prev && prev.verdict !== o.verdict) {
          events.push({ at, bugKey: o.bugKey, from: prev.verdict, to: o.verdict });
        }
        nextMap[o.bugKey] = { verdict: o.verdict, version: o.version || null, at };
      }
      await kvs.set(mapKey, nextMap);
      await kvs.set(eventsKey, events.slice(-50));
      return events.slice(-50);
    } catch {
      return [];
    }
  }

  async function getEffect(key) {
    try { return kvs ? await kvs.get(key) : null; } catch { return null; }
  }

  async function setEffect(key, value) {
    try { if (kvs) await kvs.set(key, value); } catch { /* best-effort */ }
  }

  async function loadWorkspace(projectKey) {
    if (!projectKey || projectKey === 'sample') {
      const ws = getSampleWorkspace();
      const staleDays = await getStaleDays('sample');
      const availMap = await getAvailabilityMap();
      return { ...analyze(ws.requests.concat(ws.bugs), ws.links, new Date(now()).toISOString(), staleDays, availMap), source: 'sample', staleDays, availability: availMap };
    }

    // 1) LIVE permission check first — never serve cache (or settings) to a
    // user who lost access. Settings/cache KVS reads happen only after this.
    await jiraClient.getProject(projectKey);
    const staleDays = await getStaleDays(projectKey);
    const availMap = await getAvailabilityMap();

    // 2) KVS cache (normalized items only; comment bodies are never stored).
    const cacheKey = `converge:issues:${projectKey}`;
    const cached = kvs ? await kvs.get(cacheKey) : null;
    if (cached && now() - cached.at < CACHE_TTL_MS) {
      return { ...analyze(cached.items, [], new Date(now()).toISOString(), staleDays, availMap), source: 'live-cache', staleDays, availability: availMap };
    }

    // 3) Fresh fetch, then cache the normalized items.
    const items = await jiraClient.searchProjectIssues(projectKey);
    if (kvs) await kvs.set(cacheKey, { at: now(), items });
    return { ...analyze(items, [], new Date(now()).toISOString(), staleDays, availMap), source: 'live', staleDays, availability: availMap };
  }

  return {
    async getDashboard(projectKey, accountId) {
      const loaded = await loadWorkspace(projectKey);
      const { clusters, packets, source, coverage, staleDays, availability, outcomes } = loaded;
      const twg =
        source === 'sample'
          ? { twgStatus: null, viewerTeams: [] }
          : await enrichWithTeams(accountId);
      // Daily-sweep record (written by the scheduled trigger under app
      // context; reached here only after loadWorkspace permission-checked
      // the project as this user). Keys only — never issue text.
      let sweep = null;
      if (source !== 'sample' && kvs) {
        try {
          const rec = await kvs.get(`baton:sweep:${projectKey}`);
          if (rec?.at) {
            let trend = [];
            try {
              const hist = await kvs.get(`baton:sweepHistory:${projectKey}`);
              if (Array.isArray(hist)) trend = hist.map((h) => h.staleCount);
            } catch { /* trend is advisory */ }
            sweep = {
              at: new Date(rec.at).toISOString(),
              staleCount: (rec.staleClusters || []).length,
              trend,
            };
          }
        } catch { /* sweep is advisory; dashboard works without it */ }
      }
      let outcomeEvents = [];
      if (source !== 'sample' && kvs) {
        try {
          const ev = await kvs.get(`baton:outcomeEvents:${projectKey}`);
          if (Array.isArray(ev)) outcomeEvents = ev;
        } catch { /* advisory */ }
      }
      return {
        clusters,
        packets,
        source,
        generatedAt: new Date(now()).toISOString(),
        coverage,
        outcomes: outcomes || [],
        outcomeEvents,
        recentActions: await getRecentActions(),
        staleDays: staleDays ?? 14,
        agentWrites: await getAgentWrites(projectKey),
        exceptions: await getExceptions(projectKey),
        availability: availability || {},
        sweep,
        ...twg,
      };
    },

    async getIssuePanel(issueKey) {
      const projectKey = String(issueKey || '').split('-')[0] || 'sample';
      const ws = projectKey === 'SUP' || projectKey === 'ENG' || !issueKey
        ? getSampleWorkspace()
        : null;
      const data = ws
        ? { ...analyze(ws.requests.concat(ws.bugs), ws.links, new Date(now()).toISOString(), await getStaleDays(projectKey), await getAvailabilityMap()), source: 'sample' }
        : await loadWorkspace(projectKey);
      const cluster =
        data.clusters.find((c) => c.requestKeys.includes(issueKey)) ||
        data.clusters.find((c) => c.matchedBugKey === issueKey) ||
        null;
      return {
        source: data.source,
        cluster,
        packet: cluster ? data.packets[cluster.id] : null,
        outcomes: data.outcomes || [],
      };
    },

    /**
     * Write-back escalation. Sample mode performs NO writes (safe for judges
     * to click). Live mode creates/links + comments; callers must have shown
     * a confirmation UI first (prompt-injection hygiene, spec constraints).
     */
    async escalate({ requestKey, bugKey, projectKey, actor }) {
      const ws = getSampleWorkspace();
      const inSample =
        !projectKey || projectKey === 'sample' || ws.requests.some((r) => r.key === requestKey);
      if (!(await getAgentWrites(projectKey))) {
        return { blocked: true, reason: 'agent-writes-disabled', sample: inSample, bugKey: bugKey || null, linkedRequests: [], commentIds: [] };
      }
      if (inSample) {
        const linkedRequests = ws.requests
          .filter((r) => r.area === 'checkout')
          .map((r) => r.key);
        const effectKey = `baton:effect:escalate:${bugKey || 'ENG-214'}:${[...linkedRequests].sort().join(',')}`;
        if (await getEffect(effectKey)) {
          return { sample: true, alreadyApplied: true, bugKey: bugKey || 'ENG-214', linkedRequests, commentIds: [] };
        }
        await setEffect(effectKey, { at: new Date(now()).toISOString(), actor: actor || 'unknown' });
        await recordAudit({
          action: 'escalate',
          issueKeys: linkedRequests,
          bugKey: bugKey || 'ENG-214',
          actor: actor || 'unknown',
          sample: true,
        });
        return {
          sample: true,
          bugKey: bugKey || 'ENG-214',
          linkedRequests,
          commentIds: [],
        };
      }

      const { clusters, packets } = await loadWorkspace(projectKey);
      const cluster = clusters.find((c) => c.requestKeys.includes(requestKey));
      if (!cluster) throw new Error(`No cluster contains request ${requestKey}`);
      const packet = packets[cluster.id];

      let targetBugKey = bugKey || cluster.matchedBugKey;
      if (!targetBugKey) {
        targetBugKey = await jiraClient.createIssue({
          projectKey,
          summary: `Escalated: ${packet.symptom || cluster.requestKeys[0]}`,
          description:
            `Converge evidence packet for ${cluster.requestKeys.join(', ')}:\n` +
            packet.chain.map((h) => `${h.from} -> ${h.to} (${h.evidence})`).join('\n'),
        });
      }

      const effectKey = `baton:effect:escalate:${targetBugKey}:${[...cluster.requestKeys].sort().join(',')}`;
      if (await getEffect(effectKey)) {
        return { sample: false, alreadyApplied: true, bugKey: targetBugKey, linkedRequests: cluster.requestKeys, commentIds: [] };
      }

      const commentIds = [];
      for (const key of cluster.requestKeys) {
        if (key !== targetBugKey) {
          await jiraClient.linkIssues(targetBugKey, key).catch(() => {});
        }
        const res = await jiraClient.addComment(
          key,
          `Linked to ${targetBugKey} as the same underlying issue (${cluster.requestKeys.length} reports, orgs: ${cluster.orgs.join(', ') || 'n/a'}).`,
        );
        if (res?.id) commentIds.push(res.id);
      }
      await setEffect(effectKey, { at: new Date(now()).toISOString(), actor: actor || 'unknown' });
      await recordAudit({
        action: 'escalate',
        issueKeys: cluster.requestKeys,
        bugKey: targetBugKey,
        actor: actor || 'unknown',
        sample: false,
      });
      return { sample: false, bugKey: targetBugKey, linkedRequests: cluster.requestKeys, commentIds };
    },

    /**
     * Nudge the assignee of a stale cluster (Context Radar concept, our
     * implementation). Rate-limited: at most one nudge per issue per 7 days,
     * tracked in KVS. Caller must have obtained explicit human confirmation
     * (UI confirm step / agent `confirmed=true`), same rule as escalate.
     */
    async nudge({ issueKey, projectKey, actor }) {
      const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
      const ws = getSampleWorkspace();
      const inSample =
        !projectKey ||
        projectKey === 'sample' ||
        ws.requests.some((r) => r.key === issueKey) ||
        ws.bugs.some((b) => b.key === issueKey);

      if (!(await getAgentWrites(projectKey))) {
        return { blocked: true, reason: 'agent-writes-disabled', sample: inSample, nudged: false, issueKey };
      }
      const cooldownKey = `baton:nudge:${issueKey}`;
      // Cooldown is best-effort: a KVS failure must never block a legitimate
      // nudge (degrade to no-record rather than throw).
      let last = null;
      try { last = kvs ? await kvs.get(cooldownKey) : null; } catch { last = null; }
      const remember = async () => {
        try { if (kvs) await kvs.set(cooldownKey, { at: now() }); } catch { /* best-effort */ }
      };
      if (last && now() - last.at < COOLDOWN_MS) {
        return {
          sample: inSample,
          nudged: false,
          reason: 'cooldown',
          issueKey,
          nextAllowedAt: new Date(last.at + COOLDOWN_MS).toISOString(),
        };
      }

      if (inSample) {
        await remember();
        await recordAudit({ action: 'nudge', issueKeys: [issueKey], actor: actor || 'unknown', sample: true });
        return { sample: true, nudged: true, issueKey, cooldownDays: 7 };
      }

      const key = projectKey || String(issueKey).split('-')[0];
      await jiraClient.getProject(key);
      const res = await jiraClient.addComment(
        issueKey,
        'Baton nudge: this escalation has been quiet for over two weeks — still blocked? ' +
          'A short status update helps everyone waiting on it.',
      );
      await remember();
      await recordAudit({ action: 'nudge', issueKeys: [issueKey], actor: actor || 'unknown', sample: false });
      return { sample: false, nudged: true, issueKey, commentId: res?.id || null };
    },

    /**
     * Daily staleness sweep (scheduled trigger, APP context — no user).
     * Scans up to `maxProjects` projects, recomputes clusters with the same
     * engine, and stores a keys-only stale record per project in KVS for
     * the dashboard to surface. Per-project failures never abort the sweep;
     * duplicate invocations just overwrite.
     */
    async runStalenessSweep(maxProjects = 5) {
      const projects = await jiraClient.listProjects();
      let scanned = 0;
      let staleTotal = 0;
      for (const p of (projects || []).slice(0, maxProjects)) {
        try {
          const { clusters, outcomes } = await loadWorkspace(p.key);
          const staleClusters = clusters
            .filter((c) => c.signals.some((s) => s.type === 'stale-cluster'))
            .map((c) => ({
              id: c.id,
              requestKeys: c.requestKeys,
              matchedBugKey: c.matchedBugKey,
            }));
          scanned += 1;
          staleTotal += staleClusters.length;
          try {
            if (kvs) {
              await kvs.set(`baton:sweep:${p.key}`, { at: now(), staleClusters });
              // Trend history (cycle 14): append-only, capped at last 7 runs.
              const hKey = `baton:sweepHistory:${p.key}`;
              const prev = (await kvs.get(hKey)) || [];
              const hist = (Array.isArray(prev) ? prev : [])
                .concat({ at: now(), staleCount: staleClusters.length })
                .slice(-7);
              await kvs.set(hKey, hist);
              await recordOutcomeTransitions(p.key, outcomes);
            }
          } catch { /* best-effort storage */ }
        } catch { /* per-project failure never aborts the sweep */ }
      }
      return { at: new Date(now()).toISOString(), projectsScanned: scanned, staleTotal };
    },

    async setStaleThreshold(projectKey, days) {
      if (![7, 14, 30].includes(days)) {
        throw new Error(`staleDays must be one of 7, 14, 30 (got ${days})`);
      }
      const key = projectKey || 'sample';
      if (key !== 'sample') await jiraClient.getProject(key);
      try {
        if (kvs) {
          const rec = await getSettingsRecord(key);
          await kvs.set(`baton:settings:${key}`, { ...rec, staleDays: days, at: now() });
        }
      } catch { /* best-effort persistence */ }
      return { projectKey: key, staleDays: days };
    },

    async setAgentWrites(projectKey, enabled) {
      if (typeof enabled !== 'boolean') throw new Error('enabled must be a boolean');
      const key = projectKey || 'sample';
      if (key !== 'sample') await jiraClient.getProject(key);
      try {
        if (kvs) {
          const rec = await getSettingsRecord(key);
          await kvs.set(`baton:settings:${key}`, { ...rec, agentWrites: enabled, at: now() });
        }
      } catch { /* best-effort persistence */ }
      return { projectKey: key, agentWrites: enabled };
    },

    async setOutcomeException(projectKey, bugKey, until, actor) {
      if (!bugKey) throw new Error('bugKey required');
      const key = projectKey || 'sample';
      if (key !== 'sample') await jiraClient.getProject(key);
      const map = await getExceptions(key);
      if (until === null || until === undefined || until === '') {
        delete map[bugKey];
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || Number.isNaN(Date.parse(until))) {
          throw new Error(`until must be YYYY-MM-DD or null (got ${until})`);
        }
        map[bugKey] = { until, actor: actor || 'unknown', at: new Date(now()).toISOString() };
      }
      try {
        if (kvs) await kvs.set(`baton:exceptions:${key}`, map);
      } catch { /* best-effort persistence */ }
      return { projectKey: key, bugKey, exception: map[bugKey] || null };
    },

    /**
     * Self-only availability (cycle 13). accountId MUST come from trusted
     * invocation context (resolver/action), never from user payload fields
     * other than the date itself. until=null/'' clears.
     */
    async setMyAvailability(accountId, until) {
      if (!accountId) throw new Error('accountId required (from trusted context)');
      const map = await getAvailabilityMap();
      if (until === null || until === undefined || until === '') {
        delete map[accountId];
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || Number.isNaN(Date.parse(until))) {
          throw new Error(`until must be YYYY-MM-DD or null (got ${until})`);
        }
        map[accountId] = until;
      }
      try {
        if (kvs) await kvs.set('baton:availability', map);
      } catch { /* best-effort persistence */ }
      return { accountId, awayUntil: map[accountId] || null };
    },
  };
}
