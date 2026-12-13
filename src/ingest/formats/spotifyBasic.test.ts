import { describe, expect, it } from 'vitest';
import { spotifyBasicMusic, spotifyBasicPodcast } from './spotifyBasic';

describe('spotifyBasicMusic', () => {
  const record = { endTime: '2024-01-15 18:23', artistName: 'A', trackName: 'T', msPlayed: 1234 };

  it('reads endTime as UTC', () => {
    expect(spotifyBasicMusic.normalize(record)).toEqual({
      endTime: Date.UTC(2024, 0, 15, 18, 23),
      msPlayed: 1234,
      kind: 'music',
      source: 'spotify-basic-music',
      trackName: 'T',
      artistName: 'A',
    });
  });

  it('does not claim podcast records', () => {
    expect(spotifyBasicMusic.matches({ endTime: 'x', podcastName: 'P', episodeName: 'E', msPlayed: 1 })).toBe(false);
  });
});

describe('spotifyBasicPodcast', () => {
  it('normalizes a podcast record', () => {
    const play = spotifyBasicPodcast.normalize({
      endTime: '2024-01-15 07:05',
      podcastName: 'Show',
      episodeName: 'Ep',
      msPlayed: 600_000,
    });
    expect(play).toMatchObject({ kind: 'podcast', showName: 'Show', episodeName: 'Ep', msPlayed: 600_000 });
  });
});
