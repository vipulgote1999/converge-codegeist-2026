# Codegeist 2026 — Hackathon Brief (verified 2026-12-13)

Source: https://codegeist2026.devpost.com/ and /rules and /details/dates
(scraped with Firecrawl on 2026-12-13; see repo .firecrawl/ snapshots).

## Timing — the deadline math

| Item | Time |
|---|---|
| Submissions open | Oct 27, 2026 12:15pm EDT |
| **Submission deadline** | **Dec 22, 2026 12:00pm PT / 3:00pm EST** |
| Deadline in IST | **Dec 23, 2026 01:30 IST** |
| Time remaining at Dec 13 18:48 IST | **9 days, ~6.7 hours** (computed, not estimated) |
| Judging | Jan 5 – Feb 3, 2027 |
| Winners announced | ~Feb 15, 2027 |

Devpost page showed "10 more days to deadline" and 9,948 participants at scrape time.

## What must be built

- An app on **Atlassian Forge** integrating **≥1** of: Jira, Confluence,
  Jira Service Management, Bitbucket, Teamwork Graph, Rovo / Forge platform.
- Theme: use connected organisational context (Teamwork Graph: goals, work,
  people, decisions, outcomes) to help teams "ship with confidence" —
  surfacing the right knowledge at the right moment.
- New work, or pre-existing work rebuilt/updated on Forge after Oct 27, 2026
  with a Forge manifest + ≥1 Forge module.

### Categories (1 winner-set per category)

1. **Apps for Software Teams** — code review, deployment awareness, triage.
2. **Apps for Business Teams** — marketing/sales/HR/finance/support/legal.
3. **Apps for Specialized Industries** — healthcare/finance/manufacturing/automotive.

## Prizes ($120K cash pool)

Per category: 1st $15,000 (+ Team '27 tickets, blog feature, swag), 2nd $8,000, 3rd $5,000.
Bonus prizes, $1,500 × 6 winners each:

- Best Agents — Rovo/Assignable (rovo:agent, rovo:agentConnector, or reusable rovo:skill/rovo:action)
- Best app with Atlassian MCP (Forge app exposing MCP server via rovo:mcp)
- Best apps with Teamwork Graph integration (write to and/or read from TWG API)
- Best Marketplace published app (listed, or submitted for listing with review ticket link)

Participation prize: Atlassian swag pack, first 300 eligible submissions (max 4/team).

**Hard cap from official rules (§8): a submission can win at most ONE Grand
Prize and ONE Bonus Prize.** Designing for "all four bonuses" adds risk for at
most one $1,500 payout — optimise for the Grand Prize, keep ONE bonus as the
claim, implement others only if nearly free.

## Submission requirements (all mandatory)

1. Forge installation link + instructions so judges can install/test it.
2. Demo video **< 5 minutes**, public on YouTube, showing the app working.
3. Category + bonus prize(s) identified, with bonus evidence.
4. Text explaining features and how the Forge/tech requirement is met.
5. Everything in English (or English translation provided).

## Judging criteria (each 20%)

1. **Technological Implementation** — genuine, working, non-trivial; not a
   shallow wrapper or hardcoded demo path.
2. **Design** — complete, coherent product experience, not a proof-of-concept.
3. **Potential Impact** — credible, specific problem for a real audience,
   actually addressed by what's demonstrated.
4. **Innovation/Idea** — creative/novel, differs from existing concepts.
5. **Presentation** — video shows it working end-to-end; pitch is clear.

Forge LLM usage is optional and billed per call; no credits provided. Rovo is
the recommended AI layer instead.

## Eligibility notes

- Age of majority in country of residence; individuals, teams, or orgs.
- Excluded: Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea,
  Syria, Sudan, Myanmar (+ US OFAC-sanctioned). India is **not** excluded.
- Submissions must be original work owned by the entrant. Open-source reuse is
  allowed **if licence terms are complied with** and the submission builds on it.

## Feasibility verdict: YES — conditionally, and only with scope discipline

Evidence: a competitor entry (Keystone, see prior-art-and-reuse.md) was built
and committed Oct 29 – Nov 1, 2026 on exactly this stack (Forge Custom UI +
Rovo agent + rovo:mcp + sample-data mode + unit-tested engine), proving a
9-day build is realistic. Conditions that make or break it:

1. **Day-0 blocker (user-only):** Atlassian account + free Cloud developer
   site + `forge login` (interactive OAuth). Deploy/install cannot be
   automated without it. All other work (engine, UI, tests) can proceed
   locally without a site.
2. **Sample-data mode is mandatory.** Judges install on a fresh site; an app
   that shows empty states on day one loses Design/Impact points immediately.
3. **One user moment, one screen flow.** 2024 winners' consistent advice:
   focused MVP beats feature soup (see prior-art doc).
4. **No Marketplace dependency — correction (Round 2):** listing review
   takes 5–10 business days just to start, and an app submitted for listing
   **cannot be shared via installation link** (developer.atlassian.com).
   The Marketplace bonus is dropped entirely; judges get a production-deploy
   Sharing install link.
5. **Budget the last 48h** for install-link rehearsal on a clean site,
   video (<5 min), and the Devpost form — not for features.
