import { describe, expect, it } from 'vitest';
import { getDimension } from '@/core/dimensions';
import { makePlay } from '@/testing/makePlay';
import { computeTop } from './compute';

const plays = [
  makePlay({ artistName: 'A', trackName: 'Hit', msPlayed: 300_000 }),
  makePlay({ artistName: 'A', trackName: 'Hit', msPlayed: 10_000 }),
  makePlay({ artistName: 'B', trackName: 'Hit', msPlayed: 200_000 }),
  makePlay({ artistName: 'C', trackName: 'Other', msPlayed: 50_000 }),
  makePlay({ kind: 'podcast', showName: 'Pod', artistName: undefined, trackName: undefined, msPlayed: 9_000_000 }),
];

describe('computeTop', () => {
  it('ranks artists by time and ignores other content kinds', () => {
    const r = computeTop(plays, getDimension('artist'), 10, 30_000);
    expect(r.rows.map((row) => [row.primary, row.ms, row.streams])).toEqual([
      ['A', 310_000, 1],
      ['B', 200_000, 1],
      ['C', 50_000, 1],
    ]);
    expect(r.distinct).toBe(3);
    expect(r.totalMs).toBe(560_000);
  });

  it('keeps same-named tracks by different artists apart', () => {
    const r = computeTop(plays, getDimension('track'), 10, 30_000);
    expect(r.rows.map((row) => `${row.primary} / ${row.secondary}`)).toEqual([
      'Hit / A',
      'Hit / B',
      'Other / C',
    ]);
  });

  it('limits to n rows', () => {
    expect(computeTop(plays, getDimension('artist'), 2, 30_000).rows).toHaveLength(2);
  });
});
