import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { computeSkipRate, skipShare } from './compute';

// makePlay sets localTime = endTime, so Date.UTC(...) reads as local wall-clock time.
const at = (y: number, m: number, d: number, skipped: boolean | undefined, msPlayed = 200_000) =>
  makePlay({ endTime: Date.UTC(y, m - 1, d, 12), skipped, msPlayed });

describe('computeSkipRate', () => {
  const plays = [
    at(2026, 1, 5, true, 4_000), // short skips count: they're what skipping looks like
    at(2026, 1, 6, false),
    at(2026, 1, 7, false),
    at(2026, 1, 8, false),
    at(2026, 3, 2, true),
    at(2026, 3, 3, undefined), // older record without a flag
  ];
  const r = computeSkipRate(plays);

  it('rates every flagged play, short ones included, and counts the unflagged apart', () => {
    expect([r.plays, r.skipped, r.unknown]).toEqual([5, 2, 1]);
    expect(skipShare(r)).toBe(0.4);
  });

  it('lists every month between the first and last flagged play, with no rate for an empty one', () => {
    expect(r.month.map((b) => [new Date(b.start).toISOString().slice(0, 7), b.skipped, b.plays])).toEqual([
      ['2026-01', 1, 4],
      ['2026-02', 0, 0],
      ['2026-03', 1, 1],
    ]);
    expect(r.month.map(skipShare)).toEqual([0.25, null, 1]);
  });

  it('buckets weeks from Monday and days one by one', () => {
    expect(new Date(r.week[0]!.start).toISOString().slice(0, 10)).toBe('2026-01-05');
    expect(r.week).toHaveLength(9);
    expect(r.day).toHaveLength(57); // 5 Jan to 2 Mar inclusive; the unflagged 3 Mar is left out
  });

  it('handles a slice without skip flags', () => {
    const none = computeSkipRate([at(2026, 1, 5, undefined)]);
    expect(none).toEqual({ plays: 0, skipped: 0, unknown: 1, day: [], week: [], month: [] });
    expect(skipShare(none)).toBeNull();
  });
});
