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

## Review Round 2 (independent subagents) — PENDING

Three subagents on `opencode-go/deepseek-v4.1-flash` are running: (a) an
independent 3-approaches generation + ranking, (b) Forge/TWG/agent/MCP
verification against current docs, (c) rival-entry + incumbent scan. Their
findings will be integrated here as Round 2 with accepted/rejected items and
reasons, then the implementation plan is written against this revised spec.
