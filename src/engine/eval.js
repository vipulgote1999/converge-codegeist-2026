// Pure evaluation metrics for clustering quality (cycle 6). Dev-side only:
// imported by eval/clustering-eval.mjs and unit tests, never by runtime code.

function pairKeys(keys) {
  const pairs = [];
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = i + 1; j < keys.length; j += 1) pairs.push(`${keys[i]}|${keys[j]}`);
  }
  return pairs;
}

/**
 * Pairwise precision/recall/F1 for clustering.
 * @param {string[][]} predictedClusters clusters as key arrays
 * @param {string[][]} truthClusters truth groups as key arrays
 */
export function pairwiseMetrics(predictedClusters = [], truthClusters = []) {
  const predictedPairs = new Set(predictedClusters.flatMap(pairKeys));
  const truthPairs = new Set(truthClusters.flatMap(pairKeys));
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (const p of predictedPairs) (truthPairs.has(p) ? (tp += 1) : (fp += 1));
  for (const p of truthPairs) if (!predictedPairs.has(p)) fn += 1;
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  const round = (n) => Math.round(n * 1000) / 1000;
  return {
    tp, fp, fn,
    precision: round(precision),
    recall: round(recall),
    f1: round(f1),
  };
}

/**
 * Bug-match accuracy + calibration buckets.
 * @param {Array<{expectedBug: string|null, predictedBug: string|null, quality: string}>} rows
 */
export function bugMatchMetrics(rows = []) {
  const withExpected = rows.filter((r) => r.expectedBug);
  const correct = withExpected.filter((r) => r.predictedBug === r.expectedBug).length;
  const falseMatches = rows.filter((r) => !r.expectedBug && r.predictedBug).length;
  const bucket = (quality) => {
    const b = rows.filter((r) => r.expectedBug && r.quality === quality);
    if (!b.length) return null;
    const ok = b.filter((r) => r.predictedBug === r.expectedBug).length;
    return Math.round((ok / b.length) * 1000) / 1000;
  };
  return {
    total: withExpected.length,
    correct,
    accuracy: withExpected.length ? Math.round((correct / withExpected.length) * 1000) / 1000 : 1,
    falseMatches,
    strongPrecision: bucket('strong'),
    weakPrecision: bucket('weak'),
  };
}
