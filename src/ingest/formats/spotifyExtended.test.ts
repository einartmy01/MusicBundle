import { describe, expect, it } from 'vitest';
import { spotifyExtended } from './spotifyExtended';

/** Same shape as testfile.json in the project root. */
const record = {
  ts: '2026-11-01T19:22:10Z',
  username: 'example_user',
  platform: 'iOS',
  ms_played: 214500,
  conn_country: 'NO',
  ip_addr: '0.0.0.0',
  master_metadata_track_name: 'Example Song',
  master_metadata_album_artist_name: 'Example Artist',
  master_metadata_album_album_name: 'Example Album',
  spotify_track_uri: 'spotify:track:0000000000000000000000',
  reason_start: 'clickrow',
  reason_end: 'trackdone',
  shuffle: false,
  skipped: false,
  offline: false,
  incognito_mode: false,
};

describe('spotifyExtended', () => {
  it('recognizes extended records', () => {
    expect(spotifyExtended.matches(record)).toBe(true);
    expect(spotifyExtended.matches({ endTime: 'x', msPlayed: 1, trackName: 'y' })).toBe(false);
  });

  it('normalizes a music record', () => {
    expect(spotifyExtended.normalize(record)).toEqual({
      endTime: Date.UTC(2026, 10, 1, 19, 22, 10),
      msPlayed: 214500,
      kind: 'music',
      source: 'spotify-extended',
      trackName: 'Example Song',
      artistName: 'Example Artist',
      albumName: 'Example Album',
      trackUri: 'spotify:track:0000000000000000000000',
      platform: 'iOS',
      platformRaw: 'iOS',
      country: 'NO',
      reasonStart: 'clickrow',
      reasonEnd: 'trackdone',
      shuffle: false,
      skipped: false,
      offline: false,
      incognito: false,
    });
  });

  it('never keeps personal fields', () => {
    const play = spotifyExtended.normalize(record)!;
    expect(JSON.stringify(play)).not.toContain('example_user');
    expect(JSON.stringify(play)).not.toContain('0.0.0.0');
  });

  it('normalizes a podcast record', () => {
    const play = spotifyExtended.normalize({
      ...record,
      master_metadata_track_name: null,
      master_metadata_album_artist_name: null,
      master_metadata_album_album_name: null,
      spotify_track_uri: null,
      episode_name: 'Ep 1',
      episode_show_name: 'The Show',
      spotify_episode_uri: 'spotify:episode:abc',
    });
    expect(play).toMatchObject({ kind: 'podcast', episodeName: 'Ep 1', showName: 'The Show' });
    expect(play?.artistName).toBeUndefined();
  });

  it('drops records without any content metadata', () => {
    expect(
      spotifyExtended.normalize({ ...record, master_metadata_track_name: null, episode_name: null }),
    ).toBeNull();
  });

  it('treats null flags as unknown, not false', () => {
    const play = spotifyExtended.normalize({ ...record, skipped: null, shuffle: null });
    expect(play?.skipped).toBeUndefined();
    expect(play?.shuffle).toBeUndefined();
  });
});
