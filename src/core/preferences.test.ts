import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parsePreferences } from './preferences';

describe('parsePreferences', () => {
  it('falls back to the defaults for nothing or garbage', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('dark')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences([1, 2])).toEqual(DEFAULT_PREFERENCES);
  });

  it('keeps valid values', () => {
    const prefs = {
      settings: { countThresholdMs: 0, topN: 25 },
      timeZone: { mode: 'mine', overrides: { US: 'America/Los_Angeles' } },
      theme: 'dark',
    };
    expect(parsePreferences(prefs)).toEqual(prefs);
  });

  it('replaces bad fields one by one, keeping the good ones', () => {
    const parsed = parsePreferences({
      settings: { countThresholdMs: -5, topN: 20 },
      timeZone: { mode: 'sideways', overrides: { US: 'Mars/Olympus', us: 'America/Denver', AU: 'Australia/Perth' } },
      theme: 'sepia',
    });
    expect(parsed.settings).toEqual({ countThresholdMs: 30_000, topN: 20 });
    expect(parsed.timeZone).toEqual({ mode: 'played', overrides: { AU: 'Australia/Perth' } });
    expect(parsed.theme).toBe('system');
  });

  it('rejects fractional and out-of-range numbers', () => {
    expect(parsePreferences({ settings: { countThresholdMs: 1.5, topN: 0 } }).settings).toEqual(
      DEFAULT_PREFERENCES.settings,
    );
    expect(parsePreferences({ settings: { topN: 1000 } }).settings.topN).toBe(10);
  });
});
