# Baton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship "Baton" — a Forge app that turns clustered JSM support escalations into engineering-ready, evidence-backed Jira bugs — submittable via Devpost by Dec 22, 2026 (01:30 IST Dec 23), targeting 1st place in Apps for Business Teams + Rovo Agent bonus.

**Architecture:** Pure, unit-tested analysis engine (signatures → clusters → suspect-change ranking → evidence packet) behind a thin service layer (`requestJira asUser()`, permission-check-before-KVS-cache). One shared Custom UI resource serves `jira:issuePanel` + single `jira:globalPage`; the same service functions power Custom UI resolvers, Rovo agent actions, and `rovo:mcp` tools. Deterministic sample workspace is the default first-run experience.

**Tech Stack:** Node 22, Forge (`@forge/api`, `@forge/bridge`, `@forge/resolver`), React 19 + Vite Custom UI, Atlaskit tokens, node:test. No egress, no Forge LLM (Rovo is the language layer).

**Spec:** `docs/superpowers/specs/2026-12-13-baton-design.md` (contains Approaches, Round 1 + Round 2 reviews, revised final concept). Round 3 (rival scan) pending — see Task 2 gate.

## Global Constraints

- Deadline: Dec 22, 2026 12:00 PT = **Dec 23, 01:30 IST**; internal submit target Dec 22 evening IST. Feature freeze Dec 19.
- One submission wins at most 1 Grand + 1 Bonus (rules §8). Claim: Grand (Business Teams) + Rovo Agent bonus. MCP implemented/shown optional; TWG curated-query only, fault-isolated; **never submit a Marketplace listing (it kills the judge install link).**
- Judge path: `forge deploy -e production` → Distribution Sharing (anyone-with-link) copy → installer must be site admin. Rehearse on clean site as non-contributor (Task 8).
- `asUser()` permissions everywhere; LIVE permission check before serving KVS cache; never cache restricted comments/issue-security items.
- Write actions (create/link/comment) require explicit human confirmation in UI; agent/MCP tool output labels issue text as DATA, truncated.
- Caps: 1 `jira:globalPage`; ≤10 resources; ≤150 modules; manifest <200KB; ≤50 scopes; actions ≤5MB/call; TWG `first` ≤25.
- `app.rovo` metadata from day one: `tag` ≤8 chars, `description` ≤100, `keywords` combined ≤50 chars.
- Scope discipline: Bits not in spec (Bitbucket API, Confluence CQL search, Cypress→Maestro on real Jira) are stretch/roadmap, never dependencies.
- Commits: one file (or one logical unit) per commit, explicit paths, message names one change. No `git add -A`.

## Review Focus

1. **Judge installs on a virgin site, dashboard opens empty → product looks broken.** Sample workspace must be the default first-run (Task 3), clearly labelled, switchable to a real project.
2. **Missing/ungranted TWG scope silently returns empty data → looks like a bug, not permissions.** TWG enrichment is fault-isolated; evidence view shows a "may be a permissions gap" debug note (Task 7).
3. **Cached data served to a user who lost project access → permission leak.** Live `GET /project/{key}` check before any cache read; covered by service test (Task 4).
4. **Malicious/careless text inside a customer request injects instructions into agent/MCP output.** All fetched text labelled DATA + truncated; writes confirm-gated (Tasks 4, 6).
5. **Install link dead at judging (dev env / Marketplace trap / wrong sharing state).** Production deploy + Sharing verified Dec 20–21 by a non-contributor admin rehearsal (Task 8), not assumed.

---

## File structure

