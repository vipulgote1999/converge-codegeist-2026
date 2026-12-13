# Competitor ideas log — continuous improvement cycle 1 (2026-12-13)

Policy (user-approved): steal small **concepts**, reimplement with our own
logic/architecture. No codebase copying. MIT repos read for architecture
ideas; no-licence repos are concepts-only (default all-rights-reserved).
Every adopted idea below is implemented from scratch in Converge's engine.

## Sources reviewed (READMEs fetched 2026-12-13)

| Entry | Licence | Concepts noted |
|---|---|---|
| Precedent — github.com/demonjd2026-afk/precedent | MIT | Verbatim-quote grounding ("nothing recorded that cannot be quoted"); confidence floor with explicit silence ("checked N, found nothing"); human-confirmation before binding; daily staleness sweep; TWG connector publishing decisions; in-app eval scorecard |
| Context Radar — github.com/wx123ai/context-radar | none (concepts only) | Stale-work radar (no update ≥ N days, grouped by assignee overload); one-click nudge with 7-day anti-spam in storage; configurable thresholds in project settings |
| The Page Is Lying — github.com/himanshu748/the-page-is-lying | MIT | Claim verdicts (verified/contradicted/unknown) with file:line receipts; check receipt pins page version + indexed commit; partial-coverage disclosure; copyable plain-text receipt |
| Keystone — github.com/adeelfalaksher/keystone-forge | MIT | (Cycle 0) sample workspace, pure engine, permission-before-cache — already adopted as patterns, reimplemented |
| RampUp — github.com/Nourzm/rampup | none stated | Adaptive onboarding quizzes with calibrated question bank — roadmap only, doesn't fit escalation workflow in remaining days |

## Adopted in cycle 1 (our implementations)

1. **Match-quality labelling** (from Precedent's confidence floor, our logic):
   clusters carry `matchQuality: strong|weak|none` from signature-overlap
   confidence; weak matches are labelled in the UI instead of presented as
   equals. Silence-as-outcome extends our existing "no bug matched" state.
2. **Staleness signal** (from Context Radar, our logic): a cluster whose
   latest activity is >14 days old gains a `stale-cluster` signal with the
   day count, computed in the pure engine from `updatedAt` + injected `now`.
   No nudge writes added (escalate comments already serve as the write-back).
3. **Coverage transparency** (from The Page Is Lying, our logic): dashboard
   returns `coverage {requests, bugs, capped}` (capped when the 300-issue
   fetch limit binds) and the UI footer shows it — judges see when analysis
   is partial instead of mistaking it for complete.
4. **Parity fix found during review:** sample bugs now carry `fixVersions`
   (mirroring the live normalizer), so site-mode sample packets include the
   suspect-change hop exactly like local mode; the seed script sets the same
   fixVersion on created bugs so live packets get a suspect hop too.
5. **Decision-drift demo signal** (our original FollowThrough steal,
   strengthened): sample workspace gains a contradicting decision link so
   the packet's drift section is visible in the demo (Precedent's problem
   space, our link-based mechanism — no decision extraction/registry).

## Cycle 2 adopted (2026-12-13, v2.7.0)

- **Nudge with cooldown** (Context Radar concept, our implementation):
  clusters carrying the `stale-cluster` signal (cycle 1) get a one-click
  "Nudge assignee" action — UI button + Rovo/MCP action `nudge-assignee` —
  that posts a status-request comment via the existing escalate write path,
  rate-limited to once per 7 days per issue in Forge KVS. Confirmation-gated
  like escalate; sample mode simulates without writes, same as escalate.
  Nothing copied: their nudge template/storage/UI are theirs; ours reuses
  Converge's service/client/confirmation machinery.
- **Deferred with reason:** scheduled daily sweep (Precedent) needs a
  project-config store + a day-cycle to verify on a live site; the nudge is
  its actionable half and ships first. TWG write connector likewise deferred
  (connector registration + worse failure modes than our read-only curation).

## Cycle 3 adopted (2026-12-13, v2.8.0)

- **Scheduled staleness sweep** (Precedent's daily-sweep concept, our
  implementation): a `scheduledTrigger` (`interval: day`) runs with **app**
  context (`asApp()` — scheduled triggers have no user), scans up to 5
  projects, recomputes clusters via the same engine, and stores only
  `{at, staleClusters[{id, requestKeys, matchedBugKey}]}` per project in
  KVS. The dashboard (which first permission-checks the project *as the
  user*) surfaces "Daily sweep: N stale clusters · last run …" when a fresh
  record exists; the debug footer shows `sweep=` status. No issue text is
  ever stored by the sweep. Duplicate invocations are harmless (overwrite).
  Deferred TWG write connector remains deferred (registration risk).

