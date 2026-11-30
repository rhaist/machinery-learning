// One rule for how old a fact is: used at build time (Claim, SourceFact), in the browser (site.js, so fading works
// between builds) and by scripts/check-claims.mjs. `verified` is a YYYY-MM-DD date, read as UTC midnight.
export const monthsSince = (verified, today = new Date()) => (today - new Date(String(verified).slice(0, 10) + 'T00:00:00Z')) / (1000 * 60 * 60 * 24 * 30.44);

/** Months since verification against the half-life: fresh, aging (past it), stale (past twice it), or evergreen (no half-life). */
export function freshness(verified, halfLife, today = new Date()) {
  if (!halfLife) return 'evergreen';
  const months = monthsSince(verified, today);
  return months < halfLife ? 'fresh' : months < halfLife * 2 ? 'aging' : 'stale';
}
