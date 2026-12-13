import { num, parseUtcMinute, str } from './fields';
import type { FormatAdapter } from './types';

/**
 * Spotify "Account data" export: StreamingHistory_music_*.json (older: StreamingHistory*.json).
 * Only the last ~12 months, minute-precision end time in UTC, no album/skip/shuffle/platform.
 */
export const spotifyBasicMusic: FormatAdapter = {
  id: 'spotify-basic-music',
  label: 'Spotify account data (music)',
  service: 'spotify',
  fidelity: 'basic',
  filePattern: /^StreamingHistory(_music)?_?\d*\.json$/i,

  matches: (r) => 'endTime' in r && 'msPlayed' in r && 'trackName' in r,

  normalize(r) {
    const endTime = parseUtcMinute(str(r, 'endTime'));
    const trackName = str(r, 'trackName');
    if (endTime === undefined || !trackName) return null;
    return {
      endTime,
      msPlayed: num(r, 'msPlayed') ?? 0,
      kind: 'music',
      source: 'spotify-basic-music',
      trackName,
      artistName: str(r, 'artistName'),
    };
  },
};

/** Spotify "Account data" export, podcasts: StreamingHistory_podcast_*.json. */
export const spotifyBasicPodcast: FormatAdapter = {
  id: 'spotify-basic-podcast',
  label: 'Spotify account data (podcasts)',
  service: 'spotify',
  fidelity: 'basic',
  filePattern: /^StreamingHistory_podcast_\d*\.json$/i,

  matches: (r) => 'endTime' in r && 'msPlayed' in r && 'podcastName' in r,

  normalize(r) {
    const endTime = parseUtcMinute(str(r, 'endTime'));
    const episodeName = str(r, 'episodeName');
    if (endTime === undefined || !episodeName) return null;
    return {
      endTime,
      msPlayed: num(r, 'msPlayed') ?? 0,
      kind: 'podcast',
      source: 'spotify-basic-podcast',
      episodeName,
      showName: str(r, 'podcastName'),
    };
  },
};