## Cycle 4 adopted (2026-12-13, v2.9.0) + TWG connector re-evaluated

- **TWG write connector — evaluated, still deferred (evidence):** the
  `graph:connector` module (developer.atlassian.com, fetched 2026-12-13)
  requires the `@forge/teamwork-graph` SDK, a datasource configuration form
  (validateConnection + onConnectionChange functions), declared object
  types, sync functions, and mandatory Atlassian-Admin configuration by a
  site admin before any data flows. Judges would need that admin setup too.
  Multi-day integration + admin UX risk; our read-only curated-query TWG use
  stays. Revisit only post-hackathon with a full connector design.
- **Copyable plain-text evidence receipt** (The Page Is Lying receipt +
  Context Radar copyable-brief concepts; our format/logic): every packet
  renders a plain-text receipt (cluster, symptom, numbered evidence chain
  with quotes, verdict + match quality, drift signals, context holders with
  questions, verified-against stamp, generated-at time) in a select-to-copy
  textarea with a best-effort clipboard button. Pure builder in
  `src/engine/receipt.js`, unit tested; no clipboard permission required.

## Cycle 5 adopted (2026-12-13, v2.10.0)

- **What-if absence simulator** (Keystone's what-if concept; our logic and
  data model): Keystone simulates removing people from its area/bus-factor
  graph. Converge instead simulates holder absence over *escalation
  clusters*: toggle people unavailable and see which clusters lose their
  matched bug's knowledge holders (full: every holder out; partial: bug
  assignee out but commenters remain). Pure engine (`whatif.js`) over data
  the dashboard already returns; no new backend surface.

## Cycle 6 adopted (2026-12-13, dev-side, no runtime change)

- **Offline clustering eval scorecard** (Precedent's evaluation concept —
  theirs is an in-app scorecard over tuning/held-out sets; ours is a
  dev-side harness, `npm run eval`): hand-labelled cases (incl. the sample
  workspace as ground truth) scored for pairwise clustering
  precision/recall/F1, bug-match accuracy, and strong/weak calibration.
  Pure metrics in `src/engine/eval.js`; cases in `eval/cases.mjs`; runner
  writes `eval/scorecard.md` and gates on F1/accuracy thresholds. No
  runtime/app code paths change; the scorecard number is cited in the
  Devpost submission's testing evidence.

## Cycle 7 adopted (2026-12-13, v2.12.0) + TWG connector spike

- **TWG connector spike** (`research/twg-connector-spike.md`): verified
  against current docs — graph:connector module + 5-family SDK + mandatory
  admin configuration. Verdict: defer post-hackathon (3–5 day build,
  judge-admin friction), future shape sketched in the spike.
- **Configurable stale threshold** (Context Radar settings concept, our
  implementation): per-project `staleDays` ∈ {7, 14, 30} stored in KVS,
  default 14; dashboard select persists via a permission-checked resolver;
  engine takes the threshold as a parameter (was hard-coded >14). Sweep
  and dashboard share the same setting.

## Cycle 8 adopted (2026-12-13, v2.13.0)

