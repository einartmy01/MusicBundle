import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { computeStreaks } from './compute';

const day = (d: number, msPlayed = 200_000) => makePlay({ endTime: Date.UTC(2026, 0, d, 12), msPlayed });
const iso = (t: number | undefined) => (t === undefined ? undefined : new Date(t).toISOString().slice(0, 10));

describe('computeStreaks', () => {
  // Active: 1-3, 6-10, 20. Day 15 only has a short skip.
  const plays = [1, 2, 3, 6, 7, 8, 9, 10, 20].map((d) => day(d)).concat(day(15, 3_000));
  const r = computeStreaks(plays, 30_000);

  it('finds the longest streak', () => {
    expect(r.longest).toMatchObject({ days: 5 });
    expect(iso(r.longest?.start)).toBe('2026-01-06');
    expect(iso(r.longest?.end)).toBe('2026-01-10');
  });

  it('reports the latest streak at the end of the data', () => {
    expect(r.latest).toMatchObject({ days: 1 });
    expect(iso(r.latest?.start)).toBe('2026-01-20');
  });

  it('finds the longest break, ignoring days with only short plays', () => {
    expect(r.longestBreak).toMatchObject({ days: 9 });
    expect(iso(r.longestBreak?.start)).toBe('2026-01-11');
    expect(iso(r.longestBreak?.end)).toBe('2026-01-19');
  });

  it('counts the short-play day when the threshold is off', () => {
    const all = computeStreaks(plays, 0);
    expect(all.activeDays).toBe(10);
    expect(all.longestBreak?.days).toBe(4);
  });

  it('counts active days over the span', () => {
    expect(r.activeDays).toBe(9);
    expect(r.spanDays).toBe(20);
  });

  it('handles an empty slice', () => {
    expect(computeStreaks([], 30_000)).toMatchObject({ longest: null, latest: null, activeDays: 0 });
  });
});
