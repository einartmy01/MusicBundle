import type { Play } from '@/core/types';
import { addMonths, DAY_MS, startOfDay, startOfMonth, startOfWeek } from '@/lib/time';

export type Granularity = 'day' | 'week' | 'month';

export interface PeriodBucket {
  /** Local midnight that starts the period (day, Monday, or 1st of month). */
  start: number;
  ms: number;
  /** Plays at or above the count threshold. */
  streams: number;
}

/** All three granularities from one pass, so switching between them in the card is instant. */
export interface OverTimeResult {
  day: PeriodBucket[];
  week: PeriodBucket[];
  month: PeriodBucket[];
  totalMs: number;
}

/**
 * Listening per day, week and month (local time where played). Periods without listening
 * are included as zeros, so the time axis is continuous and gaps are visible.
 */
export function computeOverTime(plays: readonly Play[], countThresholdMs: number): OverTimeResult {
  const day = new Map<number, PeriodBucket>();
  const week = new Map<number, PeriodBucket>();
  const month = new Map<number, PeriodBucket>();
  let totalMs = 0;
  let min = Infinity;
  let max = -Infinity;

  for (const p of plays) {
    const t = p.localTime;
    const counted = p.msPlayed >= countThresholdMs ? 1 : 0;
    add(day, startOfDay(t), p.msPlayed, counted);
    add(week, startOfWeek(t), p.msPlayed, counted);
    add(month, startOfMonth(t), p.msPlayed, counted);
    totalMs += p.msPlayed;
    if (t < min) min = t;
    if (t > max) max = t;
  }

  if (plays.length === 0) return { day: [], week: [], month: [], totalMs: 0 };
  return {
    day: fill(day, startOfDay(min), startOfDay(max), (t) => t + DAY_MS),
    week: fill(week, startOfWeek(min), startOfWeek(max), (t) => t + 7 * DAY_MS),
    month: fill(month, startOfMonth(min), startOfMonth(max), (t) => addMonths(t, 1)),
    totalMs,
  };
}

/** The granularity that reads best for the slice: days for a trip, weeks for a year, months beyond. */
export function autoGranularity(result: OverTimeResult): Granularity {
  const days = result.day.length;
  if (days <= 62) return 'day';
  if (days <= 366) return 'week';
  return 'month';
}

function add(map: Map<number, PeriodBucket>, start: number, ms: number, streams: number) {
  const bucket = map.get(start);
  if (bucket) {
    bucket.ms += ms;
    bucket.streams += streams;
  } else {
    map.set(start, { start, ms, streams });
  }
}

function fill(
  map: Map<number, PeriodBucket>,
  first: number,
  last: number,
  next: (t: number) => number,
): PeriodBucket[] {
  const out: PeriodBucket[] = [];
  for (let t = first; t <= last; t = next(t)) out.push(map.get(t) ?? { start: t, ms: 0, streams: 0 });
  return out;
}
