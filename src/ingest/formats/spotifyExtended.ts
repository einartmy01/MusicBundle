import type { ContentKind, NormalizedPlay } from '@/core/types';
import { platformFamily } from '../platform';
import { bool, num, parseIso, str } from './fields';
import type { FormatAdapter } from './types';

/**
 * Spotify "Extended streaming history": Streaming_History_Audio_*.json and
 * Streaming_History_Video_*.json (older exports: endsong_*.json). Covers the whole account lifetime.
 *
 * Personal fields (username, ip_addr, ip_addr_decrypted, user_agent_decrypted) are deliberately never copied.
 */
export const spotifyExtended: FormatAdapter = {
  id: 'spotify-extended',
  label: 'Spotify extended streaming history',
  service: 'spotify',
  fidelity: 'extended',
  filePattern: /^(Streaming_History_(Audio|Video)_.*|endsong_\d+)\.json$/i,

  matches: (r) => 'ts' in r && 'ms_played' in r,

  normalize(r) {
    const endTime = parseIso(str(r, 'ts'));
    if (endTime === undefined) return null;

    const trackName = str(r, 'master_metadata_track_name');
    const episodeName = str(r, 'episode_name');
    const audiobookTitle = str(r, 'audiobook_title');

    let kind: ContentKind;
    if (audiobookTitle) kind = 'audiobook';
    else if (trackName) kind = 'music';
    else if (episodeName) kind = 'podcast';
    else return null; // No metadata at all: usually zero-length or unavailable content.

    const platformRaw = str(r, 'platform');
    const play: NormalizedPlay = {
      endTime,
      msPlayed: num(r, 'ms_played') ?? 0,
      kind,
      source: 'spotify-extended',
      platform: platformRaw ? platformFamily(platformRaw) : undefined,
      platformRaw,
      country: str(r, 'conn_country'),
      reasonStart: str(r, 'reason_start'),
      reasonEnd: str(r, 'reason_end'),
      shuffle: bool(r, 'shuffle'),
      skipped: bool(r, 'skipped'),
      offline: bool(r, 'offline'),
      incognito: bool(r, 'incognito_mode'),
    };

    if (kind === 'music') {
      play.trackName = trackName;
      play.artistName = str(r, 'master_metadata_album_artist_name');
      play.albumName = str(r, 'master_metadata_album_album_name');
      play.trackUri = str(r, 'spotify_track_uri');
    } else if (kind === 'podcast') {
      play.episodeName = episodeName;
      play.showName = str(r, 'episode_show_name');
      play.episodeUri = str(r, 'spotify_episode_uri');
    } else {
      play.audiobookTitle = audiobookTitle;
      play.chapterTitle = str(r, 'audiobook_chapter_title');
    }
    return play;
  },
};
