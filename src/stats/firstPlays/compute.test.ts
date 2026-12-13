import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { computeFirstPlays } from './compute';

const play = (artist: string, d: number, msPlayed = 200_000, trackName = `${artist} song ${d}`) =>
  makePlay({ artistName: artist, trackName, endTime: Date.UTC(2025, 0, d, 12), msPlayed });

describe('computeFirstPlays', () => {
  const plays = [
    play('Old Favourite', 2, 5_000), // a skip: not the "first time"
    play('Old Favourite', 3),
    play('Old Favourite', 20),
    play('New Find', 15),
    play('New Find', 16),
    play('New Find', 17),
    play('Minor', 1, 40_000),
    makePlay({ kind: 'podcast', showName: 'Pod', artistName: undefined, endTime: Date.UTC(2025, 0, 25) }),
  ];

  it('orders the top artists by first stream and keeps the first track', () => {
    const r = computeFirstPlays(plays, 2, 30_000);
    expect(r.rows.map((row) => [row.artist, new Date(row.first).getUTCDate(), new Date(row.last).getUTCDate()])).toEqual([
      ['Old Favourite', 3, 20],
      ['New Find', 15, 17],
    ]);
    expect(r.rows[0]!.firstTrack).toBe('Old Favourite song 3');
  });

  it('counts the skip as the first play when the threshold is off', () => {
    const r = computeFirstPlays(plays, 2, 0);
    expect(new Date(r.rows[0]!.first).getUTCDate()).toBe(2);
  });

  it('spans the whole slice for the axis, podcasts included', () => {
    const r = computeFirstPlays(plays, 10, 30_000);
    expect(r.domain).toEqual({ start: Date.UTC(2025, 0, 1, 12), end: Date.UTC(2025, 0, 25) });
  });
});
