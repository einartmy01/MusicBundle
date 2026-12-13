import { describe, expect, it } from 'vitest';
import { ingest } from '@/ingest/ingest';
import { generateSampleExtended } from './generateSample';

describe('generateSampleExtended', () => {
  it('is deterministic for a seed', () => {
    const a = generateSampleExtended({ start: '2026-01-01', end: '2026-01-31' });
    const b = generateSampleExtended({ start: '2026-01-01', end: '2026-01-31' });
    expect(a).toEqual(b);
  });

  it('flows through the real ingest pipeline with full extended capabilities', () => {
    const records = generateSampleExtended({ start: '2026-01-01', end: '2026-03-31' });
    const ds = ingest([{ name: 'sample.json', data: records }]);
    const report = ds.files[0]!;

    expect(report.format).toBe('spotify-extended');
    expect(report.plays + report.dropped).toBe(records.length);
    expect(report.plays).toBeGreaterThan(1000);
    const caps = ['music', 'podcast', 'album', 'skipped', 'shuffle', 'platform', 'country', 'reason', 'offline', 'incognito'] as const;
    for (const cap of caps) {
      expect(ds.capabilities.has(cap), cap).toBe(true);
    }
  });
});
