import type { RawRecord } from './types';

/** Typed readers for untrusted JSON. Export fields are often null, so null and '' become undefined. */

export function str(r: RawRecord, key: string): string | undefined {
  const v = r[key];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

export function num(r: RawRecord, key: string): number | undefined {
  const v = r[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

export function bool(r: RawRecord, key: string): boolean | undefined {
  const v = r[key];
  return typeof v === 'boolean' ? v : undefined;
}

/** Parses "YYYY-MM-DD HH:mm" (the basic export's endTime, in UTC) to epoch ms. */
export function parseUtcMinute(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!m) return undefined;
  const [, y, mo, d, h, mi, s] = m;
  return Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? 0));
}

/** Parses an ISO 8601 timestamp to epoch ms. */
export function parseIso(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : undefined;
}