- **In-product eval scorecard** (Precedent's in-app eval concept, our
  wiring): cycle 6's offline runner now also emits `eval/baseline.json`;
  the dashboard renders it ("Engine quality (offline eval): pairwise
  F1 … bug-match …") so judges see measured clustering quality in-product
  without trusting prose claims. Baseline is generated, never hand-edited.
- **Escalate write preview** (The Page Is Lying's inspect-before-act
  transparency, our implementation): the escalate confirmation step now
  shows the exact linkage + comment text that will be posted, before the
  user confirms. No new write paths.

## Cycle 9 adopted (2026-12-13, v2.14.0)

- **Holder workload counts** (Context Radar's group-by-assignee overload
  view, our data): what-if chips now show each person's cluster load
  (`maya (1 cluster)`) from packet holder data — no new fetches.
- **Copyable sweep digest** (TPIL receipt concept extended to dashboard
  level, our format): one plain-text digest of stale clusters + workload,
  generated by a pure builder (`buildDigestText`), select-to-copy in the
  dashboard. TWG connector remains deferred per the cycle-7 spike.

## Cycle 10 adopted (2026-12-13, v2.15.0)

- **Audit trail for writes** (Rulebook/ShipGuard audit concept from the
  census; our logic): escalate/nudge append timestamped entries
  `{at, action, issues, bugKey, actor, sample}` to a capped (50) KVS list;
  dashboard lists recent Converge actions. No hash-chaining (their
  mechanism) — plain append-only log with actor from trusted context.
- **Devpost hero screenshot**: e2e captures a clean sample-dashboard image
  to `docs/images/dashboard-sample.png` for the submission gallery
  (presentation is 20% of judging; assets should be reproducible).

## Cycle 11 adopted (2026-12-13, v2.16.0)

- **Markdown packet format** (Context Pack's coding-agent brief concept,
  our builder): receipt section toggles Plain text / Markdown; markdown
  variant is structured for pasting into coding agents.
- **Receipt content hash** (TPIL's pinned-receipt concept, our simple
  djb2 fingerprint): text + digest receipts end with `Receipt-ID: #<hash>`
  over their own body, so a pasted receipt is verifiably unedited.
- TWG write connector remains deferred per the cycle-7 spike.

## Cycle 12 adopted (2026-12-13, dev-side + docs)

- **Eval suite expansion** (continuing cycle 6's Precedent-eval thread):
  four adversarial cases — billing-vs-checkout near-miss (shared generic
  "payment"), exact duplicates across orgs, performance near-miss
  (dashboard vs API slowness), and a weak-but-correct match for
  calibration. Perfect scores on 5 tiny cases prove little; 9 cases with
  deliberate near-misses is a more honest gate.
- **Repo README** for reviewers: architecture, quickstart, provenance
  (concepts inspired, no competitor code copied — see this log).

## Cycle 13 adopted (2026-12-13, v2.17.0)

- **Self-service availability** (Keystone's on-leave concept, our
  restriction): a user marks *themselves* away until a date (accountId from
  trusted context only, never payload); packet holders who are away get an
  amber "away until" flag, and the what-if panel pre-selects away holders.
  No admin-sets-others flow (Keystone has one; ours is deliberately
  self-only for privacy/simplicity).
- Log hygiene: the "not adopted" list below previously still listed
  scheduled sweeps / nudge storage / settings — all adopted in cycles
  2/3/7. Corrected.

## Cycle 14 adopted (2026-12-13, v2.18.0)

- **Sweep trend history** (Keystone's trend-tracking roadmap concept, our
  implementation): each daily sweep appends `{at, staleCount}` to a capped
  7-entry per-project KVS history; the dashboard banner shows the trend
  (`2 → 3 → 1`) so teams see whether stale work is growing or clearing,
  not just today's snapshot.

## Cycle 15 adopted (2026-12-13, v2.19.0)

- **Token-scored agent search with silence** (Precedent's
  silence-as-outcome concept applied to our agent): `searchClusters` now
  scores clusters by query-term overlap over packet evidence (symptom,
  chain, orgs, keys), ranks results, and returns nothing below threshold
  instead of substring misses on natural-language queries. Prompt rule 4
  (say nothing found, suggest dashboard) already covers the empty case.

## Cycle 16 adopted (2026-12-13, v2.20.0) + Tripwire reviewed

- **Tripwire reviewed** (github.com/sohaibzahid197/tripwire, MIT):
  assumption verdicts (Holds / No longer holds / Can't check), hourly
  checks, one deduped Revisit item per at-risk decision. Assessment: our
  drift signals, coverage disclosure, match-quality labels, sweep, and
  escalate-onto-matched-bug already cover the transferable parts for
  escalation clusters; a Confluence decision-card surface would be a
  second product. No build from Tripwire this cycle.
- **Suspect blast radius** (census ShipGuard concept — release-gate/blast
  entries; our derivation): group clusters by their packet's top suspect
  (`verifiedStamp.against`) so one change's total exposure (clusters +
  requests) is visible at a glance. Pure engine fn + dashboard section +
  digest line. v1 definition is top-suspect only (documented in UI copy).

## Cycle 17 adopted (2026-12-13, v2.21.0)

- **Accessibility pass** (WCAG 2.2 skill workflow, not a competitor
  feature — quality bar from the accessibility skill): Lighthouse
  accessibility audit on the local UI scored 0.95 with one failure
  (`html-has-lang`); fixed lang + explicit `:focus-visible` outline,
  24px-minimum targets, `role=alert/status` live regions for errors and
  write results, reduced-motion guard. Re-audit after fixes.

## Cycle 18 adopted (2026-12-13, v2.22.0)

- **Panel-mode local simulation + screenshot** (table-stakes surface
  parity, verified locally for the first time): `?panel=<KEY>` renders the
  issue-panel branch against the local engine, so e2e can assert and
  capture it (`docs/images/panel-sample.png` for the Devpost gallery).
  Previously panel mode only ever executed on the live site, untested by
  the local harness. TWG connector remains deferred per spike.

## Cycle 19 adopted (2026-12-13, v2.23.0)

- **Post-release outcome verification** (census whitespace: 0–1 entries;
  verdict tri-state from Tripwire's Holds/No-longer-holds/Can't-check,
  our rules): for each bug carrying a fix version, verdict is
  *verified* (bug + clustered requests done), *still-open* (bug not done
  after its release, or customer requests remain open), or *can't-check*
  (missing version/status data). Pure engine fn, computed in `analyze`,
  rendered as a dashboard section + digest lines.

## Cycle 20 adopted (2026-12-13, v2.24.0)

- **Promise-missed signal** (census whitespace: customer promises/support
  dates ~4 entries; our engine logic): a cluster whose request duedate has
  passed while not done gains a `promise-missed` signal with days overdue,
  and becomes nudge-eligible alongside stale clusters. Normalizer now
  carries `duedate`; sample + seed data carry a missed promise on SUP-104.

## Cycle 21 adopted (2026-12-13, v2.24.0)

- **Agent-write policy switch** (JeeraGuard's revocable per-agent write
  policy concept, our implementation): per-project `agentWrites` setting
  in the existing KVS settings record; when off, escalate/nudge return
  `blocked` without writing (UI explains, agent prompt instructed to say
  so). No approval queue ( theirs) — our confirm+audit already covers
  review; this is the kill-switch half.
- **Stale tiers** (Sprint Scout's critical/very-stale tiering concept, our
  thresholds): stale signal detail prefixes Critical (≥60d) / Very stale
  (≥30d) before the day count.

## Cycle 22 adopted (2026-12-13, v2.26.0)

- **Release-notes draft from outcomes** (Sprint Scout's draft-release-notes
  concept, our data/rules): group outcome verdicts by fix version into a
  copyable draft (Shipped vs Still open), generated purely from cycle-19
  outcome data. Sample gains a verified ENG-180/v2.13.0 example so the
  Shipped section is demonstrable. TWG connector remains deferred.

## Cycle 23 adopted (2026-12-13, v2.27.0) + Clockwork reviewed

- **Clockwork reviewed** (github.com/rogerjeasy/clockwork; licence not
  stated in README scan — treated concepts-only): regulatory deadline
  countdowns from an awareness moment, per-entity clocks, offline-evidence
  receipts. Translatable core for Converge:
- **Due-soon countdown signal** (our mirror of promise-missed): nearest
  future duedate within 3 days on a not-done request gains a
  `due-soon` signal ("promised <date> — due in <n>d"). Sample SUP-101
  carries a near-term promise so judges see it.

## Cycle 24 adopted (2026-12-13, v2.28.0) + Kept/RungGate reviewed

- **Kept reviewed** (github.com/kketchup777-cpu/kept, MIT): customer-date
  promises bound to a dev issue's Fix Version, checked as on-track /
  slipped by exact days / unscheduled / unknown (never green), with
  same-date moves staying silent.
- **Promise-at-risk signal** (Kept's preventive slip concept, our logic):
  when the matched bug's latest fix-version date lands after the cluster's
  earliest promised duedate, the cluster gains `promise-at-risk`
  ("ships <date> vs promised <date> (+<n>d slip)") — detectable *before*
  the promise date passes. Digest stale section now covers
  stale/promise signals together.
- **RungGate reviewed** (MIT): MCP-config auditing rules MCP001–007 —
  different product (governance of MCP configs), no build; our
  confirm+audit+policy (cycles 10/21) already cover agent-write safety.

## Cycle 25 adopted (2026-12-13, submission asset)

- **Generated demo B-roll** (presentation parity: competitors ship recorded
  demos; ours is reproducible): `scripts/record-demo.mjs` drives the real
  UI headlessly and records a WebM of the core flow (dashboard → evidence
  packet → escalate → stale nudge → what-if → receipt). Output stays local
  (gitignored `docs/demo/`); the shortcut to filing is adding narration or
  re-recording live per `docs/demo-script.md`. TWG connector remains
  deferred per the cycle-7 spike.

## Cycle 26 adopted (2026-12-13, v2.29.0) — UI polish

- **Visual hierarchy pass** (user-requested with ui-styling/ui-ux skills;
  adapted to Forge): Atlaskit-token styling (not Tailwind/shadcn — the
  app lives inside Jira's iframe, host tokens are the correct system):
  summary stat strip (clusters/stale/outcomes), severity-accented cluster
  cards, timeline-styled evidence chain, styled form controls, primary
  escalation button, dark-mode-safe muted-text tokens. No text/locator
  changes; e2e + Lighthouse gate the change.

## Cycle 27 adopted (2026-12-13, v2.29.0) + DELTA reviewed

- **TWG scope honesty tri-state** (AssureLoop's scope-ledger concept —
  theirs is a full evidence ledger; ours is the same honesty rule in our
  enrichment path): `enrichWithTeams` now returns `ok` (rows returned —
  scope proven), `inconclusive` (read succeeded, zero rows — empty graph
  proves nothing), or `unavailable` (read failed / no context). UI copy
  differs per state instead of one blanket "unavailable" message.
- **DELTA reviewed** (MIT): deterministic simulation + human-signed
  approval gate via `jira:workflowValidator`. Not adopted: blocking Done
  transitions on judge sites is hostile if misconfigured; our
  confirm-gated writes + audit already enforce human approval on our
  write paths without gating unrelated workflows.

## Cycle 28 adopted (2026-12-13, v2.31.0)

- **Receipt verification** (AssureLoop's fingerprint-verify concept, our
  hash): paste any Converge receipt (text/markdown/digest) into the
  dashboard verify box; the pure `verifyReceipt` recomputes the Receipt-ID
  over the body and reports MATCH / MISMATCH / no-id-found. Client-side
  only, no storage.

## Cycle 29 adopted (2026-12-13, TWG connector phase 1 — dev env only)

- **TWG write connector phase 1** (revisiting the cycle-7 spike with SDK
  evidence): `graph:connector` module publishing escalation packets as
  `atlassian:document` objects via `@forge/teamwork-graph` `setObjects`
  (≤100/request), triggered on connection create/update with a
  projectKey form field + validateConnection. Deployed to the
  **development** environment only — production (judge) version is
  untouched until admin-configuration is verified on a real site.
  Recurring sync tasks deferred to phase 2 (sweep hook).

## Cycle 30 adopted (2026-12-13, dev-side)

- **Eval self-test / sabotage** (SpecFence's verifier-tests-itself concept,
  our harness): `npm run eval` now also runs sabotage mutations —
  rotating bug texts across bugs and scrambling request texts — and
  **fails the gate if metrics do not degrade** (a harness that passes on
  garbage proves nothing). AegisFlow reviewed (MIT-unstated in scan):
  autonomous issue-created triage trigger deferred — dedup + asApp-read
  risk outweighs value vs our sweep/escalate paths.

## Cycle 31 adopted (2026-12-13, TWG connector phase 2 — dev env only)

- **Daily re-sync via existing sweep** (phase-2 wiring from the spike,
  simplified): onConnectionChange stores `{connectionId, projectKey}` in
  KVS (cleared on DELETED); the daily scheduled sweep republishes packet
  Documents when a connection record exists — no SDK task registration
  needed since our sweep already runs daily. Production promotion still
  gated on user admin-configuration verification on the dev install.

## Cycle 32 adopted (2026-12-13, v2.32.0) + OmniGuard reviewed

- **Fail-closed release gate** (MedTrace's blocked-while-incomplete gate
  concept, our rules): `releaseGate(outcomes, coverage)` → BLOCKED
  (partial coverage at the 300-fetch cap, or any still-open outcome),
  UNKNOWN (only can't-check data), CLEAR (tracked fixes verified).
  Shown in the outcome section + digest. OmniGuard reviewed (MIT):
  rescan-verification principle already maps to our cannot-check verdict;
  no further build.

## Cycle 33 adopted (2026-12-13, dev-side)

- **Preflight claims checker** (AssureLoop's `check:claims` concept — their
  README numbers are machine-verified against the code): `npm run preflight`
  runs lint → unit tests → eval → build → Playwright e2e, parses actual
  test count + eval baseline, and cross-checks the numbers claimed in
  `docs/submission.md`. Hard-fails on mismatches; submission placeholders
  (install link, video) and git-sync state are reported as warnings —
  those are user-side filing steps, listed explicitly.

## Cycle 34 adopted (2026-12-13, dev-env deploy) + Light House reviewed

- **Outcome regression tracking** (AccessPath "Done ≠ Passed / Retest
  needed" principle, our sweep implementation): the daily sweep diffs
  outcome verdicts against the last stored map per project; transitions
  (especially verified → still-open) are appended to a capped KVS event
  list and surfaced on the dashboard. Live recomputation already stays
  honest; this adds the transition history.
- **Light House reviewed** (ISP incident orchestration, mostly planned):
  intake bounding/dedup and recovery-as-evidence overlap shipped
  coverage/cannot-check behaviour. No build.

## Cycle 35 adopted (2026-12-13, dev-env deploy)

- **Attention-priority ordering** (GhostSprint/StaleSignal urgency
  concepts from the census, our scoring): each cluster gets an
  `attentionScore` (promise-missed 90, promise-at-risk 70, stale
  min(60, idle days), due-soon 40) and the inbox sorts by it — the most
  urgent escalation is first instead of by org count.

## Cycle 36 adopted (2026-12-13, dev-env deploy) + TwinContext reviewed

- **Escalation readiness score** (FlightDeck's Ship Confidence 0–100
  concept, our rules): packet-level score = match confidence adjusted by
  signal penalties (weak −15, promise-missed −25, at-risk −15, drift
  −10/signal capped −20, stale tier −5/−10/−20, due-soon −5), banded
  Ready/Caution/Needs attention. Advisory only — never blocks escalate.
- **TwinContext Vault reviewed** (Apache-2.0): FF1 format-preserving
  PII sanitization for regulated MCP flows — not applicable to evidence
  packets whose purpose is quoted evidence. No build.

## Cycle 37 adopted (2026-12-13, dev-env deploy)

- **Decision impact index** (Archon-Deciso's decision-impact concept, our
  data): drift signals across all packets grouped by decision ref —
  `{ref, clusterIds, bugKeys, details}` sorted by blast count — shown as a
  dashboard section and in the digest. Their registry/graph/gates verdict
  taxonomy is theirs; ours reuses Converge packet drift only.

## Cycle 38 adopted (2026-12-13, dev-env deploy) + FireDrill reviewed

- **Answer-once FAQ** (Unwritten's repeated-question concept — licence
  unstated in scan, concepts-only; ours): duplicate-request clusters
  become Q&A entries (symptom as question; evidence chain, verdict and
  who-to-ask as the cited answer), rendered as a copyable digest-style
  text block with Receipt-ID hash. No interview/agent needed — clusters
  already are the repeated questions.
- **FireDrill reviewed** (playable incident drills): different product
  (training game); our what-if simulator (cycle 5) covers the simulation
  need for escalations. No build.

## Cycle 39 adopted (2026-12-13, dev-env deploy) + Unjam reviewed

- **Monte Carlo absence rehearsal** (NexusTwin's Monte Carlo simulation
  concept, our logic): seeded deterministic simulation — each knowledge
  holder independently unavailable with p=0.20 over 1000 runs — reporting
  per-cluster full-loss probability next to the deterministic what-if.
  Same seed always reproduces the same numbers.
- **Unjam reviewed** (MIT-unstated in scan → concepts-only): deterministic
  explainable ranking + partial-data honesty already match our
  confirm/audit/policy design; no further build.

## Cycle 40 adopted (2026-12-13, dev-env deploy) + Incident Memory reviewed

- **Handover checklist** (ShiftBridge's incoming-shift checklist concept,
  our derivation): per packet, deterministic items (owner identified,
  evidence chain complete, promise status, freshness, decision drift,
  next step) with ok/watch/missing statuses — rendered in the packet and
  the receipt. Incident Memory reviewed (MIT): citation-validator +
  untrusted-wrapping overlaps our grounded-evidence/DATA-label design;
  no further build.

## Cycle 41 adopted (2026-12-13, dev-env deploy) + Fault Line/GoldenSet reviewed

- **Activity ledger** (Drift Ledger's evidence-ledger concept, our
  streams): audit actions + outcome transitions + latest sweep merged
  into one chronological trace on the dashboard. Pure builder in
  `src/engine/ledger.js`; sources already collected by earlier cycles.
- **Fault Line reviewed** (chaos-engineering drills): our what-if +
  Monte Carlo (cycles 5/39) already cover failure rehearsal for
  escalations; game-day drills are a different product. No build.
- **Golden-Set reviewed**: KB-edit regression impact needs Confluence
  content fetching (cross-product scope deferred with the connector).

## Cycle 42 adopted (2026-12-13, dev-env deploy)

- **Outcome exceptions** (AssureLoop's time-boxed accepted-gap concept,
  our rules): a still-open outcome can carry an expiring exception
  (`{until, note, by}` in KVS); the release gate then blocks only on
  *unexplained* still-open items and reports explained count. Exceptions
  expire by date comparison — no silent permanent acceptance.

## Cycle 43 adopted (2026-12-13, dev-env deploy) + Fault Line/Physis reviewed

- **Holder overload flags** (Sprint Scout/Unjam workload concepts, our
  counts): holders appearing in ≥2 clusters are labelled overloaded in
  what-if chips and digest workload lines.
- **Verified ratio in outcome header**: `Post-release outcome check
  (1/3 verified)` so coverage of verification is visible at a glance.
- Fault Line (chaos drills) and Physis (impact analysis) reviewed:
  overlaps what-if/Monte Carlo/packet evidence already shipped; no build.

## Cycle 44 adopted (2026-12-13, submission asset)

- **Demo B-roll recording, fixed** (closes the cycle-25 gap): install the
  Playwright ffmpeg build matching playwright-core (the 1011→1013 symlink
  silently produced no WebM), record the full demo flow headlessly,
  verify with ffprobe + a decoded frame. TwinForm (ServiceNow parity)
  and Mise-en-place (kitchen governance) reviewed — parity proving is
  already our eval/preflight pattern; vertical sample packs don't fit
  our Business Teams category. No build from either.

## Cycle 45 adopted (2026-12-13, dev-env deploy) + ShakeFix reviewed

- **Receipt freshness** (ReadyCheck's stale-approval concept, our hash
  receipts): `verifyReceipt` also parses the Generated line and reports
  age + fresh (≤24h) / stale, so a verified-but-old receipt is labelled
  as such instead of presented as current truth.
- **ShakeFix reviewed** (Apache-2.0): proof-with-misses honesty and
  scope-gate concepts already parallel our eval sabotage + escalate
  preview/audit; no further build.

## Cycle 46 adopted (2026-12-13, dev-side)

- **Eval control check** (SpecFence's controls-stay-green principle, our
  harness): rotating organisation labels across requests must NOT degrade
  metrics (orgs are display-only in our engine) — the self-test now
  requires one control to stay green alongside two sabotages that must
  degrade. A harness that only detects damage but also breaks on
  harmless change is as untrustworthy as one that detects nothing.

## Cycle 47 adopted (2026-12-13, dev-env deploy) + Patient Relay reviewed

- **Idempotent escalate writes** (Ticket Conductor's effect-key concept —
  theirs keys sha256(runId|stepId|kind|discriminator); ours keys
  `escalate:<bugKey>:<sorted request keys>` in KVS): a repeat escalate for
  the same cluster→bug returns `alreadyApplied` without re-posting
  links/comments. Nudge already had cooldown dedup; escalate now has
  effect dedup. Patient Context Relay reviewed (visit briefs as issue
  properties) — our receipts cover the brief need; no build.

## Cycle 48 adopted (2026-12-13, dev-env deploy) + fresh-scan reviewed

- **Dynamic next step** (handover-checklist depth from ShiftBridge):
  checklist's Next step item now derives from the packet's top signal
  (missed promise → nudge+update customer; at-risk → confirm ship date;
  drift → confirm which decision stands; no match → review manually;
  stale → nudge then escalate).
- **Issue types in release notes**: outcome entries carry `issueType`;
  shipped lines render `ENG-180 (Bug)` when known.
- Fresh gh scan found no new entrants; Physis/Fault Line/TwinForm/
  Mise-en-place/CounterSign reviewed from descriptions — overlaps
  shipped packet/what-if/audit features or single-user-incompatible
  maker-checker. No build.

## Explicitly not adopted (recorded for later cycles)

- Decision registry / TWG connector publishing (Precedent's core) — heavy,
  and would collide with 5 "Precedent" entries + 28 decision-memory repos.
- Onboarding quizzing (RampUp) — different product; revisit only as a post-hackathon direction.