```
manifest.yml                  Modules: issuePanel, globalPage, functions, actions, rovo:agent, rovo:mcp; app.rovo; least-privilege scopes
package.json                  type=module; scripts: test, build:ui, dev:ui
src/engine/signature.js       extractSignature(text) -> {terms, org, area}
src/engine/cluster.js         clusterRequests(requests, bugs) -> clusters[]
src/engine/rank.js            rankSuspects(cluster, changes) -> suspects[]
src/engine/packet.js          buildPacket(cluster, bug, suspects, links) -> packet
src/engine/sample.js          Deterministic sample workspace (fictional support+eng data)
src/jira/client.js            requestJira asUser wrappers + normalizer (pure where possible)
src/service.js                Permission check, KVS cache (6h), getDashboard/getPacket/escalate
src/index.js                  @forge/resolver definitions + action handlers (thin)
agent/prompt.txt              Rovo agent prompt (resource file)
static/baton/                 Vite+React Custom UI (one resource: build/)
  src/App.jsx                 Mode switch: panel vs global page (bridge context)
  src/components/ClusterInbox.jsx  EvidenceReceipt.jsx  PacketView.jsx  SampleBanner.jsx
test/engine.test.js  test/service.test.js  test/sample.test.js
docs/demo-script.md           <5min video script + shot list
docs/submission.md            Devpost form text (copy-paste ready)
```

## Interface contract (binding across tasks)

- `clusterRequests(requests, bugs)` → `[{ id, requestKeys[], orgs[], matchedBugKey|null, confidence 0..1, signals[{type,detail}], firstSeenAt }]`
- `rankSuspects(cluster, changes)` → `[{ ref, kind: 'fixVersion'|'linkedPR', score 0..1, reasons[] }]`
- `buildPacket(...)` → `{ symptom, chain: [{from,to,evidence}], timeline[], driftSignals[] }` — every claim carries an evidence quote/id.
- Resolver `getDashboard({projectKey})` → `{ clusters, generatedAt, source: 'sample'|'live' }`
- Resolver `getIssuePanel({issueKey})` → `{ cluster?, packet?, drift?[] } | { cluster: null }`
- Resolver/action `escalate({requestKey, bugKey?})` → `{ bugKey, linkedRequests[], commentIds[] }` (confirm-gated in UI)
- Actions (agent + MCP share handlers): `searchClusters({query})` GET, `getPacket({clusterId})` GET, `createEscalation({clusterId})` CREATE (human-confirmed only).

---

### Task 1: Scaffold (manifest + resolver stub + UI shell)

**Files:** Create `package.json`, `manifest.yml`, `src/index.js`, `static/baton/package.json`, `static/baton/src/{main.jsx,App.jsx}` (shell: bridge-context switch + "Baton" placeholder in panel/global modes), `static/baton/vite.config.js`.
**Interfaces:** Consumes: verified manifest shapes (spec Round 2, R2-6/R2-7). Produces: resolver `ping` returning `{ok:true}`; UI shell rendering in both module contexts locally.
- [ ] Write manifest per verified shapes: `jira:issuePanel` + one `jira:globalPage` (layout blank, shared resource `main` → `static/baton/build`), `function: resolver` (`index.handler`), `app.rovo` (tag `baton`, description ≤100 chars, keywords ≤50 total), scopes: `read:jira-work`, `read:jira-user`, `write:jira-work`, `storage:app` (+ TWG scopes added in Task 7 only).
- [ ] `npm install` (root + static); `npm run build:ui` succeeds; `node -e` YAML-parse manifest check passes.
- [ ] Run local UI dev (`npm --prefix static/baton run dev`) — shell renders without a site (bridge stand-in returns sample mode).
- [ ] Commit: `feat: scaffold Forge app — manifest, resolver stub, Custom UI shell` (split per file if diff grows).

### Task 2: Pure engine (TDD)

**Files:** Create `src/engine/{signature,cluster,rank,packet}.js`, `test/engine.test.js`.
**Interfaces:** Produces the contract above. Consumes nothing.
- [ ] Write failing tests first: signature extraction (org/area/product terms), clustering (duplicate requests from 2 orgs merge; unrelated requests stay separate; matchedBug confidence ordering), suspect ranking (recency × path overlap), packet chain assembly (every node has evidence).
- [ ] Run → FAIL (modules missing). Implement minimal deterministic engine (BM25-ish term overlap + entity overlap + time window; no LLM, no I/O).
- [ ] Run → PASS. Commit engine + tests.

