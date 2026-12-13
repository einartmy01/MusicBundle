import type { Play } from '@/core/types';
import { HOUR_MS, localHour, localWeekday } from '@/lib/time';

export interface HeatmapResult {
  /** Listening ms per [weekday (Mon = 0)][hour 0-23], local time where played. */
  cells: number[][];
  totalMs: number;
  max: number;
  peak: { weekday: number; hour: number; ms: number } | null;
}

/**
 * When you listen: hour of day × weekday. Each play's time is spread over the hours it
 * actually spans, counting back from its end time, so a one-hour podcast ending at 09:10
 * fills 08:10–09:10 rather than landing entirely in "09".
 */
export function computeHeatmap(plays: readonly Play[]): HeatmapResult {
  const cells = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  let totalMs = 0;

  for (const p of plays) {
    const end = p.localTime;
    let t = end - p.msPlayed;
    while (t < end) {
      const next = Math.min(end, (Math.floor(t / HOUR_MS) + 1) * HOUR_MS);
      cells[localWeekday(t)]![localHour(t)]! += next - t;
      t = next;
    }
    totalMs += p.msPlayed;
  }

  let peak: HeatmapResult['peak'] = null;
  for (let weekday = 0; weekday < 7; weekday++) {
    for (let hour = 0; hour < 24; hour++) {
      const ms = cells[weekday]![hour]!;
      if (ms > 0 && (peak === null || ms > peak.ms)) peak = { weekday, hour, ms };
    }
  }
  return { cells, totalMs, max: peak?.ms ?? 0, peak };
}
