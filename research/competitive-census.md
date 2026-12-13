# Competitive census — Codegeist 2026 entries & incumbents (2026-12-13)

Source: DeepSeek subagent scan (ses_d90710f8dffejuiao4zsLQoN6T), queries:
`"Codegeist 2026" github`, `site:github.com codegeist`, `codegeist-2026`
topic page, GitHub search API `q=codegeist+2026` (**750 repos**; topic tag
alone 33; 500-repo licence sample: MIT 259, Apache 13, none 227). Devpost
gallery is **not published yet**, so GitHub is an undercount; the 750 figure
also includes older-Codegeist repos matching both words. Participants on
Devpost now read **10,106** (earlier scrape: 9,948).

## Crowding (keyword census, 500-repo sample, non-exclusive)

| Cluster | Count | Read |
|---|---|---|
| Release readiness / ship gates | 87 | saturated |
| MCP security / guardrails / audit chains | 45 | saturated |
| Triage / briefs / summaries | 42 | saturated |
| Regulatory compliance | 39 | crowded |
| Stale docs / drift | 37 | crowded |
| Decision memory / contradiction (5 repos named "Precedent") | 28 | crowded |
| Handover / bus-factor / knowledge risk | 22 | crowded (Keystone's block; 13+ radar look-alikes) |
| Explicitly "Business Teams" | **7 / 750** | heavily under-supplied |
| Customer promises / support dates | 4 | light |
| Onboarding / new joiner | **1** (`Nourzm/rampup`) | near-empty |
| Post-release outcome verification | 0–1 | empty |

## Incumbents (Marketplace `totalInstalls`)

- Stale-content: Better Content Archiving (Midori) 1,124 installs 4.83★ —
  reviews complain: no rollback, scheduled archival "gets stuck".
  Scroll Content Manager 2,491 — 1★ review calls read-confirmation workflows
  "an absolute nightmare". New rival: Pulse (Bytera) 451 installs, 0 reviews.
- Decisions: Atlassian Labs "Decisions Helper" is the ceiling — 252 installs,
  3.33★, reviews: "lacks what decision was actually made… not very useful".
  No scaled incumbent. (Market whitespace ≠ hackathon whitespace: 28 entries.)
- Onboarding apps (Smart Courses 1,062; IZI 856; OnRamp 117) are HR/LMS
  checklists — none reads Teamwork Graph.

## Round 3 adjudication (controller, on top of this scan)

1. **Stay with Baton.** Triage is crowded (42), but Baton is not a triage
   *scorer*: it clusters cross-org duplicates and performs write-back
   (file/link bug, sync comments to every clustered request). Positioning
   must say so explicitly: "not a score — a workflow with artifacts."
2. **Category arbitrage confirmed:** only 7/750 repos claim Business Teams,
   matching the subagent's pool-arbitrage argument for Baton's category.
3. **Onboarding pivot rejected for v1** (recorded, not dismissed): emptiest
   field (1 entry) but its core proof — live TWG claim verification at first
   ticket — depends on curated-query coverage verified only for goals/teams,
   plus Confluence/Bitbucket claim matching. In 9 days that's a worse risk
   than Baton's proven Jira-REST core. Cheap steal adopted instead: packet
   gains a "who knows this / specific question to ask them" section derived
   from matched-bug assignees/commenters (pure engine, Task 2 amendment).
4. **Decision-memory confirmed dead as a wedge** (28 entries, 5 named
   Precedent) — validates Round 2's abandonment of FollowThrough-as-core.
