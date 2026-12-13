import { COUNTRY_TIME_ZONES, COUNTRY_ZONE_CHOICES } from './countryTimeZones';

/**
 * Time-zone conversion. Spotify stores UTC; stats want the wall-clock time where each play
 * happened. Ingest calls localTimeFor() once per play, so stats never touch Intl themselves.
 */

/** The viewer's own zone, used for plays without a known country. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** IANA zone for an ISO 3166 country code, or undefined if unknown (Spotify uses "ZZ" for unknown). */
export function timeZoneForCountry(country: string | undefined): string | undefined {
  return country ? COUNTRY_TIME_ZONES[country.toUpperCase()] : undefined;
}

/** Every zone of a country that spans several (US, RU, AU…), for overrides; empty for single-zone countries. */
export function zoneChoicesFor(country: string): readonly { zone: string; label: string }[] {
  return COUNTRY_ZONE_CHOICES[country.toUpperCase()] ?? [];
}

export function isValidTimeZone(zone: string): boolean {
  return formatterFor(zone) !== null;
}

/**
 * UTC offset of `zone` at instant `utcMs`, in ms (Oslo in summer: +7,200,000).
 * Offsets are cached per 15-minute bucket: every real zone's offset and DST transitions fall on
 * quarter hours, so the cache is exact. That keeps 500k plays to a few thousand Intl calls.
 */
export function zoneOffsetMs(zone: string, utcMs: number): number {
  const bucket = Math.floor(utcMs / QUARTER_HOUR);
  let cache = offsetCache.get(zone);
  if (!cache) {
    cache = new Map();
    offsetCache.set(zone, cache);
  }
  const cached = cache.get(bucket);
  if (cached !== undefined) return cached;

  const formatter = formatterFor(zone);
  let offset = 0;
  if (formatter) {
    const instant = bucket * QUARTER_HOUR;
    const parts: Record<string, number> = {};
    for (const part of formatter.formatToParts(instant)) parts[part.type] = Number(part.value);
    const wallClockAsUtc = Date.UTC(
      parts.year!,
      parts.month! - 1,
      parts.day!,
      parts.hour!,
      parts.minute!,
      parts.second!,
    );
    offset = wallClockAsUtc - instant;
  }
  cache.set(bucket, offset);
  return offset;
}

/** Wall-clock time in `zone` encoded as epoch ms read in UTC. See Play.localTime. */
export function localTimeFor(utcMs: number, zone: string): number {
  return utcMs + zoneOffsetMs(zone, utcMs);
}

const QUARTER_HOUR = 900_000;
const offsetCache = new Map<string, Map<number, number>>();
const formatters = new Map<string, Intl.DateTimeFormat | null>();

function formatterFor(zone: string): Intl.DateTimeFormat | null {
  let formatter = formatters.get(zone);
  if (formatter === undefined) {
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
      });
    } catch {
      formatter = null;
    }
    formatters.set(zone, formatter);
  }
  return formatter;
}
