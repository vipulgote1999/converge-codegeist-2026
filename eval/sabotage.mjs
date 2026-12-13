// Pure sabotage mutations for the eval self-test (cycle 30).
// Concept (SpecFence): the verifier must prove it can catch corruption —
// if metrics do NOT degrade under sabotage, the eval itself is vacuous.

const clone = (c) => ({
  ...c,
  requests: c.requests.map((r) => ({ ...r })),
  bugs: c.bugs.map((b) => ({ ...b })),
  truthClusters: c.truthClusters.map((g) => [...g]),
});

/** Rotate each case's bug summary+description by one bug (keys stay put). */
export function rotateBugTexts(cases) {
  return cases.map((c) => {
    const copy = clone(c);
    if (copy.bugs.length > 1) {
      const texts = copy.bugs.map((b) => ({ summary: b.summary, description: b.description }));
      copy.bugs = copy.bugs.map((b, i) => ({
        ...b,
        summary: texts[(i + 1) % texts.length].summary,
        description: texts[(i + 1) % texts.length].description,
      }));
    }
    return copy;
  });
}

/**
 * Control mutation: rotate org labels among requests. Orgs are display-only
 * in our engine, so metrics MUST stay green — a control that breaks means
 * the harness is measuring noise, not signal (SpecFence principle).
 */
export function rotateOrgLabels(cases) {
  return cases.map((c) => {
    const copy = clone(c);
    if (copy.requests.length > 1) {
      const orgs = copy.requests.map((r) => r.org);
      copy.requests = copy.requests.map((r, i) => ({
        ...r,
        org: orgs[(i + 1) % orgs.length],
      }));
    }
    return copy;
  });
}

/** Replace every request text with unique nonsense tokens (no overlaps). */
export function scrambleRequestTexts(cases) {
  let n = 0;
  return cases.map((c) => {
    const copy = clone(c);
    copy.requests = copy.requests.map((r) => {
      n += 1;
      return { ...r, summary: `zqx${n} wobble${n}`, description: `plugh${n} xyzzy${n} frob${n}` };
    });
    return copy;
  });
}
