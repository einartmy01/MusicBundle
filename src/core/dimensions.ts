import { formatCountry } from '@/lib/format';
import type { Capability, ContentKind, Play } from './types';

/**
 * A dimension is a way to group plays: by artist, track, album, show... Generic stats
 * (like the top-N list) take a dimension, so "top countries" or "top platforms" is a
 * one-line addition here plus one line in the stats registry.
 */
export interface Dimension {
  id: DimensionId;
  /** Singular, sentence case: "Artist". */
  label: string;
  /** Plural, sentence case: "Artists". */
  plural: string;
  /** Capabilities the dataset needs for this dimension to mean anything. */
  requires?: readonly Capability[];
  /** Group key for a play, or undefined to skip the play. Keys must be unique per group. */
  key: (p: Play) => string | undefined;
  /** Column header for `display().secondary` in tables, e.g. "Artist" for tracks. */
  secondaryLabel?: string;
  /** Display text for a group, computed from its first play. */
  display: (p: Play) => { primary: string; secondary?: string };
}

const SEP = '\u0000';

export const DIMENSIONS = {
  artist: {
    id: 'artist',
    label: 'Artist',
    plural: 'Artists',
    requires: ['music'],
    key: (p) => (p.kind === 'music' ? p.artistName : undefined),
    display: (p) => ({ primary: p.artistName ?? 'Unknown artist' }),
  },
  track: {
    id: 'track',
    label: 'Track',
    plural: 'Tracks',
    secondaryLabel: 'Artist',
    requires: ['music'],
    // Name + artist rather than URI: the same song released as single and album track has two URIs.
    key: (p) => (p.kind === 'music' && p.trackName ? p.artistName + SEP + p.trackName : undefined),
    display: (p) => ({ primary: p.trackName ?? 'Unknown track', secondary: p.artistName }),
  },
  album: {
    id: 'album',
    label: 'Album',
    plural: 'Albums',
    secondaryLabel: 'Artist',
    requires: ['music', 'album'],
    key: (p) => (p.kind === 'music' && p.albumName ? p.artistName + SEP + p.albumName : undefined),
    display: (p) => ({ primary: p.albumName ?? 'Unknown album', secondary: p.artistName }),
  },
  show: {
    id: 'show',
    label: 'Podcast',
    plural: 'Podcasts',
    requires: ['podcast'],
    key: (p) => (p.kind === 'podcast' ? p.showName : undefined),
    display: (p) => ({ primary: p.showName ?? 'Unknown podcast' }),
  },
  episode: {
    id: 'episode',
    label: 'Episode',
    plural: 'Episodes',
    secondaryLabel: 'Podcast',
    requires: ['podcast'],
    key: (p) => (p.kind === 'podcast' && p.episodeName ? p.showName + SEP + p.episodeName : undefined),
    display: (p) => ({ primary: p.episodeName ?? 'Unknown episode', secondary: p.showName }),
  },
  platform: {
    id: 'platform',
    label: 'Platform',
    plural: 'Platforms',
    requires: ['platform'],
    key: (p) => p.platform,
    display: (p) => ({ primary: p.platform ?? 'Unknown' }),
  },
  country: {
    id: 'country',
    label: 'Country',
    plural: 'Countries',
    requires: ['country'],
    key: (p) => p.country,
    display: (p) => ({ primary: p.country ? formatCountry(p.country) : 'Unknown' }),
  },
} as const satisfies Record<string, Omit<Dimension, 'id'> & { id: string }>;

export type DimensionId = keyof typeof DIMENSIONS;

export function getDimension(id: DimensionId): Dimension {
  return DIMENSIONS[id] as Dimension;
}

export const CONTENT_KIND_LABELS: Record<ContentKind, string> = {
  music: 'Music',
  podcast: 'Podcasts',
  audiobook: 'Audiobooks',
};
