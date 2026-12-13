/**
 * Calendar helpers. Every function takes a LOCAL time (Play.localTime: wall-clock time where
 * the play happened, encoded as epoch ms read in UTC), so they all use the getUTC* methods.
 * Pass `play.localTime`, never `play.endTime`. Time-zone conversion itself lives in timezone.ts.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** Calendar day, "YYYY-MM-DD". Sorts correctly as a string. */
export function dayKey(local: number): string {
  const d = new Date(local);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Calendar month, "YYYY-MM". */
export function monthKey(local: number): string {
  const d = new Date(local);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export function localYear(local: number): number {
  return new Date(local).getUTCFullYear();
}

/** Start of a calendar year, on the same local-as-UTC scale as Play.localTime. */
export function startOfLocalYear(year: number): number {
  return Date.UTC(year, 0, 1);
}

/** Hour of day, 0-23. */
export function localHour(local: number): number {
  return new Date(local).getUTCHours();
}

/** Weekday with Monday = 0 … Sunday = 6. */
export function localWeekday(local: number): number {
  return (new Date(local).getUTCDay() + 6) % 7;
}

export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

/** Whole days since 1970-01-01 (local calendar). Consecutive days differ by exactly 1. */
export function dayIndex(local: number): number {
  return Math.floor(local / DAY_MS);
}

/** Midnight at the start of the day. */
export function startOfDay(local: number): number {
  return dayIndex(local) * DAY_MS;
}

/** Midnight on the Monday that starts the week. */
export function startOfWeek(local: number): number {
  return startOfDay(local) - localWeekday(local) * DAY_MS;
}

/** Midnight on the 1st of the month. */
export function startOfMonth(local: number): number {
  const d = new Date(local);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

/** The month start `n` months after `monthStart`. */
export function addMonths(monthStart: number, n: number): number {
  const d = new Date(monthStart);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
}

/** "YYYY-MM-DD" → midnight that day, or undefined if malformed. Inverse of dayKey. */
export function parseDayKey(key: string): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return undefined;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dayKey(t) === key ? t : undefined;
}