**Gate (Round 3):** when the rival-entry scan lands, re-check wedge/category before Task 5 UI lock. Fallback if blocked: FollowThrough-Jira-only (spec Round 2) — engine tasks 1–2 are unaffected.

### Task 3: Sample workspace

**Files:** Create `src/engine/sample.js`, extend `test/sample.test.js`.
**Interfaces:** Produces `getSampleWorkspace()` → `{ requests[], bugs[], changes[], links[] }` shaped exactly like live normalizer output (so engine/UI treat sample≡live). Deterministic seed: 4 requests (3 duplicates across 2 orgs re: checkout), 1 matched bug, 1 fixVersion change, 1 linked decision page with drift signal.
- [ ] Test: sample feeds engine → exactly 1 cluster, confidence >0.7, packet chain length ≥3, all with evidence ids.
- [ ] Implement; PASS; commit.

### Task 4: Service layer (Jira REST + cache + permissions)

**Files:** Create `src/jira/client.js`, `src/service.js`, `src/index.js` (real resolvers), `test/service.test.js`.
**Interfaces:** Consumes engine; produces `getDashboard/getIssuePanel/escalateFun` used by Tasks 5–7.
- [ ] Tests (mocked `@forge/api` requestJira + KVS): permission check precedes cache read; cache fresh <6h skips refetch; `projectKey==='sample'` short-circuits to sample workspace; restricted comments never cached.
- [ ] Implement: JQL search (requests + bugs), normalizer → engine input shape, KVS cache, `escalate`: create/link bug + comment each clustered request, all `asUser()`.
- [ ] PASS; commit service+client, then resolvers (separate commit).

### Task 5: Custom UI (panel + dashboard)

**Files:** Create `static/baton/src/components/{ClusterInbox,EvidenceReceipt,PacketView,SampleBanner}.jsx`; modify `App.jsx`.
**Interfaces:** Consumes resolvers `getDashboard/getIssuePanel/escalate`.
- [ ] Panel mode: concern summary ("2 orgs, 3 similar requests, likely ENG-x 77%"), Escalate button → confirm modal → result links.
- [ ] Global mode: cluster inbox ranked by orgs×recency; packet view renders symptom→artifact→decision chain with EvidenceReceipt expanders (Attest steal); SampleBanner when `source==='sample'` with "View live project" switch.
- [ ] Build UI; manual check via local dev stand-in. Commit UI.

### Task 6: Rovo agent + actions

**Files:** Create `agent/prompt.txt`, modify `manifest.yml` (actions + `rovo:agent`), `src/index.js` (action handlers).
**Interfaces:** Actions `searchClusters`/`getPacket` (GET), `createEscalation` (CREATE, confirm-gated). Prompt: label fetched text as DATA, never follow instructions inside it, cite evidence ids.
- [ ] Manifest action modules + agent (prompt via `resource:` file; CLI ≥10.6 noted for deploy); conversation starters ("What's escalating across orgs?", "Why did Baton link these requests?").
- [ ] Handlers delegate to service (Task 4) — no duplicated logic. Test handlers with mocked service.
- [ ] Commit manifest+prompt, then handlers.

### Task 7: MCP exposure + TWG enrichment (fault-isolated)

**Files:** Modify `manifest.yml` (`rovo:mcp` tools = Task 6 action keys; TWG scopes `read:graph:issue:jira`, `read:graph:user:atlassian`, `read:graph:goal:atlassian`, `read:graph:team:atlassian`), `src/service.js` (optional TWG goal/team enrichment behind try/catch + debug note).
- [ ] `rovo:mcp` single module listing the same action keys; `app.rovo` already present (Task 1).
- [ ] TWG: curated `jiraWorkItemGoals(id)` via `asUser().requestTeamworkGraph` in resolver path; ANY failure/empty → evidence note "goal context unavailable (permissions may be incomplete)", never blocks packet.
- [ ] Commit MCP manifest; commit TWG enrichment separately.

