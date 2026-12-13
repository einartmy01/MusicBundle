import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { autoGranularity, computeOverTime } from './compute';

// makePlay sets localTime = endTime, so Date.UTC(...) here reads as local wall-clock time.
const at = (y: number, m: number, d: number, h = 12) => makePlay({ endTime: Date.UTC(y, m - 1, d, h) });

describe('computeOverTime', () => {
  const plays = [
    { ...at(2026, 1, 5), msPlayed: 100_000 },
    { ...at(2026, 1, 5, 20), msPlayed: 10_000 }, // short: time counts, stream doesn't
    { ...at(2026, 3, 2), msPlayed: 50_000 },
  ];
  const r = computeOverTime(plays, 30_000);

  it('buckets by month and fills empty months with zeros', () => {
    expect(r.month.map((b) => [new Date(b.start).toISOString().slice(0, 7), b.ms, b.streams])).toEqual([
      ['2026-01', 110_000, 1],
      ['2026-02', 0, 0],
      ['2026-03', 50_000, 1],
    ]);
    expect(r.totalMs).toBe(160_000);
  });

  it('starts weeks on Monday', () => {
    // 5 Jan 2026 is a Monday; 2 Mar 2026 is a Monday.
    expect(new Date(r.week[0]!.start).toISOString().slice(0, 10)).toBe('2026-01-05');
    expect(r.week).toHaveLength(9);
    expect(r.week.at(-1)!.ms).toBe(50_000);
  });

  it('has one bucket per day, consecutive', () => {
    expect(r.day).toHaveLength(57); // 5 Jan to 2 Mar inclusive
    expect(r.day[1]!.ms).toBe(0);
  });

  it('picks days for short slices, weeks for a year, months beyond', () => {
    expect(autoGranularity(computeOverTime([at(2026, 7, 10), at(2026, 7, 17)], 0))).toBe('day');
    expect(autoGranularity(computeOverTime([at(2026, 1, 1), at(2026, 9, 1)], 0))).toBe('week');
    expect(autoGranularity(computeOverTime([at(2024, 1, 1), at(2026, 9, 1)], 0))).toBe('month');
  });

  it('handles an empty slice', () => {
    expect(computeOverTime([], 0)).toEqual({ day: [], week: [], month: [], totalMs: 0 });
  });
});
