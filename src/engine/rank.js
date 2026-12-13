// Pure suspect-change ranking: recency-to-first-report x area/path overlap. No I/O.
import { tokenize } from './signature.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 7; // changes older than this before first report score ~0

function recencyScore(changeAt, firstSeenAt) {
  if (!changeAt || !firstSeenAt) return 0;
  const diffMs = new Date(firstSeenAt) - new Date(changeAt);
  if (diffMs < -DAY_MS) return 0; // changed well after reports started: weak suspect
  const daysBefore = Math.max(0, diffMs / DAY_MS);
  if (daysBefore > WINDOW_DAYS) return 0;
  // Peak: changed just before first report. Decays linearly over the window.
  return 1 - daysBefore / WINDOW_DAYS;
}

function overlapScore(cluster, change) {
  const haystack = new Set([
    ...(cluster.area ? tokenize(cluster.area) : []),
    ...(change.paths || []).flatMap((p) => tokenize(p)),
    ...tokenize(change.summary || ''),
  ]);
  const needles = new Set([
    ...(cluster.area ? tokenize(cluster.area) : []),
    ...tokenize(cluster.signals?.map((s) => s.detail).join(' ') || ''),
  ]);
  if (needles.size === 0) return 0;
  let hits = 0;
  for (const n of needles) if (haystack.has(n)) hits += 1;
  return hits / needles.size;
}

/**
 * @param {{firstSeenAt, area, signals}} cluster
 * @param {Array<{ref,kind:'fixVersion'|'linkedPR',at,paths?,summary?}>} changes
 * @returns {Array<{ref,kind,score,reasons[]}>} sorted desc by score
 */
export function rankSuspects(cluster, changes = []) {
  return changes
    .map((change) => {
      const recency = recencyScore(change.at, cluster.firstSeenAt);
      const overlap = overlapScore(cluster, change);
      const score = Math.round((recency * 0.65 + overlap * 0.35) * 100) / 100;
      const reasons = [];
      if (recency > 0.5) reasons.push(`Changed shortly before first report (${change.at})`);
      else if (recency > 0) reasons.push(`Changed within ${WINDOW_DAYS}d before first report`);
      if (overlap > 0.3) reasons.push('Touches the reported area/paths');
      if (change.paths?.length) reasons.push(`Paths: ${change.paths.join(', ')}`);
      return { ref: change.ref, kind: change.kind, score, reasons };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
}