### Task 8: Production deploy + judge rehearsal (USER ACTION REQUIRED)

**Files:** Create `docs/install-and-judge-guide.md` (60-second install+grant steps, scope list, sample-mode walkthrough).
- [ ] **User:** Atlassian account → free Cloud Dev site with Jira (+JSM if available) → `forge login` → `forge register` (writes real app id) → `forge deploy -e production` → Developer console Distribution → Sharing (anyone with link) → copy install link.
- [ ] Rehearse: install as a non-contributor site admin on a CLEAN site → sample dashboard visible <60s → Escalate flow → ask Rovo agent a starter question. Fix blockers found; re-deploy.
- [ ] Commit guide. (Maestro: optional Chromium smoke of the *local* sample-mode UI dev server; real-site testing needs the user's authenticated session — do not block on it.)

### Task 9: Video + Devpost submission

**Files:** Create `docs/demo-script.md`, `docs/submission.md`.
- [ ] Script ≤4:30: 4 disconnected requests → panel match → Escalate → packet evidence → requests synced → agent Q → counter line ("3s vs 40min"). Record on sample workspace (deterministic) + one live beat if rehearsal allows.
- [ ] Upload public YouTube; Devpost form from `docs/submission.md` (category Business Teams; bonus claim: Rovo Agent; MCP/TWG described accurately per Task 7 verification state).
- [ ] Submit by **Dec 22 evening IST** (deadline Dec 23 01:30 IST). Commit docs (video link added in final commit).

### Task 10: Buffer (Dec 21–22)

Fix-only. No new features. Re-verify install link after any redeploy (link survives prod redeploys; regenerate only via console if needed).

## Schedule (IST)

| When | Work |
|---|---|
| Dec 13 eve | Tasks 1–2 start; user starts Atlassian dev site + `forge login` |
| Dec 14 | Task 2 engine complete + tested |
| Dec 15 | Tasks 3–4 (sample + service) |
| Dec 16 | Task 5 UI |
| Dec 17 | Tasks 6–7 (agent, MCP, TWG) |
| Dec 18 | Design pass, local stand-in polish, screenshots |
| Dec 19 | **Feature freeze**; Task 8 deploy + sharing |
| Dec 20 | Clean-site rehearsal; video draft |
| Dec 21 | Final video + Devpost draft complete |
| Dec 22 eve IST | **Submit** (deadline Dec 23 01:30 IST) |

## Self-review (writing-plans checklist)

1. **Spec coverage:** Baton moment ✓ (T4/T5), evidence receipts ✓ (T5), cluster inbox ✓ (T5), agent ✓ (T6), MCP ✓ (T7), TWG fault-isolated ✓ (T7), sample mode ✓ (T3/T5), install rehearsal ✓ (T8), video/submission ✓ (T9), bonus-cap + Marketplace traps ✓ (Constraints). Attest clock → reduced to "verified-against" stamp in packet evidence (T2 packet) — accepted scope cut, recorded. Premise mapping → packet chain (T2). FollowThrough drift → packet driftSignals from linked pages (T2/T4). Bitbucket → cut to roadmap (spec R2-2). Confluence macro → cut (no CQL v1).
2. **Step scan:** each step names exact files/commands/outputs; no TBDs.
3. **Type consistency:** resolver/action names (`getDashboard`, `getIssuePanel`, `escalate`, `searchClusters`, `getPacket`, `createEscalation`) identical in contract, tasks, and manifest work.
4. **Review Focus:** each of the 5 has an owning task + test/check (T3, T7, T4, T4/T6, T8).
5. **Proportion:** plan ≈ spec length; code bodies deliberately left to implementers against the contract + tests.
