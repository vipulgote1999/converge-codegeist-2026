# Converge — Devpost submission copy (paste-ready; bracketed items filled at submit time)

**Project title:** Converge — support escalations that arrive engineering-ready

**Category:** Apps for Business Teams
**Bonus prize claimed:** Best Agents — Rovo/Assignable agents
($1,500). The same actions are also exposed via `rovo:mcp` and the app reads
Teamwork Graph via curated query; per rules one submission can win at most
one bonus, so we claim the agent bonus, whose path needs no extra admin
steps for judges.

## Elevator pitch (< 120 chars on the form, expand if allowed)

Same bug, three customers, three tickets, three agents working blind.
Converge clusters duplicate support escalations across orgs and turns them
into one engineering bug — with receipts.

## The problem

When a production bug hits, it rarely arrives once. It arrives as several
customer requests, worded differently, owned by different agents, in
different organisations' queues. Each agent escalates separately (or
doesn't), engineering triages the same bug repeatedly, and the crucial
context — *who else reported this, what changed just before it broke,
what did we already decide* — lives scattered across tickets, comments,
and Confluence pages. Meanwhile the "knowledge risk radar" genre of apps
scores how fragile the org's knowledge is; it doesn't produce the linked,
triaged escalation anyone can act on.

## What Converge does

- **Clusters** incoming Jira/JSM requests by symptom signature (deterministic
  text overlap + organisation + area), so duplicates from different customers
  become one escalation candidate.
- **Matches** the cluster to the likely engineering bug with a confidence
  score and the signals behind it.
- **Ranks suspect changes** (fix versions / linked PRs) by recency to the
  first report × overlap with the reported area.
- **Builds an evidence packet**: symptom → bug → suspect change → linked
  decision/runbook pages, every hop expandable to its source evidence —
  including decision-drift signals (a recorded decision nobody reflected
  in the work) and "who knows this area, and the specific question to
  ask them".
- **Escalates with one confirmed click**: links every clustered request to
  the bug and posts the packet as a comment on each customer ticket.
- **Rovo agent + MCP**: the same engine is exposed as a Rovo agent
  ("What is escalating across organisations?") and via `rovo:mcp` tools.
  Write actions require explicit human confirmation; fetched issue text is
  labelled as data, never instructions.
- **Teamwork Graph**: viewer team context via the curated
  `atlassianUserInTeams` query, fault-isolated (missing graph scopes
  degrade to a note, never a broken page).

First run on any site opens a labelled **sample workspace** (fictional
Northwind Pay) so judges see the full workflow in under a minute, then one
click switches to a live Jira project.

## How it meets the technology requirement

Forge app (Custom UI `jira:issuePanel` + `jira:globalPage` sharing one
resource, `@forge/resolver` definitions, `rovo:agent` with three `action`
modules, `rovo:mcp` exposing the same actions, Forge KVS cache, least-
privilege scopes: `read:jira-work`, `read:jira-user`, `write:jira-work`,
`storage:app`, TWG `read:graph:user/team`). All Jira reads run as the
signed-in user (`requestJira asUser()`); a live permission check precedes
any cached data; comment bodies are never stored. No egress, no API keys,
no Forge LLM cost — the analysis engine is pure, deterministic, and unit
tested (53 unit tests in-repo, plus an offline clustering eval scorecard —
pairwise F1 1.000 and 14/14 bug matches on hand-labelled cases incl.
adversarial near-misses, `npm run eval`),
with the Rovo agent as the explanation layer.

## Judging walkthrough for reviewers (2 minutes)

1. Install via the link below (site admin), open **Apps → Converge**.
2. Stay in sample mode: note the SUP-101/102/103 cluster (3 orgs).
3. Expand the evidence chain to PR-812 and CONF-77; check "who knows".
4. Escalate → Confirm; observe the linked-bug result (sample writes nothing).
5. Optional: Rovo chat → Converge agent → ask "What is escalating right now?"
6. Optional live mode: enter your project key in the banner and analyse it.

## Links

- Installation link (production deploy, Sharing: anyone with link): [FILL AT SUBMIT]
- Demo video (< 5 min, public): [FILL AT SUBMIT]
- Source: [FILL AT SUBMIT — public repo URL]
- Judge install guide: `docs/install-and-judge-guide.md` in the repo

## Why Business Teams

Support operations is the buyer: agents and support leads in marketing/
sales-adjacent service teams feel duplicate-escalation pain daily, and the
impact is arithmetic — duplicate triage minutes and time-to-link — not
anecdote. Converge is deliberately *not* another risk-score radar: it
writes back (links, comments, a filed escalation), which is the artifact
both sides of the support/engineering boundary actually work from.
