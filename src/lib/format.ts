/** Display formatting. One place, so every stat writes numbers and durations the same way. */

import type { Granularity } from './time';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/** 1,284 */
export function formatInt(n: number): string {
  return integer.format(n);
}

/** 1,284 / 12.9K / 4.2M: full below 10,000, compact above. */
export function formatCount(n: number): string {
  return Math.abs(n) < 10_000 ? integer.format(n) : compact.format(n);
}

/** Axis ticks: whole numbers in full or compact, fractions to one decimal ("0", "1.5", "20", "12K"). */
export function formatAxisNumber(n: number): string {
  return Number.isInteger(n) ? formatCount(n) : n.toFixed(1);
}

/** Axis ticks for percentages given as points (0-100): "0%", "12.5%". */
export function formatAxisPercent(points: number): string {
  return `${formatAxisNumber(points)}%`;
}

/** Long durations in whole hours ("1,234 h"); short ones in hours and minutes ("3 h 05 min", "42 min"). */
export function formatDuration(ms: number): string {
  if (ms >= 100 * MS_PER_HOUR) return `${integer.format(ms / MS_PER_HOUR)} h`;
  const totalMinutes = Math.round(ms / MS_PER_MINUTE);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

/** Hours as a bare number for axes and bar labels: "1,234" or "12.5". */
export function formatHours(ms: number): string {
  const h = ms / MS_PER_HOUR;
  return h >= 100 ? integer.format(h) : h.toFixed(1);
}

/** For table cells: "–" for nothing, "<0.1" for a few minutes, else hours to one decimal. */
export function formatHoursCell(ms: number): string {
  if (ms <= 0) return '–';
  return ms < 180_000 ? '<0.1' : formatHours(ms);
}

/** "≈ 51 days" for very long totals; empty string under two days. */
export function formatDurationInDays(ms: number): string {
  const days = ms / (24 * MS_PER_HOUR);
  return days >= 2 ? `≈ ${integer.format(days)} days` : '';
}

const monthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

/** "Nov 2026" */
export function formatMonthYear(ms: number): string {
  return monthYear.format(ms);
}

/** "13 Dec 2026" */
export function formatDate(ms: number): string {
  return fullDate.format(ms);
}

/*
 * Formatting for LOCAL times (Play.localTime and values derived from it, which are wall-clock
 * times encoded as UTC). These read the date in UTC on purpose: never use them for endTime.
 */
const localMonthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const localMonthLong = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const localMonthShort = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const localDate = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const localDayMonth = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const localWeekdayDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** "Mar 2025" */
export function formatLocalMonth(local: number): string {
  return localMonthYear.format(local);
}

/** "March 2025" */
export function formatLocalMonthLong(local: number): string {
  return localMonthLong.format(local);
}

/** "Mar" */
export function formatLocalMonthShort(local: number): string {
  return localMonthShort.format(local);
}

/** "Mar 3, 2025" */
export function formatLocalDate(local: number): string {
  return localDate.format(local);
}

/** "Mar 3" */
export function formatLocalDayMonth(local: number): string {
  return localDayMonth.format(local);
}

/** "Mon, Mar 3, 2025" */
export function formatLocalWeekdayDate(local: number): string {
  return localWeekdayDate.format(local);
}

export const GRANULARITY_LABELS: Record<Granularity, string> = { day: 'Day', week: 'Week', month: 'Month' };

/** A period by its local start: "Mon, Mar 3, 2025" / "Week of Mar 3, 2025" / "March 2025". */
export function formatLocalPeriod(start: number, granularity: Granularity): string {
  switch (granularity) {
    case 'day':
      return formatLocalWeekdayDate(start);
    case 'week':
      return `Week of ${formatLocalDate(start)}`;
    case 'month':
      return formatLocalMonthLong(start);
  }
}

/** "Mar 3 – Apr 18, 2025", or "Dec 28, 2024 – Jan 4, 2025" across years. One day: "Mar 3, 2025". */
export function formatLocalDateRange(start: number, end: number): string {
  if (start === end) return formatLocalDate(start);
  const sameYear = new Date(start).getUTCFullYear() === new Date(end).getUTCFullYear();
  return `${sameYear ? formatLocalDayMonth(start) : formatLocalDate(start)} – ${formatLocalDate(end)}`;
}

/** Monday-first weekday names, matching lib/time localWeekday(). */
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** 7 → "07" (24-hour clock). */
export function formatHour(hour: number): string {
  return String(hour).padStart(2, '0');
}

/** 21 → "21:00–22:00" */
export function formatHourRange(hour: number): string {
  return `${formatHour(hour)}:00–${formatHour((hour + 1) % 24)}:00`;
}

/** "1 day", "14 days" */
export function formatDays(days: number): string {
  return `${formatInt(days)} ${days === 1 ? 'day' : 'days'}`;
}

let regionNames: Intl.DisplayNames | null | undefined;

/** "IT" → "Italy". Falls back to the code for unknown ones (Spotify uses "ZZ" for unknown). */
export function formatCountry(code: string): string {
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
    } catch {
      regionNames = null;
    }
  }
  if (code === 'ZZ') return 'Unknown country';
  try {
    return regionNames?.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** "42%" */
export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}
