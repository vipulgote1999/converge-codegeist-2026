# FollowThrough — Design Doc (Codegeist 2026)

**Working title:** FollowThrough — *decisions written in Confluence, work
tracked in Jira, one truth.*
**Category:** Apps for Business Teams (primary). **Deadline:** Dec 22, 2026
12:00pm PT / Dec 23 01:30 IST. **Team context:** solo/small team, ~9 days.

Per brainstorming skill: approaches first, then the picked design, then
reviews. The user pre-approved this flow (3 approaches → synthesize → review
rounds → final plan → implement) and explicitly instructed not to stop for
check-ins, so approach selection is recorded here as a ruling, open to
correction in Review Round 2 when independent subagent approaches land.

## The three approaches considered

### A. Decision Drift Detector — "the meeting said X, the tickets say Y"

Cross-reference **decisions stated in Confluence** (meeting notes, decision
pages) and Jira comments against **actual Jira work**. Drift types:
(1) decision with no ticket, (2) action item with no owner/due date,
(3) ticket state contradicting a later recorded decision,
(4) decision superseded silently (newer page/comment reverses it, old one
still cited). Output: drift list with *evidence quotes* side-by-side,
one-click "create ticket / assign owner". Surfaces: Jira global page
(dashboard), Confluence decision page (macro/panel), Jira issue panel badge.
Agent answers "what did we decide about pricing and did it ship?" and acts
only after confirmation. MCP tools expose the same checks to external agents.

### B. Stale Context Radar — "this doc no longer describes reality"

Score **knowledge decay** for Confluence pages/runbooks linked from Jira:
age since last edit, linked issues closed/changed since, owner inactive,
page cited by issues whose state moved on. Dashboard ranks decaying context;
issue panel warns "context may be stale" with reasons. Doc-centric, not
decision-centric. Strong engineering story, weaker human story: "your docs
are old" is a chore, not a moment.

### C. Ship-Readiness Gate — "READY / NOT READY, with receipts"

On an epic/release, a verdict panel aggregating: open blockers, linked
Bitbucket PRs not merged, unresolved decision comments, Teamwork Graph goal
linkage. One click posts a readiness summary to the Confluence release page.
Great demo, but Bitbucket Cloud API auth from Forge (egress allowlist,
credentials) is the highest-risk integration in the set, and scope is the
largest. In 9 days this is where schedules go to die.

### Evaluation vs judging criteria (1–5, controller scoring, Round 1)

| Criterion (20% each) | A: Drift | B: Stale Radar | C: Ship Gate |
|---|---|---|---|
| Technological Implementation | 4 — cross-product matching engine, deterministic extraction, fully testable pure core | 4 — link-graph + decay scoring, testable | 3 — Bitbucket auth risk can strand the demo |
| Design | 5 — evidence side-by-side is a story judges follow in 30s | 3 — another ranked table | 4 — verdict widget is clear |
| Potential Impact | 5 — every team loses work in meeting notes; business-team pain is real and specific | 3 — "docs rot" is real but chronic, not urgent | 4 — release-day pain is real, narrow audience |
| Innovation | 5 — decision↔work consistency is unoccupied (Keystone = people risk; no incumbent found for decision drift) | 3 — freshness scores exist in niche tools | 3 — release dashboards are a crowded genre |
| Presentation (video) | 5 — 3 beats: notes → drift found → ticket created live | 3 — list + percentages, flat arc | 4 — verdict flips NOT READY→READY, nice arc, risky setup |
| **9-day delivery risk** | **Medium** (Confluence-in-Forge scoping must be verified; Jira-only fallback exists) | Low–Med | **High** (Bitbucket) |

## Picked design (synthesis, Round 1)

**Build A, steal the best mechanism from B and C, cut the rest:**

- **Core (A):** Decision-drift detection over Confluence decision/meeting
  pages + Jira issues/comments. Deterministic extraction rules (Decision
  headings, "Decided:" lines, checkbox action items with @owner) — every
  finding carries the exact quote as evidence and a confidence label. No
  LLM required for the core; Rovo agent *explains* findings, it does not
  invent them.
