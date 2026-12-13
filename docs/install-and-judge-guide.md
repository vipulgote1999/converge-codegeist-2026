# Converge — install & judge guide

## For judges (60 seconds)

1. Open the installation link from the Devpost submission. You must be a
   **site admin** of the target site to install.
2. Approve the scopes (Jira read/write + app storage + Teamwork Graph
   user/team read). If your admin declines the graph scopes, Converge still
   works — it shows a "Teamwork Graph context unavailable" note instead.
3. In Jira, open **Apps → Converge**. A labelled **sample workspace** appears
   immediately — no configuration needed.
4. Click the SUP-101/102/103 cluster → read the evidence packet →
   **Escalate → Confirm escalation** (in sample mode nothing is written;
   the result shows exactly what would be linked).
5. Optional live test: type your project key into the yellow banner
   ("Analyse live project"). Converge reads that project as you.
6. Optional agent test: Rovo chat → Agents → **Converge Escalation Assistant**
   → "What is escalating across organisations right now?"
7. Optional MCP test (admin-gated by Atlassian, off by default): Atlassian
   Administration → Apps → Sites → your site → Connected apps → Converge →
   enable the tools, then connect an MCP client to
   `https://mcp.atlassian.com/forge/<appId>`.

## Deployment status (2026-12-13)

- App **Converge** created under Developer Space "Vipul Dev"
  (`7e483363-5cb1-4f93-93bb-66bd66a6645c`); app id
  `89de854b-aa06-4617-b863-e6d8944ae5bc`.
- `forge lint` → **No issues found** (after adding the required issuePanel icon).
- **Production deploy v2.0.0 succeeded** (`forge deploy list` shows Success,
  2026-12-13T13:56:57Z); eligible for Runs on Atlassian.
- Console: https://developer.atlassian.com/console/myapps/89de854b-aa06-4617-b863-e6d8944ae5bc/manage/distribution
- **Installed** on `agentstestingvipul.atlassian.net` (Jira, production,
  all scopes granted incl. TWG graph reads): `forge install list` shows
  installation `f02ab215-…`, version 2, Up-to-date. App URL:
  https://agentstestingvipul.atlassian.net/jira/apps/89de854b-aa06-4617-b863-e6d8944ae5bc/ff70e233-80ac-444a-bb1c-72c447bca511
