import type { Play } from '@/core/types';
import { periodStarts, startOfPeriod, type Granularity } from '@/lib/time';

export interface SkipBucket {
  /** Local midnight that starts the period. */
  start: number;
  /** Plays with a skip flag in the period. */
  plays: number;
  skipped: number;
}

/** All three granularities from one pass, so the card's Day / Week / Month switch is instant. */
export interface SkipRateResult {
  /** Plays with a skip flag. Every play counts, short ones included: skips are mostly short. */
  plays: number;
  skipped: number;
  /** Plays without a skip flag (older records), left out of every rate. */
  unknown: number;
  day: SkipBucket[];
  week: SkipBucket[];
  month: SkipBucket[];
}

const GRANULARITIES: readonly Granularity[] = ['day', 'week', 'month'];

/**
 * How often you skip, overall and per period (local time where played). Periods between the
 * first and last flagged play are all listed; one without plays has `plays: 0` and no rate.
 */
export function computeSkipRate(plays: readonly Play[]): SkipRateResult {
  const maps = { day: new Map<number, SkipBucket>(), week: new Map<number, SkipBucket>(), month: new Map<number, SkipBucket>() };
  let flagged = 0;
  let skipped = 0;
  let unknown = 0;
  let min = Infinity;
  let max = -Infinity;

  for (const p of plays) {
    if (p.skipped === undefined) {
      unknown++;
      continue;
    }
    const s = p.skipped ? 1 : 0;
    flagged++;
    skipped += s;
    for (const g of GRANULARITIES) {
      const start = startOfPeriod(p.localTime, g);
      const bucket = maps[g].get(start);
      if (bucket) {
        bucket.plays++;
        bucket.skipped += s;
      } else {
        maps[g].set(start, { start, plays: 1, skipped: s });
      }
    }
    if (p.localTime < min) min = p.localTime;
    if (p.localTime > max) max = p.localTime;
  }

  const fill = (g: Granularity) =>
    flagged === 0 ? [] : periodStarts(min, max, g).map((start) => maps[g].get(start) ?? { start, plays: 0, skipped: 0 });
  return { plays: flagged, skipped, unknown, day: fill('day'), week: fill('week'), month: fill('month') };
}

/** Skipped share of flagged plays, or null when there are none (a gap, not 0%). */
export function skipShare(counts: { plays: number; skipped: number }): number | null {
  return counts.plays > 0 ? counts.skipped / counts.plays : null;
}
