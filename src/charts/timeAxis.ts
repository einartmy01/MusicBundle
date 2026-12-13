import { formatLocalDayMonth, formatLocalMonthShort } from '@/lib/format';
import { addMonths, DAY_MS, localYear, startOfDay, startOfMonth, startOfWeek } from '@/lib/time';

export type TimeUnit = 'day' | 'week' | 'month';

export interface TimeTick {
  /** Local time (Play.localTime scale) the tick marks. */
  at: number;
  label: string;
}

/**
 * Readable ticks for a local time span: days for a week or two, Mondays for a few months,
 * months for about a year, quarters for a few years, then years. Never finer than `minUnit`
 * (the data's own granularity), so a monthly chart never gets day labels.
 */
export function timeTicks(startTime: number, end: number, minUnit: TimeUnit = 'day'): TimeTick[] {
  // Whole days: a span starting at 00:17 on Jan 1 still gets its "Jan 1" / year tick.
  const start = startOfDay(startTime);
  const spanDays = (end - start) / DAY_MS + 1;
  const rank = { day: 0, week: 1, month: 2 }[minUnit];
  const ticks: TimeTick[] = [];

  if (spanDays <= 14 && rank <= 0) {
    for (let t = startOfDay(start); t <= end; t += DAY_MS) ticks.push({ at: t, label: formatLocalDayMonth(t) });
  } else if (spanDays <= 92 && rank <= 1) {
    for (let t = startOfWeek(start); t <= end; t += 7 * DAY_MS) {
      if (t >= start) ticks.push({ at: t, label: formatLocalDayMonth(t) });
    }
  } else if (spanDays <= 1100) {
    const step = spanDays <= 400 ? 1 : 3;
    for (let t = startOfMonth(start); t <= end; t = addMonths(t, 1)) {
      const month = new Date(t).getUTCMonth();
      if (t < start || month % step !== 0) continue;
      ticks.push({ at: t, label: month === 0 ? String(localYear(t)) : formatLocalMonthShort(t) });
    }
  } else {
    const years = localYear(end) - localYear(start) + 1;
    const step = Math.ceil(years / 12);
    for (let y = localYear(start); y <= localYear(end); y++) {
      const t = Date.UTC(y, 0, 1);
      if (t >= start && (y - localYear(start)) % step === 0) ticks.push({ at: t, label: String(y) });
    }
  }
  return ticks;
}

/**
 * Round value-axis ticks from 0: steps of 1, 2, 2.5 or 5 × 10ⁿ, about `count` intervals,
 * the last tick at or above `max`. [0, 0.5, 1, 1.5, 2, 2.5, 3] rather than [0, 0.7, 1.4…].
 */
export function valueTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let i = 0; i * step < max + step * 1e-9; i++) ticks.push(Number((i * step).toPrecision(12)));
  if (ticks[ticks.length - 1]! < max) ticks.push(Number((ticks.length * step).toPrecision(12)));
  return ticks;
}

/**
 * Snaps ticks to data points on a category axis: each tick goes to the first point starting
 * at or after it (and before the next tick). Returns point start → label.
 */
export function snapTicks(pointStarts: readonly number[], ticks: readonly TimeTick[]): Map<number, string> {
  const out = new Map<number, string>();
  let i = 0;
  ticks.forEach((tick, k) => {
    const nextTick = ticks[k + 1]?.at ?? Infinity;
    while (i < pointStarts.length && pointStarts[i]! < tick.at) i++;
    const start = pointStarts[i];
    if (start !== undefined && start < nextTick && !out.has(start)) out.set(start, tick.label);
  });
  return out;
}
