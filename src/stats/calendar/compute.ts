import type { Play } from '@/core/types';
import { DAY_MS, dayIndex, localYear } from '@/lib/time';

export interface CalendarDay {
  /** Every millisecond played that day. */
  ms: number;
  /** Plays at or above the count threshold. */
  streams: number;
}

export interface CalendarResult {
  /** Local midnight → that day's listening. Only days with plays. */
  days: Map<number, CalendarDay>;
  /** Local midnights of the first and last day with plays in the slice. */
  first: number;
  last: number;
  /** Local years with plays, ascending. */
  years: number[];
  /**
   * Top of the colour scale: the 95th percentile of days with listening, so one marathon day
   * doesn't wash every other day out. Days above it get the darkest step.
   */
  scaleMax: number;
  totalMs: number;
}

/**
 * Listening per local calendar day (the day a play ended, like streaks), for a GitHub-style
 * calendar. Days are where-played local days, via Play.localTime.
 */
export function computeCalendar(plays: readonly Play[], countThresholdMs: number): CalendarResult {
  const days = new Map<number, CalendarDay>();
  let totalMs = 0;
  for (const p of plays) {
    const day = dayIndex(p.localTime) * DAY_MS;
    let entry = days.get(day);
    if (!entry) {
      entry = { ms: 0, streams: 0 };
      days.set(day, entry);
    }
    entry.ms += p.msPlayed;
    if (p.msPlayed > 0 && p.msPlayed >= countThresholdMs) entry.streams++;
    totalMs += p.msPlayed;
  }

  const keys = [...days.keys()].sort((a, b) => a - b);
  const listened = [...days.values()].map((d) => d.ms).filter((ms) => ms > 0).sort((a, b) => a - b);
  const first = keys[0] ?? 0;
  const last = keys[keys.length - 1] ?? 0;
  const years: number[] = [];
  if (keys.length > 0) for (let y = localYear(first); y <= localYear(last); y++) years.push(y);

  return {
    days,
    first,
    last,
    years: years.filter((y) => keys.some((k) => localYear(k) === y)),
    scaleMax: listened[Math.max(0, Math.ceil(listened.length * 0.95) - 1)] ?? 0,
    totalMs,
  };
}

/** The days a year's calendar covers: that year, clipped to the slice's first and last day. */
export function calendarWindow(result: CalendarResult, year: number): { from: number; to: number } {
  return {
    from: Math.max(Date.UTC(year, 0, 1), result.first),
    to: Math.min(Date.UTC(year, 11, 31), result.last),
  };
}
