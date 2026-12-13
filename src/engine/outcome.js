// Pure post-release outcome verification (cycle 19).
// For each bug with a fix version: did the release actually close the
// problem for the clustered customer requests?
const DONE_RE = /done|resolved|closed/i;

export function verifyOutcomes(clusters = [], bugs = [], itemsByKey = {}) {
  const outcomes = [];
  for (const bug of bugs) {
    const versions = [...(bug.fixVersions || [])].sort((a, b) =>
      String(a.at || '').localeCompare(String(b.at || '')),
    );
    const latest = versions.at(-1) || null;
    if (!latest) {
      outcomes.push({
        bugKey: bug.key,
        version: null,
        verdict: 'cannot-check',
        detail: 'no fix version recorded',
      });
      continue;
    }
    const cluster = clusters.find((c) => c.matchedBugKey === bug.key);
    const reqStatuses = (cluster?.requestKeys || []).map((k) => itemsByKey[k]?.status);
    const bugDone = DONE_RE.test(bug.status || '');
    const unknown = reqStatuses.some((s) => !s);
    const openReqs = reqStatuses.filter((s) => s && !DONE_RE.test(s)).length;

    let verdict;
    let detail;
    if (!bugDone) {
      verdict = 'still-open';
      detail = `bug still ${bug.status || 'open'} after ${latest.ref}`;
    } else if (unknown) {
      verdict = 'cannot-check';
      detail = `bug done in ${latest.ref}, but clustered request statuses unavailable`;
    } else if (openReqs > 0) {
      verdict = 'still-open';
      detail = `${openReqs} clustered request(s) still open after ${latest.ref}`;
    } else {
      verdict = 'verified';
      detail = `bug closed in ${latest.ref} and clustered requests done`;
    }
    outcomes.push({ bugKey: bug.key, version: latest.ref, verdict, detail });
  }
  const rank = { 'still-open': 0, 'cannot-check': 1, verified: 2 };
  return outcomes.sort((a, b) => rank[a.verdict] - rank[b.verdict] || a.bugKey.localeCompare(b.bugKey));
}