- **From B:** staleness as a *drift signal*, not a product — a decision whose
  linked ticket closed as won't-do, or an owner inactive >90d, escalates
  severity with the reason shown.
- **From C:** the verdict pattern as *one widget*: issue panel shows
  "FollowThrough: 2 decisions not yet reflected in work" with links — no
  Bitbucket, no release gate in v1. Bitbucket/PR signals → roadmap slide.
- **Surfaces (minimum shippable set):** (1) Jira global page dashboard
  (sample workspace first-run), (2) Jira issue panel, (3) Rovo agent +
  actions (read drift; create-ticket/assign-owner only after confirmation),
  (4) same actions exposed via `rovo:mcp`. Confluence macro on decision
  pages = stretch, only if the module/scope path verifies cleanly.
- **Teamwork Graph:** one curated-query read (issue owner → team/goal
  context in the evidence view), fault-isolated behind a fallback. Claimed
  as bonus **only** if verified working on our dev site; otherwise dropped
  from the submission claim without harming the core.
- **Bonus strategy (rules cap: 1 Grand + 1 Bonus):** target Grand Prize in
  Business Teams; claim exactly one bonus at submission — MCP if the
  admin-enable flow verifies, else Rovo Agent. Marketplace = submit-for-
  listing ticket only if days remain after rehearsal; never on critical path.
- **Sample workspace:** deterministic fictional launch team (meeting notes +
  tickets + seeded drift), clearly labelled "Sample data", one click to
  switch to a real Jira project / Confluence space. This is the single most
  important judge-experience feature.

### Goals / non-goals / anti-goals

- Goals: a judge installs → opens dashboard → sees sample drift with
  evidence in <60s → creates a real ticket from a finding → asks the Rovo
  agent about it. All without configuring anything.
- Non-goals (v1): Bitbucket signals, scheduled digests, trend tracking,
  Marketplace listing, multi-project portfolio views, AI free-text decision
  extraction.
- Anti-goals: a generic AI summarizer; a second Keystone; feature soup
  (every surface mediocre). If it doesn't serve the drift story, it's cut.

### Constraints (binding)

- Forge app; judges install via installation link on a fresh site.
- Video < 5 min, public YouTube; submission form complete by Dec 22 PT.
- Runs-on-Atlassian posture: no egress, no secrets in repo, `asUser()`
  permissions everywhere, least-privilege scopes, cache only after live
  permission check (patterns proven by Keystone; implemented by us).
- Write actions (create ticket, assign) require explicit human confirmation;
  agent/MCP output labels Jira/Confluence text as data (prompt-injection
  hygiene).
- **Ruling (budget):** deadline risk outranks feature completeness — every
  task after Task 3 must leave the app installable and demoable.

## Review Round 1 (controller self-review, 2026-12-13)

