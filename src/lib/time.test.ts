import { describe, expect, it } from 'vitest';
import {
  addMonths,
  dayIndex,
  granularityForDays,
  nextPeriod,
  parseDayKey,
  periodStarts,
  startOfMonth,
  startOfPeriod,
  startOfWeek,
} from './time';

const iso = (t: number) => new Date(t).toISOString();

describe('calendar helpers on local-as-UTC times', () => {
  it('starts weeks on Monday, also from a Sunday', () => {
    expect(iso(startOfWeek(Date.UTC(2026, 2, 8, 23)))).toBe('2026-03-02T00:00:00.000Z'); // Sun → Mon
    expect(iso(startOfWeek(Date.UTC(2026, 2, 2, 0)))).toBe('2026-03-02T00:00:00.000Z');
  });

  it('steps months across year ends', () => {
    expect(iso(addMonths(startOfMonth(Date.UTC(2025, 11, 31)), 1))).toBe('2026-01-01T00:00:00.000Z');
  });

  it('gives consecutive days consecutive indexes', () => {
    expect(dayIndex(Date.UTC(2026, 0, 2, 0, 0)) - dayIndex(Date.UTC(2026, 0, 1, 23, 59))).toBe(1);
  });

  it('parses day keys and rejects impossible dates', () => {
    expect(parseDayKey('2026-07-10')).toBe(Date.UTC(2026, 6, 10));
    expect(parseDayKey('2026-02-30')).toBeUndefined();
    expect(parseDayKey('July 10')).toBeUndefined();
  });
});

describe('periods', () => {
  it('finds the start of the containing day, week or month', () => {
    const t = Date.UTC(2026, 2, 8, 23); // Sunday 8 March
    expect(iso(startOfPeriod(t, 'day')).slice(0, 10)).toBe('2026-03-08');
    expect(iso(startOfPeriod(t, 'week')).slice(0, 10)).toBe('2026-03-02');
    expect(iso(startOfPeriod(t, 'month')).slice(0, 10)).toBe('2026-03-01');
  });

  it('steps to the next period', () => {
    expect(iso(nextPeriod(Date.UTC(2026, 0, 31), 'day')).slice(0, 10)).toBe('2026-02-01');
    expect(iso(nextPeriod(Date.UTC(2026, 2, 2), 'week')).slice(0, 10)).toBe('2026-03-09');
    expect(iso(nextPeriod(Date.UTC(2025, 11, 1), 'month')).slice(0, 10)).toBe('2026-01-01');
  });

  it('lists every period between two times, empty ones included', () => {
    const starts = periodStarts(Date.UTC(2025, 10, 20, 15), Date.UTC(2026, 1, 2), 'month');
    expect(starts.map((t) => iso(t).slice(0, 7))).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(periodStarts(Date.UTC(2026, 0, 5, 9), Date.UTC(2026, 0, 5, 22), 'day')).toHaveLength(1);
  });

  it('picks days for a trip, weeks for a year, months beyond', () => {
    expect(granularityForDays(10)).toBe('day');
    expect(granularityForDays(300)).toBe('week');
    expect(granularityForDays(900)).toBe('month');
  });
});
