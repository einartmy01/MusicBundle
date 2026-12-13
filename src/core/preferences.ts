import { isValidTimeZone } from '@/lib/timezone';
import { DEFAULT_SETTINGS, type Settings } from './settings';

/**
 * Everything the user can change in the settings panel. Saved in localStorage, so the parser
 * below has to accept anything (old versions, hand edits) and fall back field by field.
 */
export interface Preferences {
  settings: Settings;
  timeZone: TimeZoneOptions;
  theme: ThemeChoice;
}

export type ThemeChoice = 'system' | 'light' | 'dark';

/** How each play gets its local time. Only ingest's localize step reads this. */
export interface TimeZoneOptions {
  /**
   * 'played': the zone of the country the play connected from (default; a trip to Japan shows
   * Japanese hours). 'mine': the viewer's own zone for every play.
   */
  mode: 'played' | 'mine';
  /** Country code → IANA zone for countries with several zones, e.g. { US: 'America/Los_Angeles' }. */
  overrides: Readonly<Record<string, string>>;
}

export const DEFAULT_TIME_ZONE_OPTIONS: TimeZoneOptions = { mode: 'played', overrides: {} };

export const DEFAULT_PREFERENCES: Preferences = {
  settings: DEFAULT_SETTINGS,
  timeZone: DEFAULT_TIME_ZONE_OPTIONS,
  theme: 'system',
};

/** Choices offered in the settings panel. Parsing accepts any whole number in range. */
export const COUNT_THRESHOLD_SECONDS = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120] as const;
export const TOP_N_CHOICES = [5, 10, 15, 20, 25, 50] as const;
const MAX_THRESHOLD_MS = 600_000;
const MAX_TOP_N = 100;

export function parsePreferences(raw: unknown): Preferences {
  const value = asObject(raw);
  const settings = asObject(value.settings);
  const timeZone = asObject(value.timeZone);
  const overrides: Record<string, string> = {};
  for (const [code, zone] of Object.entries(asObject(timeZone.overrides))) {
    if (/^[A-Z]{2}$/.test(code) && typeof zone === 'string' && isValidTimeZone(zone)) overrides[code] = zone;
  }
  return {
    settings: {
      countThresholdMs: intIn(settings.countThresholdMs, 0, MAX_THRESHOLD_MS) ?? DEFAULT_SETTINGS.countThresholdMs,
      topN: intIn(settings.topN, 1, MAX_TOP_N) ?? DEFAULT_SETTINGS.topN,
    },
    timeZone: {
      mode: timeZone.mode === 'mine' ? 'mine' : 'played',
      overrides,
    },
    theme: value.theme === 'light' || value.theme === 'dark' ? value.theme : 'system',
  };
}

function asObject(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function intIn(v: unknown, min: number, max: number): number | undefined {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : undefined;
}
