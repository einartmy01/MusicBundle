import type { Play } from '@/core/types';

export interface ArtistSpan {
  artist: string;
  /** Local time of the first stream in the slice. */
  first: number;
  /** Local time of the last stream in the slice. */
  last: number;
  firstTrack?: string;
  ms: number;
}

export interface FirstPlaysResult {
  /** The top artists by listening time, ordered by when they were first played. */
  rows: ArtistSpan[];
  /** Local time span of the whole slice, for the timeline axis. */
  domain: { start: number; end: number } | null;
}

interface Acc {
  ms: number;
  counted: { first: number; last: number; track?: string } | null;
  any: { first: number; last: number; track?: string };
}

/**
 * When each top artist was first (and last) played. Uses streams at or above the count
 * threshold, so an accidental 2-second play doesn't become "the first time you heard them";
 * falls back to any play for artists without one.
 */
export function computeFirstPlays(
  plays: readonly Play[],
  n: number,
  countThresholdMs: number,
): FirstPlaysResult {
  const artists = new Map<string, Acc>();
  let start = Infinity;
  let end = -Infinity;

  for (const p of plays) {
    if (p.localTime < start) start = p.localTime;
    if (p.localTime > end) end = p.localTime;
    if (p.kind !== 'music' || !p.artistName) continue;

    let acc = artists.get(p.artistName);
    if (!acc) {
      acc = { ms: 0, counted: null, any: { first: p.localTime, last: p.localTime, track: p.trackName } };
      artists.set(p.artistName, acc);
    }
    acc.ms += p.msPlayed;
    widen(acc.any, p);
    if (p.msPlayed >= countThresholdMs) {
      if (!acc.counted) acc.counted = { first: p.localTime, last: p.localTime, track: p.trackName };
      else widen(acc.counted, p);
    }
  }

  const rows = [...artists]
    .sort(([, a], [, b]) => b.ms - a.ms)
    .slice(0, n)
    .map(([artist, acc]): ArtistSpan => {
      const span = acc.counted ?? acc.any;
      return { artist, first: span.first, last: span.last, firstTrack: span.track, ms: acc.ms };
    })
    .sort((a, b) => a.first - b.first);

  return { rows, domain: plays.length > 0 ? { start, end } : null };
}

function widen(span: { first: number; last: number; track?: string }, p: Play) {
  if (p.localTime < span.first) {
    span.first = p.localTime;
    span.track = p.trackName;
  }
  if (p.localTime > span.last) span.last = p.localTime;
}
