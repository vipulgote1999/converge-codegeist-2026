# Prior art & reuse analysis (2026-12-13)

Question from the goal: *can we reuse/modify/reverse-engineer something someone
already built so our solution wins?* Short answer: **legally yes for MIT code
with attribution — but strategically no for a same-hackathon competitor's
entry.** Details below.

## What won Codegeist before (patterns judges reward)

Source: https://www.atlassian.com/blog/development/codegeist-2024-winners
and https://www.gocapable.com/blog/how-to-win-atlassian-codegeist

2024 first places: Capable Images for Confluence (Teamwork Foundations),
Compass Whiteboard (developer productivity), Runbook Rabbit — Rovo agent
surfacing runbooks inside Jira Service Management (service management),
Campaign Analyser — Jira + Google Analytics with Rovo recommendations
(executive strategy). Winner advice, consistently:

- Solve a real problem you or your customers actually face.
- Keep it simple: focused MVP beats a complex everything-app.
- Presentation matters — clear submission page, edited video, screenshots.
- Phase your time; don't leave the deadline to luck.
- Leverage Rovo/AI (now also MCP/Teamwork Graph) to stand out.

## The competitor to beat: Keystone (Codegeist 2026, live entry)

Source: https://github.com/adeelfalaksher/keystone-forge — **MIT licensed**
(© 2026 Adeel Falak Sher), commits Oct 29 – Nov 1, 2026, category *Apps for
Software Teams*. "Knowledge-risk radar for Jira": finds single points of
knowledge failure (bus factor) from Jira assignees/transitions/comments with
180-day decay, risk scoring 0–100, what-if absence simulator, handover plans
as Jira tasks, a Jira issue panel, a Rovo agent, an MCP server (rovo:mcp,
7 tools), and a built-in fictional **sample workspace** so judges can explore
on an empty site.

Architecture (proven feasible in days): Forge Custom UI (React 19 + Vite,
`jira:globalPage` + `jira:issuePanel`) → resolvers → service layer (live
permission checks, 6h KVS cache) → pure unit-tested analysis engine; Jira REST
via `requestJira asUser()`; least-privilege scopes; no egress ("Runs on
Atlassian"); UI also runnable locally with an in-browser bridge stand-in.

**Stated gaps (their own roadmap):** Jira-only — no Confluence/Bitbucket
signals; **no Teamwork Graph** ("once its API is generally available");
needs components/epics/labels to group work; newest 300 items/12 months only.

### Reuse verdict on Keystone

- **Licence:** MIT permits use/modify/distribute **with copyright + licence
  notice retained**. Technically legal to fork.
- **Hackathon rules:** original work required; OSS reuse allowed only with
  licence compliance. A credited fork is not automatically disqualified.
- **Why we will NOT fork it anyway:** it is a *live entry in this same
  hackathon*. Judges may see both; Innovation (20%) collapses, and even a
  credited derivative looks like copying a rival for the same $15K. The
  winning move is to **beat its architecture pattern with a different
  product**, and to attack its stated gaps (Confluence context + Teamwork
  Graph) where it is defenseless.
- **What we legitimately take from it (ideas/patterns, reimplemented):**
  sample-workspace mode, pure-engine + unit-test separation, local UI dev
  without a site, permission-check-before-cache, prompt-injection labelling
  of tool output. These are generic engineering patterns, not expressive code.

## Platform facts that shape our design (verified in docs)

- **Teamwork Graph API is callable today** (Preview phase): from Custom UI
  via `requestTeamworkGraph` from `@forge/bridge`, or `asUser()` in resolvers.
  Curated queries need no registration; custom Cypher must be saved as a
  persisted query registered against the app id (~1 min to propagate).
  Sources: https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/
  https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/
- **rovo:mcp (Preview):** one per app; exposes `action` keys as MCP tools to
  Rovo Studio custom agents and (Preview) external MCP clients after a
  per-installation admin enable. From Jan 5, 2027 apps must also declare
  `app.rovo` metadata. Source:
  https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/
- **rovo:agent / rovo:agentConnector:** define a configurable Rovo agent
  (prompt + actions) or attach an externally hosted agent to Jira, enabling
  Assignable Agents. Source:
  https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-index/
- Keystone proves the combined stack (globalPage + issuePanel + agent +
  actions + rovo:mcp) deploys and runs on a live Jira Cloud site.

## Reuse policy for OUR entry (binding for implementation)

1. Build on official Forge starters (`forge create`) and Atlassian sample
   apps (Apache-2.0/MIT as labelled) — verify licence per repo before copying
   anything; record provenance in the repo.
2. Libraries via npm (@forge/bridge, @forge/api, react, vite) under their own
   licences; no vendored competitor code.
3. **No code copied from Keystone or any other Codegeist 2026 entry.**
   Architecture patterns may be followed; implementation is ours, and the
   product concept must be materially different (different user moment,
   different signals, different scoring).
4. If any MIT snippet is ever adapted, keep the licence+copyright notice in
   the repo and credit it in the Devpost submission text.
