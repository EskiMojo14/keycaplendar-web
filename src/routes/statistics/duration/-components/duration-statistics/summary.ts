export interface DurationSummary {
  count: number;
  mean: number;
  median: number;
  /** The most common duration, the shortest when several tie. */
  mode: number;
  min: number;
  max: number;
  /** The sample standard deviation, absent for a single set. */
  deviation?: number;
}

/** Summarises durations sorted shortest first, or `undefined` when there are none. */
export function summarise(sorted: ReadonlyArray<number>): DurationSummary | undefined {
  const count = sorted.length;
  const min = sorted[0];
  const max = sorted.at(-1);
  if (min === undefined || max === undefined) return undefined;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / count;
  const middle = Math.floor(count / 2);
  const median = count % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  let mode = min;
  let modeCount = 0;
  let runStart = 0;
  for (let index = 1; index <= count; index++) {
    if (index < count && sorted[index] === sorted[runStart]) continue;
    // Runs are visited shortest first, so a tie keeps the shorter duration.
    if (index - runStart > modeCount) {
      mode = sorted[runStart]!;
      modeCount = index - runStart;
    }
    runStart = index;
  }
  const deviation =
    count > 1
      ? Math.sqrt(sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (count - 1))
      : undefined;
  return { count, mean, median, mode, min, max, deviation };
}

export interface HistogramBin {
  value: number;
  keysets: number;
  /** Whether the bin gathers every duration from `value` up. */
  overflow: boolean;
}

/** The smallest duration that at least `fraction` of the sorted sets are no longer than. */
function percentile(sorted: ReadonlyArray<number>, fraction: number) {
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)]!;
}

/** The narrowest spread, in bins, that counts as typical, so close durations keep their own bins. */
const minimumSpread = 10;

/**
 * The longest duration with a bin of its own. The 99th percentile of fewer than 100 sets is always
 * the longest, so durations far beyond the spread of the shortest three quarters are left out too.
 */
function longestBin(sorted: ReadonlyArray<number>, min: number) {
  const upperQuartile = percentile(sorted, 0.75);
  const fence = upperQuartile + 3 * Math.max(upperQuartile - min, minimumSpread);
  const longestTypical = sorted.findLast((value) => value <= fence) ?? min;
  return Math.min(percentile(sorted, 0.99), longestTypical);
}

/**
 * One bin per duration, including empty ones, up to the longest that isn't extreme. Longer durations
 * gather in a final bin, so a few extreme sets don't squash the rest of the chart.
 */
export function histogramBins(sorted: ReadonlyArray<number>): Array<HistogramBin> {
  const min = sorted[0];
  const max = sorted.at(-1);
  if (min === undefined || max === undefined) return [];
  const cap = longestBin(sorted, min);
  const counts = new Map<number, number>();
  for (const value of sorted) {
    const key = Math.min(value, cap + 1);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const bins = Array.from({ length: cap - min + 1 }, (_, index) => ({
    value: min + index,
    keysets: counts.get(min + index) ?? 0,
    overflow: false,
  }));
  if (max > cap) bins.push({ value: cap + 1, keysets: counts.get(cap + 1) ?? 0, overflow: true });
  return bins;
}
