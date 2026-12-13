import { DAY_MS, parseDayKey, startOfLocalYear } from '@/lib/time';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import type { ContentKind, Dataset, Play } from './types';

/**
 * Global filters: one row above the dashboard, applied once, and every stat sees the
 * same filtered slice, so the numbers always agree.
 */
export type RangePreset =
  | { kind: 'all' }
  /** The 12 months before the dataset's LAST play (not before today: exports are often old). */
  | { kind: 'last12' }
  /** A calendar year in the local time where each play happened. */
  | { kind: 'year'; year: number }
  /** Inclusive local calendar days, "YYYY-MM-DD" (e.g. the days of a trip). */
  | { kind: 'custom'; from: string; to: string };

export interface Filters {
  range: RangePreset;
  /** Content kinds to leave out. Stored as exclusions so "everything" needs no knowledge of the data. */
  excludedKinds: ContentKind[];
  /** Only plays connected from this country (ISO code, e.g. "IT"), or null for all. */
  country: string | null;
  /**
   * When true (default), counts (streams, unique tracks…) only include plays of at least
   * Settings.countThresholdMs (30 s, like Spotify, unless changed). When false, every play counts.
   * Listening time always includes everything, and short plays stay in the slice so
   * skip stats keep working.
   */
  countThreshold: boolean;
}

export const DEFAULT_FILTERS: Filters = {
  range: { kind: 'all' },
  excludedKinds: [],
  country: null,
  countThreshold: true,
};

/** The user's settings as adjusted by the filter row (currently: the count-threshold toggle). */
export function settingsFor(filters: Filters, base: Settings = DEFAULT_SETTINGS): Settings {
  return filters.countThreshold ? base : { ...base, countThresholdMs: 0 };
}

/**
 * Resolves a preset to a half-open [from, to) window, or null for no limit.
 * `field` says which Play time the window applies to.
 */
export function resolveRange(
  preset: RangePreset,
  dataRange: Dataset['range'],
): { from: number; to: number; field: 'endTime' | 'localTime' } | null {
  switch (preset.kind) {
    case 'all':
      return null;
    case 'last12': {
      if (!dataRange) return null;
      const to = dataRange.end + 1;
      const from = new Date(to);
      from.setUTCFullYear(from.getUTCFullYear() - 1);
      return { from: from.getTime(), to, field: 'endTime' };
    }
    case 'year':
      return {
        from: startOfLocalYear(preset.year),
        to: startOfLocalYear(preset.year + 1),
        field: 'localTime',
      };
    case 'custom': {
      const a = parseDayKey(preset.from);
      const b = parseDayKey(preset.to);
      if (a === undefined || b === undefined) return null;
      return { from: Math.min(a, b), to: Math.max(a, b) + DAY_MS, field: 'localTime' };
    }
  }
}

export function applyFilters(dataset: Dataset, filters: Filters): Play[] {
  const window = resolveRange(filters.range, dataset.range);
  const excluded = new Set(filters.excludedKinds);
  const { country } = filters;
  if (!window && excluded.size === 0 && country === null) return dataset.plays;
  return dataset.plays.filter(
    (p) =>
      !excluded.has(p.kind) &&
      (country === null || p.country === country) &&
      (!window || (p[window.field] >= window.from && p[window.field] < window.to)),
  );
}
