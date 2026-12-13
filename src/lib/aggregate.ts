/** Small, allocation-light aggregation helpers. Datasets can reach 500k+ plays, so prefer one pass. */

export interface Group<T> {
  key: string;
  /** First item seen for this key, handy for display fields. */
  first: T;
  count: number;
  sum: number;
}

/** Groups items by key in one pass, summing `value` and counting items. Items with an undefined key are skipped. */
export function groupBy<T>(
  items: readonly T[],
  key: (item: T) => string | undefined,
  value: (item: T) => number,
  include: (item: T) => boolean = () => true,
): Map<string, Group<T>> {
  const groups = new Map<string, Group<T>>();
  for (const item of items) {
    const k = key(item);
    if (k === undefined || !include(item)) continue;
    const g = groups.get(k);
    if (g) {
      g.count++;
      g.sum += value(item);
    } else {
      groups.set(k, { key: k, first: item, count: 1, sum: value(item) });
    }
  }
  return groups;
}

/** The n largest items by score, descending. */
export function topN<T>(items: Iterable<T>, n: number, score: (item: T) => number): T[] {
  return [...items].sort((a, b) => score(b) - score(a)).slice(0, n);
}
