import { describe, expect, it } from 'vitest';
import { addMonths, dayIndex, parseDayKey, startOfMonth, startOfWeek } from './time';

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
