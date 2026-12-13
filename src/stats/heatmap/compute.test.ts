import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { computeHeatmap } from './compute';

const MIN = 60_000;

describe('computeHeatmap', () => {
  it('puts a play in its local weekday and hour', () => {
    // Wednesday 1 July 2026, ending 21:40 after 5 minutes → Wed 21:00.
    const r = computeHeatmap([makePlay({ endTime: Date.UTC(2026, 6, 1, 21, 40), msPlayed: 5 * MIN })]);
    expect(r.cells[2]![21]).toBe(5 * MIN);
    expect(r.peak).toEqual({ weekday: 2, hour: 21, ms: 5 * MIN });
    expect(r.max).toBe(5 * MIN);
  });

  it('spreads a long play over the hours it spans, back from its end', () => {
    // 60-minute podcast ending 09:10 → 50 min in 08:00, 10 min in 09:00.
    const r = computeHeatmap([makePlay({ endTime: Date.UTC(2026, 6, 1, 9, 10), msPlayed: 60 * MIN })]);
    expect(r.cells[2]![8]).toBe(50 * MIN);
    expect(r.cells[2]![9]).toBe(10 * MIN);
    expect(r.totalMs).toBe(60 * MIN);
  });

  it('crosses midnight into the previous weekday', () => {
    // Ends Thursday 00:20 after 30 minutes → 10 min on Wednesday 23:00, 20 min on Thursday 00:00.
    const r = computeHeatmap([makePlay({ endTime: Date.UTC(2026, 6, 2, 0, 20), msPlayed: 30 * MIN })]);
    expect(r.cells[2]![23]).toBe(10 * MIN);
    expect(r.cells[3]![0]).toBe(20 * MIN);
  });

  it('handles an empty slice', () => {
    const r = computeHeatmap([]);
    expect(r.peak).toBeNull();
    expect(r.max).toBe(0);
  });
});
