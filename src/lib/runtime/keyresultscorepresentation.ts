/**
 * Shared Runtime score presentation thresholds.
 *
 * Scoring calculations normalize both Higher is Better and Lower is Better
 * into an achievement score. All tenants therefore use the same color bands.
 * This utility only classifies the score; it does not calculate or persist it.
 */
export type RuntimeScoreBand = "green" | "yellow" | "red" | "neutral";

export function getRuntimeScoreBand(
  score: number | null | undefined
): RuntimeScoreBand {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return "neutral";
  }

  if (score >= 100) {
    return "green";
  }

  if (score >= 90) {
    return "yellow";
  }

  return "red";
}
