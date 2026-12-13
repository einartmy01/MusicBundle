import { describe, expect, it } from 'vitest';
import { snapTicks, timeTicks, valueTicks } from './timeAxis';

const d = (y: number, m: number, day = 1, h = 0) => Date.UTC(y, m - 1, day, h);
const labels = (ticks: { label: string }[]) => ticks.map((t) => t.label);

describe('timeTicks', () => {
  it('labels each day of a short trip', () => {
    expect(labels(timeTicks(d(2025, 7, 10, 9), d(2025, 7, 13, 22)))).toEqual(['Jul 10', 'Jul 11', 'Jul 12', 'Jul 13']);
  });

  it('labels Mondays for a few months', () => {
    expect(labels(timeTicks(d(2026, 3, 1), d(2026, 3, 31))).slice(0, 2)).toEqual(['Mar 2', 'Mar 9']);
  });

  it('labels months for a year, with the year on January', () => {
    expect(labels(timeTicks(d(2025, 11, 15), d(2026, 3, 1)))).toEqual(['Dec', '2026', 'Feb', 'Mar']);
  });

  it('labels quarters for a few years, years beyond, and includes a start just after midnight', () => {
    expect(labels(timeTicks(d(2024, 1, 1, 0) + 17 * 60_000, d(2025, 12, 31))).slice(0, 3)).toEqual(['2024', 'Apr', 'Jul']);
    expect(labels(timeTicks(d(2014, 1, 1), d(2026, 6, 1)))).toEqual(
      ['2014', '2016', '2018', '2020', '2022', '2024', '2026'],
    );
  });

  it('never goes finer than the data', () => {
    expect(labels(timeTicks(d(2026, 1, 1), d(2026, 2, 1), 'month'))).toEqual(['2026', 'Feb']);
  });
});

describe('snapTicks', () => {
  it('puts month ticks on the first weekly point of each month', () => {
    const weeks = [d(2026, 1, 26), d(2026, 2, 2), d(2026, 2, 9), d(2026, 3, 2)];
    const map = snapTicks(weeks, [
      { at: d(2026, 2, 1), label: 'Feb' },
      { at: d(2026, 3, 1), label: 'Mar' },
    ]);
    expect([...map]).toEqual([
      [d(2026, 2, 2), 'Feb'],
      [d(2026, 3, 2), 'Mar'],
    ]);
  });
});

describe('valueTicks', () => {
  it('uses round 1-2-2.5-5 steps from zero and covers the maximum', () => {
    expect(valueTicks(2.77)).toEqual([0, 1, 2, 3]);
    expect(valueTicks(58.7)).toEqual([0, 20, 40, 60]);
    expect(valueTicks(0.42)).toEqual([0, 0.2, 0.4, 0.6]);
    expect(valueTicks(100)).toEqual([0, 25, 50, 75, 100]);
    expect(valueTicks(0)).toEqual([0, 1]);
  });
});
