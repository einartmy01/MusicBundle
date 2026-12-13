import { describe, expect, it } from 'vitest';
import { buildDataset, ingest, normalizeSource, summarize } from './ingest';

const extended = (ts: string, track = 'Song') => ({
  ts,
  ms_played: 200_000,
  master_metadata_track_name: track,
  master_metadata_album_artist_name: 'Artist',
  master_metadata_album_album_name: 'Album',
  spotify_track_uri: `spotify:track:${track}`,
  skipped: false,
});

const basic = (endTime: string, track = 'Song') => ({
  endTime,
  artistName: 'Artist',
  trackName: track,
  msPlayed: 200_000,
});

describe('ingest', () => {
  it('accepts a single object as well as an array (like testfile.json)', () => {
    const ds = ingest([{ name: 'one.json', data: extended('2026-11-01T19:22:10Z') }]);
    expect(ds.plays).toHaveLength(1);
    expect(ds.files[0]).toMatchObject({ format: 'spotify-extended', records: 1, plays: 1 });
  });

  it('sorts plays and reports the range', () => {
    const ds = ingest([
      { name: 'a.json', data: [extended('2026-02-01T00:00:00Z'), extended('2026-01-01T00:00:00Z')] },
    ]);
    expect(ds.plays.map((p) => p.endTime)).toEqual([
      Date.UTC(2026, 0, 1),
      Date.UTC(2026, 1, 1),
    ]);
    expect(ds.range).toEqual({ start: Date.UTC(2026, 0, 1), end: Date.UTC(2026, 1, 1) });
  });

  it('reports unrecognized files and upstream errors without failing', () => {
    const ds = ingest([
      { name: 'Userdata.json', data: { country: 'NO' } },
      { name: 'broken.json', data: null, error: 'Could not parse JSON' },
    ]);
    expect(ds.plays).toHaveLength(0);
    expect(ds.files.map((f) => f.error)).toEqual([
      'Not a recognized listening-history file.',
      'Could not parse JSON',
    ]);
    expect(ds.range).toBeNull();
  });

  it('removes duplicates when the same file is loaded twice', () => {
    const data = [extended('2026-01-01T00:00:00Z'), extended('2026-01-02T00:00:00Z')];
    const ds = ingest([
      { name: 'a.json', data },
      { name: 'a copy.json', data },
    ]);
    expect(ds.plays).toHaveLength(2);
    expect(ds.notes[0]).toMatch(/2 duplicate plays removed/);
  });

  it('prefers the extended export where it overlaps the basic one, keeps newer basic plays', () => {
    const ds = ingest([
      { name: 'Streaming_History_Audio_2025.json', data: [extended('2026-01-10T12:00:00Z')] },
      {
        name: 'StreamingHistory_music_0.json',
        data: [basic('2026-01-10 12:00'), basic('2026-03-01 08:00', 'Newer')],
      },
    ]);
    expect(ds.plays.map((p) => [p.source, p.trackName])).toEqual([
      ['spotify-extended', 'Song'],
      ['spotify-basic-music', 'Newer'],
    ]);
    expect(ds.notes.join(' ')).toMatch(/1 plays from the account-data export were skipped/);
  });

  it('gives each play the local time of the country it was played in', () => {
    const ds = ingest(
      [
        {
          name: 'e.json',
          data: [
            { ...extended('2026-07-01T21:30:00Z', 'Rome'), conn_country: 'IT' },
            { ...extended('2026-07-01T21:30:00Z', 'Unknown'), conn_country: 'ZZ' },
          ],
        },
      ],
      { viewerTimeZone: 'Asia/Tokyo' },
    );
    const byTrack = Object.fromEntries(ds.plays.map((p) => [p.trackName, p]));
    expect(byTrack.Rome).toMatchObject({ timeZone: 'Europe/Rome', localTime: Date.UTC(2026, 6, 1, 23, 30) });
    // Unknown country and no country fall back to the viewer's zone (Tokyo, UTC+9, here).
    expect(byTrack.Unknown).toMatchObject({ timeZone: 'Asia/Tokyo', localTime: Date.UTC(2026, 6, 2, 6, 30) });
    expect(ds.notes.join(' ')).toMatch(/local time of the country/);
  });

  it('detects capabilities from the data', () => {
    const ext = ingest([{ name: 'e.json', data: [extended('2026-01-01T00:00:00Z')] }]);
    expect(ext.capabilities.has('album')).toBe(true);
    expect(ext.capabilities.has('skipped')).toBe(true);

    const bas = ingest([{ name: 'b.json', data: [basic('2026-01-01 00:00')] }]);
    expect(bas.capabilities.has('music')).toBe(true);
    expect(bas.capabilities.has('album')).toBe(false);
    expect(bas.capabilities.has('skipped')).toBe(false);
  });

  describe('time-zone options', () => {
    const tripData = [
      { ...extended('2026-07-01T21:30:00Z', 'Rome'), conn_country: 'IT' },
      { ...extended('2026-07-01T21:30:00Z', 'LA'), conn_country: 'US' },
    ];
    const parts = [normalizeSource({ name: 'e.json', data: tripData })];
    const byTrack = (ds: ReturnType<typeof buildDataset>) => Object.fromEntries(ds.plays.map((p) => [p.trackName, p]));

    it("uses a country's most populous zone by default, and names it in a note", () => {
      const ds = buildDataset(parts, { viewerTimeZone: 'Europe/Oslo' });
      expect(byTrack(ds).LA).toMatchObject({ timeZone: 'America/New_York', localTime: Date.UTC(2026, 6, 1, 17, 30) });
      expect(ds.notes.join(' ')).toMatch(/United States: New York time.*change it under Settings/);
    });

    it('applies a per-country override', () => {
      const ds = buildDataset(parts, {
        viewerTimeZone: 'Europe/Oslo',
        timeZone: { mode: 'played', overrides: { US: 'America/Los_Angeles' } },
      });
      expect(byTrack(ds).LA).toMatchObject({ timeZone: 'America/Los_Angeles', localTime: Date.UTC(2026, 6, 1, 14, 30) });
      expect(ds.notes.join(' ')).toMatch(/United States: Los Angeles time/);
    });

    it("puts every play on the viewer's clock in 'mine' mode", () => {
      const ds = buildDataset(parts, { viewerTimeZone: 'Asia/Tokyo', timeZone: { mode: 'mine', overrides: {} } });
      for (const p of ds.plays) expect(p).toMatchObject({ timeZone: 'Asia/Tokyo', localTime: Date.UTC(2026, 6, 2, 6, 30) });
      expect(ds.notes).toContain('Hours and days use your time zone (Asia/Tokyo) for every play, wherever it happened.');
      // The country filter still works: the plays keep their country.
      expect(ds.countries.map((c) => c.code).sort()).toEqual(['IT', 'US']);
    });

    it('leaves the normalized sources untouched, so they can be re-localized', () => {
      buildDataset(parts, { timeZone: { mode: 'mine', overrides: {} } });
      expect('localTime' in parts[0]!.plays[0]!).toBe(false);
    });
  });

  it('summarize: dataset facts for already-localized plays', () => {
    const ds = summarize([
      { ...ingest([{ name: 'a', data: extended('2025-12-31T23:30:00Z') }]).plays[0]!, country: 'NO', localTime: Date.UTC(2026, 0, 1, 0, 30) },
    ]);
    expect(ds.years).toEqual([2026]);
    expect(ds.countries).toMatchObject([{ code: 'NO' }]);
    expect(ds.notes).toEqual([]);
  });
});
