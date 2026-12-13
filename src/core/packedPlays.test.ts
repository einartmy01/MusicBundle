import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { NORMALIZED_FIELDS, packPlays, PLAY_FIELDS, transferablesOf, unpackPlays } from './packedPlays';
import type { NormalizedPlay, Play } from './types';

const plays: Play[] = [
  makePlay({ country: 'IT', timeZone: 'Europe/Rome', localTime: 1_000, skipped: true, shuffle: false }),
  makePlay({ artistName: 'Other', platform: 'iOS', incognito: true }),
  makePlay({
    kind: 'podcast',
    trackName: undefined,
    artistName: undefined,
    albumName: undefined,
    showName: 'Show',
    episodeName: 'Ep 1',
  }),
];

describe('packPlays / unpackPlays', () => {
  it('round-trips plays exactly, leaving undefined fields absent', () => {
    const back = unpackPlays<Play>(packPlays(plays, PLAY_FIELDS), PLAY_FIELDS);
    // makePlay spreads `trackName: undefined` in; the original has the key, the copy doesn't.
    expect(back).toEqual(plays.map((p) => JSON.parse(JSON.stringify(p))));
    expect('trackName' in back[2]!).toBe(false);
    expect(back[0]!.shuffle).toBe(false);
  });

  it('stores each distinct string once', () => {
    const packed = packPlays(plays, PLAY_FIELDS);
    expect(packed.strings.filter((s) => s === 'Song')).toHaveLength(1);
    expect(packed.count).toBe(3);
  });

  it('packs normalized plays without the time-zone fields', () => {
    const normalized: NormalizedPlay[] = plays.map(({ localTime: _, timeZone: __, ...rest }) => rest);
    const packed = packPlays(normalized, NORMALIZED_FIELDS);
    expect(Object.keys(packed.columns)).not.toContain('localTime');
    expect(unpackPlays<NormalizedPlay>(packed, NORMALIZED_FIELDS)[1]).toMatchObject({ artistName: 'Other' });
  });

  it('reads a save that lacks an optional column (an older version) as undefined', () => {
    const packed = packPlays(plays, PLAY_FIELDS);
    delete packed.columns.platform;
    expect(unpackPlays<Play>(packed, PLAY_FIELDS)[1]!.platform).toBeUndefined();
  });

  it('refuses data without a required column', () => {
    const packed = packPlays(plays, PLAY_FIELDS);
    delete packed.columns.endTime;
    expect(() => unpackPlays<Play>(packed, PLAY_FIELDS)).toThrow(/endTime/);
  });

  it('lists one transferable buffer per column', () => {
    const packed = packPlays(plays, PLAY_FIELDS);
    expect(transferablesOf(packed)).toHaveLength(Object.keys(PLAY_FIELDS).length);
  });
});
