import type { Dimension } from '@/core/dimensions';
import type { Play } from '@/core/types';
import { groupBy, topN } from '@/lib/aggregate';

export interface RankedRow {
  key: string;
  primary: string;
  secondary?: string;
  ms: number;
  /** Plays at or above the count threshold. */
  streams: number;
  /** Share of all listening time within this dimension. */
  share: number;
}

export interface TopResult {
  rows: RankedRow[];
  /** Distinct groups in the slice, e.g. how many artists in total. */
  distinct: number;
  totalMs: number;
}

/** Top groups of a dimension, ranked by listening time. */
export function computeTop(
  plays: readonly Play[],
  dimension: Dimension,
  n: number,
  countThresholdMs: number,
): TopResult {
  const time = groupBy(plays, dimension.key, (p) => p.msPlayed);
  const streams = groupBy(
    plays,
    dimension.key,
    () => 1,
    (p) => p.msPlayed >= countThresholdMs,
  );

  let totalMs = 0;
  for (const g of time.values()) totalMs += g.sum;

  const rows = topN(time.values(), n, (g) => g.sum).map((g) => ({
    key: g.key,
    ...dimension.display(g.first),
    ms: g.sum,
    streams: streams.get(g.key)?.count ?? 0,
    share: totalMs > 0 ? g.sum / totalMs : 0,
  }));

  return { rows, distinct: time.size, totalMs };
}
