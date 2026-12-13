import type { Play } from '@/core/types';
import { DAY_MS, dayIndex } from '@/lib/time';

/** A run of consecutive calendar days. `start` and `end` are local midnights, inclusive. */
export interface DayRun {
  start: number;
  end: number;
  days: number;
}

export interface StreaksResult {
  /** Longest run of days with listening; the most recent one wins a tie. */
  longest: DayRun | null;
  /** The run that ends on the last listening day in the slice ("current" for a fresh export). */
  latest: DayRun | null;
  /** Longest run of days WITHOUT listening between two listening days. */
  longestBreak: DayRun | null;
  activeDays: number;
  /** Days from the first to the last listening day, inclusive. */
  spanDays: number;
}

/**
 * Listening streaks on local calendar days. A day counts when it has at least one stream
 * (a play at or above the count threshold), so a lone 3-second skip doesn't keep a streak alive.
 */
export function computeStreaks(plays: readonly Play[], countThresholdMs: number): StreaksResult {
  const daySet = new Set<number>();
  for (const p of plays) {
    if (p.msPlayed > 0 && p.msPlayed >= countThresholdMs) daySet.add(dayIndex(p.localTime));
  }
  const days = [...daySet].sort((a, b) => a - b);
  if (days.length === 0) {
    return { longest: null, latest: null, longestBreak: null, activeDays: 0, spanDays: 0 };
  }

  const runs: DayRun[] = [];
  let runStart = days[0]!;
  for (let i = 1; i <= days.length; i++) {
    const prev = days[i - 1]!;
    const day = days[i];
    if (day !== undefined && day === prev + 1) continue;
    runs.push(run(runStart, prev));
    if (day !== undefined) runStart = day;
  }

  let longest = runs[0]!;
  for (const r of runs) if (r.days >= longest.days) longest = r;

  let longestBreak: DayRun | null = null;
  for (let i = 1; i < runs.length; i++) {
    const gap = run(dayIndex(runs[i - 1]!.end) + 1, dayIndex(runs[i]!.start) - 1);
    if (!longestBreak || gap.days >= longestBreak.days) longestBreak = gap;
  }

  return {
    longest,
    latest: runs[runs.length - 1]!,
    longestBreak,
    activeDays: days.length,
    spanDays: days[days.length - 1]! - days[0]! + 1,
  };
}

function run(firstDay: number, lastDay: number): DayRun {
  return { start: firstDay * DAY_MS, end: lastDay * DAY_MS, days: lastDay - firstDay + 1 };
}
