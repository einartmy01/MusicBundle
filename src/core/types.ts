/**
 * The normalized data model. Every input format is converted to `Play` at the
 * ingest boundary; nothing downstream (filters, stats, charts) ever sees raw
 * export records or cares which export a play came from.
 */

export type ContentKind = 'music' | 'podcast' | 'audiobook';

/** Identifies the input format a play was read from. Add new ids when adding a format adapter. */
export type FormatId = 'spotify-extended' | 'spotify-basic-music' | 'spotify-basic-podcast';

/** How much detail a format carries. Used to resolve overlap between exports of the same service. */
export type Fidelity = 'extended' | 'basic';

export interface Play {
  /** When playback ENDED, epoch ms (UTC). Both Spotify formats record end time, not start time. */
  endTime: number;
  /**
   * The same instant as wall-clock time WHERE THE PLAY HAPPENED, encoded as epoch ms read in UTC
   * ("local time as if it were UTC"). All hour/day/month/year bucketing uses this, via lib/time.ts.
   * Set by ingest, not by format adapters.
   */
  localTime: number;
  /** IANA zone used for localTime: from `country` when known, else the viewer's own zone. */
  timeZone: string;
  msPlayed: number;
  kind: ContentKind;
  source: FormatId;

  // Music
  trackName?: string;
  artistName?: string;
  albumName?: string;
  trackUri?: string;

  // Podcasts
  showName?: string;
  episodeName?: string;
  episodeUri?: string;

  // Audiobooks
  audiobookTitle?: string;
  chapterTitle?: string;

  // Extended-only context. `undefined` means "the export doesn't say", never "false".
  /** Normalized device family, e.g. "Android", "iOS", "Web". */
  platform?: string;
  /** The platform string exactly as exported, kept for debugging and finer splits. */
  platformRaw?: string;
  /** ISO 3166 country code of the connection. */
  country?: string;
  reasonStart?: string;
  reasonEnd?: string;
  shuffle?: boolean;
  skipped?: boolean;
  offline?: boolean;
  incognito?: boolean;
}

/** What a format adapter produces. Ingest adds the time-zone fields to make a full Play. */
export type NormalizedPlay = Omit<Play, 'localTime' | 'timeZone'>;

/**
 * Things a dataset may or may not contain. Stats declare which ones they need,
 * and the dashboard explains (or hides) a stat whose needs aren't met.
 */
export const CAPABILITIES = {
  music: 'Music plays',
  podcast: 'Podcast plays',
  audiobook: 'Audiobook plays',
  album: 'Album names',
  skipped: 'Skip flags',
  shuffle: 'Shuffle flags',
  platform: 'Device / platform',
  country: 'Country',
  reason: 'Start and end reasons',
  offline: 'Offline flag',
  incognito: 'Private session flag',
} as const;

export type Capability = keyof typeof CAPABILITIES;

/** What happened to one input file during ingest. Shown to the user so they can see what loaded. */
export interface FileReport {
  name: string;
  format: FormatId | null;
  formatLabel: string | null;
  /** Raw records found in the file. */
  records: number;
  /** Records that became plays. */
  plays: number;
  /** Records that couldn't be normalized (e.g. no track/episode metadata). */
  dropped: number;
  error?: string;
}

export interface Dataset {
  /** All plays, sorted by endTime ascending, deduplicated, overlap between exports resolved. */
  plays: Play[];
  capabilities: ReadonlySet<Capability>;
  /** Earliest and latest endTime, or null when there are no plays. */
  range: { start: number; end: number } | null;
  /** Earliest and latest localTime (wall clock where played), or null when there are no plays. */
  localRange: { start: number; end: number } | null;
  /** Local calendar years that have plays, ascending. */
  years: number[];
  /**
   * Connection countries, most listened first, with the local time of the first and last play
   * there (a trip's dates). Empty for exports without country.
   */
  countries: { code: string; ms: number; first: number; last: number }[];
  files: FileReport[];
  /** Dataset-level remarks, e.g. how many basic-export plays were dropped as duplicates of extended ones. */
  notes: string[];
}
