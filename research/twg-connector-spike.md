# TWG write connector — design spike (2026-12-13, cycle 7)

Question: should Converge publish escalation/decision objects into
Teamwork Graph via the write connector (Precedent does this), before the
Dec 22 deadline (feature freeze Dec 19)?

## What the platform actually requires (verified in docs today)

- **Module** `graph:connector`: key, name, light/dark icons, `objectTypes`,
  optional `capabilities` (replicatesPermissions, syncFidelity
  append/upsert/mirror, supportsIncrementalSync), optional auth provider,
  and a mandatory `datasource` block: admin configuration **form**
  (sections/properties), `validateConnection` function, and
  `onConnectionChange` function.
  (developer.atlassian.com/platform/forge/manifest-reference/modules/teamwork-graph-connector/)
- **SDK** `@forge/teamwork-graph` with five operation families to implement
  against: object CRUD, user mapping, group/access, relationships, and
  task operations (recurring root task + fan-out + taskRunner reporting).
  (developer.atlassian.com/platform/teamwork-graph/connector-reference/overview/)
- **Admin configuration is mandatory before data flows**: a site admin must
  configure/enable the connector in Atlassian Administration. Judges
  evaluating our submission would each need that step before seeing any
  TWG-published data — directly against our "install → value in 60s"
  rehearsal bar.
- Data-policy constraints on what may be ingested (no email/calendar/HR/
  regulated data classes) require a careful object/field design review.

## Verdict: DEFER (post-hackathon), with a concrete future shape

Estimated effort: 3–5 focused days (SDK wiring for 5 operation families,
datasource form + validation, sync task design, permission replication
decisions, admin-config UX, judge-install rehearsal of the admin path).
That cannot fit before the Dec 19 freeze without endangering the
submittable build. Our current read-only curated-query TWG use
(`atlassianUserInTeams`, fault-isolated) already earns TWG presence.

Future shape if revisited post-hackathon: publish *escalation packets* as
WorkItem-adjacent objects linked to their Jira issues (`relates` to the
matched bug), syncFidelity `upsert`, replicatesPermissions `true`, daily
task operation reusing the cycle-3 sweep's stale computation. Revisit only
with a full week and a non-judge admin rehearsal budget.
