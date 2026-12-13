import type { Play } from '@/core/types';
import { dayKey } from '@/lib/time';

export interface SummaryResult {
  /** All listening time, every millisecond, including short plays. */
  totalMs: number;
  musicMs: number;
  podcastMs: number;
  audiobookMs: number;
  /** Plays at or above the count threshold. */
  streams: number;
  /** Distinct artists / tracks / podcasts among counted streams. */
  artists: number;
  tracks: number;
  shows: number;
  /** Calendar days (local time where played) with at least one play. */
  activeDays: number;
  /** Local time of the first and last play. */
  first: number | null;
  last: number | null;
}

export function computeSummary(plays: readonly Play[], countThresholdMs: number): SummaryResult {
  const artists = new Set<string>();
  const tracks = new Set<string>();
  const shows = new Set<string>();
  const days = new Set<string>();
  const result: SummaryResult = {
    totalMs: 0,
    musicMs: 0,
    podcastMs: 0,
    audiobookMs: 0,
    streams: 0,
    artists: 0,
    tracks: 0,
    shows: 0,
    activeDays: 0,
    first: null,
    last: null,
  };

  for (const p of plays) {
    result.totalMs += p.msPlayed;
    if (p.kind === 'music') result.musicMs += p.msPlayed;
    else if (p.kind === 'podcast') result.podcastMs += p.msPlayed;
    else result.audiobookMs += p.msPlayed;

    days.add(dayKey(p.localTime));
    if (result.first === null || p.localTime < result.first) result.first = p.localTime;
    if (result.last === null || p.localTime > result.last) result.last = p.localTime;

    if (p.msPlayed < countThresholdMs) continue;
    result.streams++;
    if (p.artistName) artists.add(p.artistName);
    if (p.trackName) tracks.add(`${p.artistName}\u0000${p.trackName}`);
    if (p.showName) shows.add(p.showName);
  }

  result.artists = artists.size;
  result.tracks = tracks.size;
  result.shows = shows.size;
  result.activeDays = days.size;
  return result;
}
