import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { calendarWindow, computeCalendar } from './compute';
import { calendarTable } from './table';

const at = (y: number, m: number, d: number, msPlayed = 600_000, hour = 12) =>
  makePlay({ endTime: Date.UTC(y, m - 1, d, hour), msPlayed });
const day = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

describe('computeCalendar', () => {
  const plays = [
    at(2025, 12, 30),
    at(2026, 1, 2, 1_200_000),
    at(2026, 1, 2, 5_000), // a skip: counts in time, not in streams
    at(2026, 1, 5, 7_200_000),
  ];
  const r = computeCalendar(plays, 30_000);

  it('sums listening per local day and counts streams', () => {
    expect(r.days.get(day(2026, 1, 2))).toEqual({ ms: 1_205_000, streams: 1 });
    expect(r.days.size).toBe(3);
    expect(r.totalMs).toBe(600_000 + 1_205_000 + 7_200_000);
  });

  it('knows the first and last day and the years in between that have plays', () => {
    expect([r.first, r.last]).toEqual([day(2025, 12, 30), day(2026, 1, 5)]);
    expect(r.years).toEqual([2025, 2026]);
  });

  it('uses local days, not UTC days', () => {
    const late = makePlay({ endTime: Date.UTC(2026, 0, 1, 23, 30), localTime: Date.UTC(2026, 0, 2, 0, 30) });
    expect([...computeCalendar([late], 30_000).days.keys()]).toEqual([day(2026, 1, 2)]);
  });

  it('tops the colour scale at the 95th percentile, so one marathon day does not wash out the rest', () => {
    const many = Array.from({ length: 40 }, (_, i) => at(2026, 3, 1 + (i % 28), 600_000, i < 28 ? 12 : 13));
    const withMarathon = [...many, at(2026, 4, 1, 36_000_000)];
    const scaled = computeCalendar(withMarathon, 30_000);
    expect(scaled.scaleMax).toBeLessThan(36_000_000);
  });

  it('clips a year window to the data', () => {
    expect(calendarWindow(r, 2025)).toEqual({ from: day(2025, 12, 30), to: day(2025, 12, 31) });
    expect(calendarWindow(r, 2026)).toEqual({ from: day(2026, 1, 1), to: day(2026, 1, 5) });
  });
});

describe('calendarTable', () => {
  it('has a row per month in the window and blanks outside it', () => {
    const r = computeCalendar([at(2026, 1, 2, 1_800_000), at(2026, 2, 27, 360_000)], 30_000);
    const t = calendarTable(r, 2026);
    expect(t.columns).toHaveLength(33);
    expect(t.rows.map((row) => row[0])).toEqual(['January 2026', 'February 2026']);
    const [jan, feb] = t.rows as [string[], string[]];
    expect(jan[1]).toBe(''); // Jan 1: before the first play
    expect(jan[2]).toBe('0.5');
    expect(jan[3]).toBe('–'); // inside the window, no listening
    expect(feb[27]).toBe('0.1');
    expect(feb[28]).toBe(''); // after the last play
    expect(feb[30]).toBe(''); // 30 February doesn't exist
    expect(feb[32]).toBe('0.1');
  });
});
