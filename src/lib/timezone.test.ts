import { describe, expect, it } from 'vitest';
import { localHour, localWeekday } from './time';
import { localTimeFor, timeZoneForCountry, zoneOffsetMs } from './timezone';

const HOUR = 3_600_000;

describe('zoneOffsetMs', () => {
  it('follows daylight saving time', () => {
    expect(zoneOffsetMs('Europe/Oslo', Date.UTC(2026, 0, 15, 12))).toBe(1 * HOUR);
    expect(zoneOffsetMs('Europe/Oslo', Date.UTC(2026, 6, 15, 12))).toBe(2 * HOUR);
    expect(zoneOffsetMs('America/New_York', Date.UTC(2026, 0, 15, 12))).toBe(-5 * HOUR);
  });

  it('switches exactly at the DST transition (Europe: 01:00 UTC, last Sunday of March)', () => {
    expect(zoneOffsetMs('Europe/Oslo', Date.UTC(2026, 2, 29, 0, 59))).toBe(1 * HOUR);
    expect(zoneOffsetMs('Europe/Oslo', Date.UTC(2026, 2, 29, 1, 0))).toBe(2 * HOUR);
  });

  it('handles half-hour zones', () => {
    expect(zoneOffsetMs('Asia/Kolkata', Date.UTC(2026, 0, 15, 12))).toBe(5.5 * HOUR);
  });

  it('treats an unknown zone as UTC instead of throwing', () => {
    expect(zoneOffsetMs('Not/AZone', Date.UTC(2026, 0, 15))).toBe(0);
  });
});

describe('localTimeFor', () => {
  it('gives the wall-clock hour where the play happened', () => {
    // 21:30 UTC on a July evening is 23:30 in Rome.
    const local = localTimeFor(Date.UTC(2026, 6, 1, 21, 30), 'Europe/Rome');
    expect(localHour(local)).toBe(23);
    expect(localWeekday(local)).toBe(2); // Wednesday, with Monday = 0
  });
});

describe('timeZoneForCountry', () => {
  it('maps countries, uses the main zone for multi-zone ones, and ignores unknowns', () => {
    expect(timeZoneForCountry('IT')).toBe('Europe/Rome');
    expect(timeZoneForCountry('no')).toBe('Europe/Oslo');
    expect(timeZoneForCountry('US')).toBe('America/New_York');
    expect(timeZoneForCountry('ZZ')).toBeUndefined();
    expect(timeZoneForCountry(undefined)).toBeUndefined();
  });
});
