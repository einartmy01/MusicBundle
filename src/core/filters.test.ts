import { describe, expect, it } from 'vitest';
import { buildDataset } from '@/ingest/ingest';
import { makePlay } from '@/testing/makePlay';
import { applyFilters, DEFAULT_FILTERS, settingsFor } from './filters';
import { DEFAULT_SETTINGS } from './settings';
import type { Play } from './types';

const dataset = (plays: Play[]) =>
  buildDataset([
    {
      report: { name: 't', format: 'spotify-extended', formatLabel: 't', records: plays.length, plays: plays.length, dropped: 0 },
      plays,
    },
  ]);

// Mid-month, mid-day timestamps so year boundaries don't matter unless a test is about them.
const p2024 = makePlay({ endTime: Date.UTC(2024, 5, 15, 12), country: 'NO' });
const p2025 = makePlay({ endTime: Date.UTC(2025, 5, 15, 12), country: 'IT' });
const pod2026 = makePlay({ endTime: Date.UTC(2026, 5, 15, 12), kind: 'podcast', country: 'NO' });
const ds = dataset([p2024, p2025, pod2026]);

describe('applyFilters', () => {
  it('returns everything by default', () => {
    expect(applyFilters(ds, DEFAULT_FILTERS)).toHaveLength(3);
  });

  it('filters by year', () => {
    expect(applyFilters(ds, { ...DEFAULT_FILTERS, range: { kind: 'year', year: 2025 } })).toEqual([p2025]);
  });

  it('uses the local year where the play happened, not the UTC year', () => {
    // 23:30 UTC on New Year's Eve is already 00:30 on 1 January in Oslo.
    const newYearInOslo = makePlay({
      endTime: Date.UTC(2025, 11, 31, 23, 30),
      localTime: Date.UTC(2026, 0, 1, 0, 30),
    });
    const filtered = applyFilters(dataset([newYearInOslo]), {
      ...DEFAULT_FILTERS,
      range: { kind: 'year', year: 2026 },
    });
    expect(filtered).toEqual([newYearInOslo]);
  });

  it('"last 12 months" is relative to the last play, not today', () => {
    expect(applyFilters(ds, { ...DEFAULT_FILTERS, range: { kind: 'last12' } })).toEqual([pod2026]);
  });

  it('excludes content kinds', () => {
    expect(applyFilters(ds, { ...DEFAULT_FILTERS, excludedKinds: ['podcast'] })).toEqual([p2024, p2025]);
  });

  it('filters by country ("what did I play in Italy?")', () => {
    expect(applyFilters(ds, { ...DEFAULT_FILTERS, country: 'IT' })).toEqual([p2025]);
  });
});

describe('settingsFor', () => {
  it('keeps the 30 s count threshold by default and drops it when toggled off', () => {
    expect(settingsFor(DEFAULT_FILTERS).countThresholdMs).toBe(DEFAULT_SETTINGS.countThresholdMs);
    expect(settingsFor({ ...DEFAULT_FILTERS, countThreshold: false }).countThresholdMs).toBe(0);
  });
});

describe('dataset lists for the filter bar', () => {
  it('lists local years and countries by listening time', () => {
    expect(ds.years).toEqual([2024, 2025, 2026]);
    expect(ds.countries.map((c) => c.code)).toEqual(['NO', 'IT']);
  });
});

describe('custom date range', () => {
  it('includes both end days, in local time', () => {
    const trip = [10, 13, 17, 18].map((day) => makePlay({ endTime: Date.UTC(2025, 6, day, 23, 30), country: 'IT' }));
    const filtered = applyFilters(dataset(trip), {
      ...DEFAULT_FILTERS,
      range: { kind: 'custom', from: '2025-07-10', to: '2025-07-17' },
    });
    expect(filtered).toHaveLength(3);
  });

  it('accepts the dates in either order and ignores malformed ones', () => {
    const r = applyFilters(ds, { ...DEFAULT_FILTERS, range: { kind: 'custom', from: '2025-12-31', to: '2025-01-01' } });
    expect(r).toEqual([p2025]);
    expect(applyFilters(ds, { ...DEFAULT_FILTERS, range: { kind: 'custom', from: 'bad', to: '' } })).toHaveLength(3);
  });

  it('records each country’s first and last play (a trip’s dates)', () => {
    expect(ds.countries.find((c) => c.code === 'IT')).toMatchObject({ first: p2025.localTime, last: p2025.localTime });
  });
});
