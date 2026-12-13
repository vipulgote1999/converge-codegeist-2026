# Converge — support escalations that arrive engineering-ready

**Codegeist 2026** (Atlassian) entry · Category: Apps for Business Teams ·
Bonus claimed: Best Agents — Rovo/Assignable agents

Same bug, three customers, three tickets, three agents working blind.
Converge clusters duplicate Jira/JSM requests across organisations,
matches them to the likely engineering bug, ranks suspect changes, and
turns them into one evidence-backed escalation — then writes back
(links + comments on every customer ticket) only after explicit confirmation.

![Converge dashboard (sample workspace)](docs/images/dashboard-sample.png)

## Highlights

- **Deterministic engine, no LLM in the loop** — signature extraction →
  overlap clustering (≥3 shared terms) → bug matching with match-quality
  labels (strong/weak/none) → suspect-change ranking → evidence packet
  where every hop carries its source quote.
- **Surfaces**: Jira global page (cluster inbox, what-if absence simulator,
  stale-threshold settings, workload chips, sweep digest, recent-actions
  audit trail, in-product eval panel), Jira issue panel, **Rovo agent**
  (`search-clusters`, `get-packet`, `create-escalation`, `nudge-assignee`),
  **`rovo:mcp`** tools, daily **scheduled staleness sweep**, Teamwork Graph
  curated-query context (fault-isolated).
- **Safety by construction**: confirmation-gated writes, 7-day nudge
  cooldown, fetched text labelled DATA (prompt-injection hygiene), live
  permission check before any cache/KVS read, least-privilege scopes,
  no egress, no secrets in the repo.
- **Measured quality**: `npm run eval` — pairwise F1 + bug-match accuracy
  over hand-labelled cases (`eval/scorecard.md`); 53 unit tests;
  headless Playwright smoke over the full UI flow.

## Quickstart (local, no Atlassian site needed)

Requires Node 22.24+ (Forge CLI 16.1 needs ^22.23.4; nvm: `nvm install 22`).

```bash
npm install
npm test            # 53 unit tests (engine, service, actions, eval, receipt…)
npm run eval        # clustering scorecard + baseline.json regeneration
npm run test:e2e    # headless Playwright: dashboard → escalate → nudge → receipt → what-if
npm run dev:ui      # UI in local-dev mode (real engine vs sample workspace)
```

Seed the sample tickets into a real Jira project for live-mode testing:
copy `.env.example` to `.env`, fill a standard Atlassian API token, then
`node scripts/seed-sample.mjs` (auto-creates the project if missing).

## Deploy (Forge)

```bash
npm install -g @forge/cli@latest   # Node ^22.23.4 || ^24.22.1 || >=26.12.1
forge login                        # or FORGE_EMAIL + FORGE_API_TOKEN
npm run build:ui
forge lint
forge deploy -e production
forge install --site <site>.atlassian.net --product jira -e production --confirm-scopes
```

Judge install link: enable **Distribution → Sharing (anyone with link)**
in the Developer Console — never submit a Marketplace listing for the
judged app (listing submission disables install-link sharing).

## Layout

```
src/engine/     pure logic: signature, cluster, rank, packet, whatif, receipt, eval metrics
src/jira/       Jira REST client (route objects, @forge/api v8) + normalizer
src/service.js  permission-checked cache, dashboard/panel, escalate, nudge, settings, sweep, audit
src/index.js    Custom UI resolvers + Rovo action handlers + scheduled sweep handler
static/baton/   React Custom UI (one resource: issue panel + global page)
agent/          Rovo agent prompt
eval/           labelled cases, runner, scorecard + baseline
scripts/        seed-sample.mjs (loads .env automatically)
docs/           demo script, submission copy, judge install guide, images
research/       hackathon brief, prior art, competitor census + ideas log, TWG spike
test/           unit tests + Playwright e2e
```

## Provenance & licences

All application code in this repo is original work written for this
hackathon. Competitor projects were reviewed for **concepts only**
(see `research/competitor-ideas-log.md` for the per-source licence notes
and what was adopted/rejected); no competitor code was copied. Third-party
libraries are used under their own licences via npm (`@forge/*`, React,
Vite, Playwright). Sample data (Northwind Pay) is fictional.