- Remaining: enable Distribution → Sharing (anyone with link, Jira) in the
  console to mint the judge install link, then user visual rehearsal
  (authenticated site UI can only be verified in the owner's browser).
- Rehearsal finds (2026-12-13, fixed + redeployed as v2.3.0): (1) Vite
  absolute base → blank iframe, fixed with `base: './'`; (2) `@forge/api` v8
  requires `route` objects — string URLs broke live mode only, fixed in
  `src/jira/client.js` + covered by `test/client.test.js`.
- Sample data seeded into the live site via `scripts/seed-sample.mjs`:
  project **CONVERGEDE**, issues CONVERGEDE-1..6 (4 Tasks + 2 Bugs mirroring
  the Northwind workspace) for live-mode testing.
- **v2.6.0 (competitor cycle 1, 2026-12-13):** match-quality labels
  (weak matches flagged), stale-cluster signal, coverage disclosure in the
  debug footer, sample/live suspect-hop parity. See
  `research/competitor-ideas-log.md`. Debug footer badge in this build:
  `2.5.0+d1b761d` (package version lags platform minor by design of the
  auto-increment; the git SHA is the precise build identifier).
- **v2.7.0 (competitor cycle 2, 2026-12-13):** nudge-with-7-day-cooldown for
  stale clusters (UI button + `nudge-assignee` action/MCP tool, confirm-gated,
  KVS rate limit). Lint caught a >255-char action description en route —
  fixed before deploy. UI badge remains `2.5.0+80152c6` (UI code unchanged
  since that build; manifest/service-only delta).
- **v2.8.0 (competitor cycle 3, 2026-12-13):** daily scheduled staleness
  sweep (`scheduledTrigger`, app context) storing keys-only stale records
  per project in KVS; dashboard shows "Daily sweep: N stale clusters" in
  live mode once the first run lands (trigger starts ~5 min after deploy,
  then daily). UI badge `2.5.0+621cd51`.
- **v2.9.0 (competitor cycle 4, 2026-12-13):** copyable plain-text evidence
  receipt per packet (select-to-copy textarea + clipboard button). TWG
  write connector evaluated and deferred with evidence (see
  `research/competitor-ideas-log.md`). UI badge `2.5.0+31713b3`.
- **v2.10.0 (competitor cycle 5, 2026-12-13):** what-if absence simulator
  (person chips → clusters losing holders, full/partial severity). UI badge
  `2.5.0+bc51994`. Still pending user visual verification of footer badge +
  sweep record on the live site (hard-refresh screenshot).
- **v2.11.0 (competitor cycle 6, 2026-12-13):** offline clustering eval
  scorecard (`npm run eval`, F1 1.000 / bug-match 8/8 on labelled cases)
  which found + fixed a merge-precision flaw (≥3 shared terms required).
  UI badge `2.5.0+b6b4ea5`.
- **v2.12.0 (competitor cycle 7, 2026-12-13):** configurable stale
  threshold (7/14/30 days per project, KVS settings, permission-checked
  write; dashboard select). TWG write connector evaluated in
  `research/twg-connector-spike.md` and deferred with evidence. UI badge
  `2.5.0+41835ff`. Still pending: user hard-refresh screenshot (badge +
  sweep record).
- **v2.13.0 (competitor cycle 8, 2026-12-13):** in-product engine-quality
  panel (generated `eval/baseline.json`: F1 1, bug-match 8/8) + escalate
  write preview before confirmation. UI badge `2.5.0+cce10f6`.
- **v2.14.0 (competitor cycle 9, 2026-12-13):** holder workload counts on
  what-if chips + copyable sweep digest. UI badge `2.5.0+d20a513`.
  Still pending: user hard-refresh screenshot (badge + sweep record).
- **v2.15.0 (competitor cycle 10, 2026-12-13):** audit trail for
  escalate/nudge writes (KVS, capped 50, actor from trusted context) +
  generated Devpost hero screenshot (`docs/images/dashboard-sample.png`).
  UI badge `2.5.0+f23b87d`.
- **v2.16.0 (competitor cycle 11, 2026-12-13):** Markdown receipt format
  (coding-agent-ready) + Receipt-ID content hash on text/markdown/digest
  receipts. UI badge `2.5.0+17ab914`. Still pending: user hard-refresh
  screenshot (badge + sweep record).
- **v2.17.0 (competitor cycle 13, 2026-12-13):** self-service availability
  (mark yourself away until a date; holder flags + what-if pre-select;
  accountId from trusted context only). UI badge `2.5.0+1453116`.
- **v2.18.0 (competitor cycle 14, 2026-12-13):** sweep trend history
  (last 7 runs per project in KVS; banner shows `trend 2 → 1`). UI badge
  `2.5.0+7ab00ff`.
- **v2.19.0 (competitor cycle 15, 2026-12-13):** token-scored agent search
  with silence below threshold (symptom-word queries now rank clusters).
- **v2.20.0 (competitor cycle 16, 2026-12-13):** suspect blast radius
  (top-suspect grouping on dashboard + digest). UI badge `2.5.0+19f2e76`.
- **v2.21.0 (competitor cycle 17, 2026-12-13):** accessibility pass —
  Lighthouse a11y 0.95→**1.0** (lang, focus-visible, live regions, target
  sizes, reduced motion). UI badge `2.5.0+ae8353b`.
- **v2.22.0 (competitor cycle 18, 2026-12-13):** panel-mode local simulation
  (`?panel=<KEY>`) + generated panel screenshot. UI badge `2.5.0+449e0d1`.
- **v2.23.0 (competitor cycle 19, 2026-12-13):** post-release outcome
  verification (verified/still-open/can't-check per fix-version bug).
  UI badge `2.5.0+5ee1652`.
- **v2.24.0 (competitor cycle 20, 2026-12-13):** promise-missed signal
  (overdue duedate + not done; nudge-eligible). UI badge `2.5.0+177ec7a`.
- **v2.25.0 (competitor cycle 21, 2026-12-13):** agent-write policy
  kill-switch (per-project KVS setting, blocked writes explained) +
  stale tiers (Critical ≥60d / Very stale ≥30d). UI badge `2.5.0+0fa4984`.
- **v2.26.0 (competitor cycle 22, 2026-12-13):** release-notes draft from
  outcome verdicts (copyable, by fix version). UI badge computed at build.
- **v2.27.0 (competitor cycle 23, 2026-12-13):** due-soon countdown signal
  (nearest future promise ≤3d). UI badge `2.5.0+cf83c36`.
- **v2.28.0 (competitor cycle 24, 2026-12-13):** promise-at-risk preventive
  slip detection (planned fix-version date vs promised duedate). UI badge
  `2.5.0+85691ae`.
- **v2.29.0 (UI polish cycle 26, 2026-12-13):** stat strip, severity-accented
  cards, timeline evidence chain, styled controls, dark-safe tokens.
  Lighthouse a11y re-verified 1.0. UI badge `2.5.0+888d230`.
- **TWG connector phase 1 (cycle 29, 2026-12-13) — DEVELOPMENT env only:**
  `graph:connector` publishing packet Documents via `setObjects` on
  connection create/update. Deployed + installed as the development
  version (`4002fcf5…`) alongside production (`f02ab215…`, untouched).
  **Do not deploy this manifest to production** until admin configuration
  is verified: Atlassian Admin → Apps → Site → Connected apps →
  Converge (DEVELOPMENT) → Connections → Converge TWG Publisher →
  Connect (nickname any, Jira project key `CONVERGEDE`).
- **TWG phase 2 (cycle 31):** connection stored in KVS on create/update
  (cleared on delete); the daily sweep re-publishes packets when a
  connection exists. Redeployed to development only (dev v2.1.0).
- **v2.30.0 (competitor cycle 27, 2026-12-13):** TWG scope-honesty tri-state
  (ok/inconclusive/unavailable) in enrichment + UI copy. UI badge
  `2.5.0+d4166df`.
- **v2.31.0 (competitor cycle 28, 2026-12-13):** receipt verification box
  (paste receipt → recompute Receipt-ID). UI badge `2.5.0+df94517`.
- **Cycle 37 (2026-12-13) — DEVELOPMENT ONLY:** decision impact index
  (drift signals grouped by decision ref; dashboard + digest).
- **Cycle 38 (2026-12-13) — DEVELOPMENT ONLY:** answer-once FAQ from
  duplicate clusters (copyable Q&A). Dev badge `2.5.0+a36b0ab`.
- **Cycle 40 (2026-12-13) — DEVELOPMENT ONLY:** handover checklist per
  packet (owner/evidence/promise/freshness/drift/next step). Dev badge
  `2.5.0+1a9d493`.
- **Cycle 43 (2026-12-13) — DEVELOPMENT ONLY:** holder overload flags
  (≥2 clusters) + verified ratio in outcome header. Dev badge `2.5.0+871b038`.
- **Cycle 48 (2026-12-13) — DEVELOPMENT ONLY:** dynamic handover next-step
  (by top signal) + issue types in release-notes shipped lines. Dev badge
  `2.5.0+a8a2ecb`.
- **Cycle 47 (2026-12-13) — DEVELOPMENT ONLY:** idempotent escalate writes
  (effect keys; repeats return alreadyApplied, no duplicate comments).
- **Cycle 42 (2026-12-13) — DEVELOPMENT ONLY:** outcome exceptions
  (time-boxed accepted gaps; gate blocks only on unexplained).
- **Cycle 45 (2026-12-13) — DEVELOPMENT ONLY:** receipt freshness in
  verification (age + fresh ≤24h / stale labelling). Dev badge
  `2.5.0+8dc44e8`.
- **Cycle 41 (2026-12-13) — DEVELOPMENT ONLY:** unified activity ledger
  (audit + outcome transitions + sweep, chronological). Dev badge
  `2.5.0+29143c5`.
- **Cycle 39 (2026-12-13) — DEVELOPMENT ONLY:** Monte Carlo absence
  rehearsal (seeded 1000-run full-loss probabilities). Dev badge
  `2.5.0+34e6201`.
- **Cycle 36 (2026-12-13) — DEVELOPMENT ONLY:** escalation readiness score
  (advisory 0-100 with penalty reasons in the packet).
- **Cycle 35 (2026-12-13) — DEVELOPMENT ONLY:** attention-priority inbox
  ordering (promise-missed/at-risk/stale/due-soon scored). Dev badge
  `2.5.0+9ec875c`.
- **Cycle 34 (2026-12-13) — DEVELOPMENT ONLY:** outcome regression tracking
  (sweep records verified→still-open transitions; dashboard section).
  Dev badge `2.5.0+590c5c5`.
- **Cycle 32 (2026-12-13) — DEVELOPMENT ONLY, production held at v2.31.0:**
  fail-closed release gate (BLOCKED/CLEAR/UNKNOWN from outcomes+coverage).
  Production deploy was refused by Forge pending a major-version approval
  (manifest now carries the unverified TWG connector + object scopes).
  **Promotion gate:** do not deploy this manifest to production until the
  TWG connector admin configuration is verified on the dev install
  (Connected apps → Converge (DEVELOPMENT) → Connect, projectKey
  `CONVERGEDE`); then deploy with `--approve MAJOR_VERSION_RULE`.
  History note: all commit authorship rewritten to the project owner
  (Vipul gote) and force-pushed 2026-12-13; pre-rewrite bundle archived.

## For the team — production deploy checklist (Task 8, needs Atlassian login)

Prereqs on the deploy machine: Node 22.24+ (CLI 16.1 requires ^22.23.4),
`npm i -g @forge/cli@latest`.

```bash
export PATH="$HOME/.nvm/versions/node/v22.24.0/bin:$PATH"   # this machine
forge login            # interactive OAuth in your browser (or set FORGE_EMAIL + FORGE_API_TOKEN)
npm install && npm run build:ui
forge register         # first time only: writes the real app id into manifest.yml
forge deploy -e production
```

Then Developer Console → Converge → Distribution → Sharing = **anyone with
link**, product = Jira. Copy the install link into `docs/submission.md`.

**Do NOT submit a Marketplace listing for this app** — apps submitted for
listing cannot be shared via installation link, which judges need.

### Clean-site rehearsal (must pass before recording/submitting)

- [ ] Fresh demo/dev site (90-day demo sites fine), install as a
      non-contributor site admin via the Sharing link.
- [ ] Apps → Converge opens WITH sample data (never empty/error).
- [ ] Escalate flow completes in sample mode; agent starter question answers.
- [ ] Live mode on a scratch project: dashboard loads or shows the
      permissions note (installing user needs project access).
- [ ] TWG note appears only when graph scopes are ungranted; no console
      errors that break rendering.
- [ ] Record per `docs/demo-script.md`; submit by **Dec 22 evening IST**
      (deadline Dec 23 01:30 IST), keeping the install link from the
      *production* deploy (dev/staging deploys render "(DEVELOPMENT)").
