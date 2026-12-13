import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { computeSummary } from './compute';

describe('computeSummary', () => {
  it('counts all time but only streams above the threshold', () => {
    const r = computeSummary(
      [
        makePlay({ msPlayed: 200_000, artistName: 'A', trackName: 'x' }),
        makePlay({ msPlayed: 5_000, artistName: 'B', trackName: 'y' }), // a skip
        makePlay({ msPlayed: 100_000, artistName: 'A', trackName: 'z' }),
        makePlay({ msPlayed: 1_800_000, kind: 'podcast', showName: 'Show', trackName: undefined, artistName: undefined }),
      ],
      30_000,
    );
    expect(r.totalMs).toBe(2_105_000);
    expect(r.musicMs).toBe(305_000);
    expect(r.podcastMs).toBe(1_800_000);
    expect(r.streams).toBe(3);
    expect(r.artists).toBe(1); // B only appears in a skip
    expect(r.tracks).toBe(2);
    expect(r.shows).toBe(1);
  });

  it('handles an empty slice', () => {
    const r = computeSummary([], 30_000);
    expect(r).toMatchObject({ totalMs: 0, streams: 0, activeDays: 0, first: null, last: null });
  });
});