| # | Finding | Severity | Resolution in this design |
|---|---|---|---|
| R1-1 | A+B+C hybrid as originally wanted = 3 products in 9 days; violates winners' "keep it simple" evidence | Critical | A is the product; B becomes one signal, C one widget. Bitbucket cut. |
| R1-2 | Chasing all 4 bonuses wastes days for max 1 payout (rules §8 cap) | High | Exactly one bonus claimed; MCP/agent share actions so marginal cost ≈ manifest only. |
| R1-3 | Live-data-only app shows empty states to judges on fresh sites | Critical | Sample workspace is a Task-2 deliverable, not polish. |
| R1-4 | Decision extraction quality (no LLM) may miss unstructured decisions | High | Deterministic rules + evidence quotes + confidence levels; agent explains, never fabricates. Misses are acceptable, false certainty is not. |
| R1-5 | Cross-product data (Confluence from a Jira-installed app) may be scoped out (`rovo:mcp` docs warn tools see only the installed product's workspace without multi-app config) | High | Verification subagent tasked; fallback = Jira-only decision sources (issue descriptions/comments) keeps v1 coherent. Surfaces gated on verification result. |
| R1-6 | Video/recording and install rehearsal typically get squeezed out | High | Day-7 freeze: recording + clean-site rehearsal scheduled *before* stretch work (see plan). |
| R1-7 | Name "FollowThrough" collision/trademark unverified | Low | Working title only; final name check before Devpost submission. |

## Review Round 2 (independent subagents, 2026-12-13)

Subagents (model `opencode-go/deepseek-v4.1-flash`): (a) independent
3-approaches generation, (b) Forge/TWG/agent/MCP verification against current
docs. (c) Rival-entry scan still pending → Round 3 will fold it in before
implementation lock. Round 2 findings:

### Adjudication: controller's FollowThrough vs subagent's Baton

| # | Finding | Effect on design |
|---|---|---|
| R2-1 | Subagent's independent #1 is **Baton** (support→engineering escalation bridge, Business Teams, 22/25): cluster duplicate customer requests, file/link an engineering-ready bug with evidence, sync status back. Its core runs on Jira/JSM REST — the exact proven pattern (Keystone) — while FollowThrough's core needs cross-product Confluence reads from a Jira-installed app, which the MCP/agent docs warn is scoped to the installed product's workspace without multi-product config. | **PIVOT: Baton becomes the core product.** FollowThrough survives as one evidence signal inside the packet (decision-drift: linked Confluence decision vs ticket state), sourced from links already on issues — no Confluence CQL search in v1. |
| R2-2 | Baton's Bitbucket suspect-deploy signal needs Bitbucket Cloud API auth from Forge — unverified and historically friction-heavy (Keystone lists Bitbucket as future work). | Bitbucket API taken OUT of the critical path. Deploy proxy = Jira fixVersion/release dates + PR links already attached to issues. Bitbucket REST = stretch only. |
| R2-3 | **Marketplace correction (supersedes brief):** listing review takes 5–10 business days *just to start*, AND apps submitted for listing **cannot be shared via installation link**. The Marketplace bonus is unreachable and actively harmful inside 9 days. | Marketplace bonus DROPPED entirely. Judges get the app via production deploy + Sharing install link. |
| R2-4 | TWG curated queries verified: `jiraWorkItemGoals(id)`, `atlassianUserInTeams(userId)`, `atlassianUserGoalsAndProjects(userId)`; Relay edges, `first` ≤ 25, ARI ids. Scopes are per-object (`read:graph:issue:jira`, `read:graph:user:atlassian`, `read:graph:goal:atlassian`…) and **missing scopes silently omit data**. Object type is `JiraWorkItem`, not `JiraIssue`. | TWG used via curated queries only, fault-isolated, with an evidence-view debug note. No persisted Cypher in v1. Total scopes < 50. |
| R2-5 | rovo:mcp external exposure is **disabled by default**; a site/org admin must enable tools per installation at Connected apps — judges doing this unprompted is unlikely. Rovo Studio custom agents can invoke tools without that toggle. `app.rovo` metadata (tag ≤8 chars, description ≤100, keywords ≤50 total) required from Jan 5, 2027. | Demo leads with UI + Rovo agent. MCP implemented (same actions, manifest-cheap) and shown in video as optional/admin-enabled. `app.rovo` added from day one. |
| R2-6 | Judge install mechanics verified: deploy to **production** env (dev/staging get title suffixes), Distribution → Sharing (anyone with link), installer must be site admin, products selected in sharing constrain install sites. | Plan includes a clean-site rehearsal as a non-contributor admin (Task 8) — scheduled Dec 21, not Dec 22. |
| R2-7 | Platform caps: 1 `jira:globalPage` per app, 10 resources, 150 modules, 200KB manifest; agent prompt via `resource:<key>;<path>` needs CLI ≥10.6.0; automation-triggered agents won't call CREATE/UPDATE/DELETE actions; 5MB/call action limit. | One shared Custom UI resource for panel+global page. Write actions invoked from UI/agent conversation with human confirmation, never from automation. |
| R2-8 | Subagent steals adopted: Attest's evidence-receipt UI (every claim expands to its proving artifact) + cluster inbox queue; Premise's requirement↔artifact mapping becomes packet's symptom→path→deploy→issue chain. | Built into Baton surfaces (Tasks 2, 5). |

### Revised final concept (supersedes "Picked design" above)

**Baton — support escalations that arrive engineering-ready.**
Category: **Apps for Business Teams** (support operations buyer; thinner pool
than Software Teams, per subagent category-arbitrage analysis).
Working name check still required before submission.

- **User moment:** JSM agent on request → issue panel shows "3 similar
  requests from 2 orgs; likely existing bug ENG-x (77%); suspect change:
  release 2.14 / PR #812 linked from ENG-x" → one-click **Escalate**:
  files/links the bug with an evidence packet, links the request cluster,
  posts status back to every clustered request when the bug moves.
- **Engine (pure, unit-tested):** signature extraction from request text →
  BM25 + entity/org overlap + temporal clustering against open requests and
  bugs → suspect-change ranking (path overlap × recency × baseline report
  rate) → packet builder (symptom→artifact→decision chain, incl. the
  FollowThrough drift signal from linked Confluence pages) → sync actions.
- **Surfaces:** `jira:issuePanel` (works on JSM requests and Jira bugs —
  one module, two audiences), one `jira:globalPage` cluster inbox,
  `rovo:agent` (+ actions) for "what's escalating across orgs?",
  `rovo:mcp` exposing the same actions. Sample workspace first-run.
- **Demo arc (3 min):** 4 requests nobody connected → Escalate → evidence
  packet → bug linked, requests synced → agent question answered →
  "time-to-link 3s vs 40min".
- **Bonus claim:** Rovo Agent (primary; visible without extra admin steps).
  MCP implemented and shown optional. TWG curated-query enrichment included
  only if verified on our site (fault-isolated). Marketplace: **dropped (R2-3)**.

### Round 3 (rival census, 2026-12-13) — incorporated

Full evidence: `research/competitive-census.md`. ~750 GitHub repos match
Codegeist 2026; Devpost gallery unpublished; 10,106 participants.

| # | Finding | Effect |
|---|---|---|
| R3-1 | Triage (42/500), ship gates (87), decision memory (28 — five repos literally named "Precedent") are saturated. Onboarding has 1 entry; Business Teams claimed by only 7/750. | Baton stays, positioned explicitly as a *write-back workflow, not a score/radar* (the crowded genre is score-then-list; Baton files, links, and syncs). Business Teams category choice is validated by census, not just theory. |
| R3-2 | Scan's recommended pivot (onboarding "truth brief" at first ticket, TWG-verified claims) targets the emptiest field but its proof obligation needs TWG decision/service-match coverage verified only for goals/teams (R2-4), plus Confluence/Bitbucket matching — highest-risk data path in the set. | Pivot rejected for v1; recorded as the post-hackathon roadmap direction. Cheap steal adopted: packet section "who knows this — and the specific question to ask them", derived from matched-bug assignees/commenters in the pure engine. |
| R3-3 | Market incumbents don't block Baton: stale-content leaders are archiving tools with usability complaints; decision space ceiling is Atlassian Labs at 252 installs/3.33★. No incumbent does cross-org escalation clustering with write-back sync. | Wedge stands. Submission impact story cites the incumbent gaps (no rollback, stuck archival, useless decision summaries) as "why now". |
| R3-4 | Name collision risk is real in this field (5× "Precedent"). | "Baton" name check (GitHub/Devpost/Marketplace search) becomes a Task 9 submission prerequisite; working title only until checked. |

**Implementation lock:** Baton as revised in Round 2 + R3-1 positioning +
R3-2 packet amendment. Fallback (only if a Task 8 rehearsal impossibility
surfaces): Jira-only FollowThrough core — engine-first order keeps this alive
through Task 2, after which Baton is committed.

**Rename (2026-12-13, post-implementation):** "Baton" collides with at least
three other Codegeist 2026 entries found via SearXNG (handoff-brief and
agent-relay apps named Baton on Devpost/YouTube). Product renamed to
**Converge** (no Codegeist-context collisions found for Converge/MergePoint/
LinkSpan; tag `converge` = 8 chars fits `app.rovo`). Historical rounds above
keep the working title Baton; all product-facing strings were renamed in
atomic per-file commits and re-verified (22/22 unit tests, build, Playwright
e2e PASS).
