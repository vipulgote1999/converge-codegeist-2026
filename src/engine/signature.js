// Pure text-signature extraction. No I/O, no Forge imports — unit-testable anywhere.
const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'when', 'from', 'this', 'that', 'are', 'was',
  'were', 'has', 'have', 'had', 'our', 'your', 'their', 'they', 'them', 'its',
  'it', 'is', 'on', 'in', 'at', 'to', 'of', 'a', 'an', 'be', 'been', 'after',
  'before', 'while', 'about', 'into', 'out', 'can', 'not', 'but', 'all', 'any',
  'users', 'user', 'seen', 'seeing', 'please', 'help', 'issue', 'error',
]);

export function tokenize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

export function extractSignature(text = '') {
  const counts = new Map();
  for (const t of tokenize(text)) counts.set(t, (counts.get(t) || 0) + 1);
  const terms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([term]) => term);
  return { terms };
}

/** Overlap coefficient |A∩B| / min(|A|,|B|) — better than Jaccard for short
 *  request texts of differing lengths (a 3-term core symptom in an 8-term
 *  request should still match). */
export function overlapCoefficient(aTerms = [], bTerms = []) {
  const a = new Set(aTerms);
  const b = new Set(bTerms);
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  return inter / Math.min(a.size, b.size);
}

/** Jaccard similarity over term arrays (deterministic). */
export function termSimilarity(aTerms = [], bTerms = []) {
  const a = new Set(aTerms);
  const b = new Set(bTerms);
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}
