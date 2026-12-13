import type { FormatId } from '@/core/types';
import { spotifyBasicMusic, spotifyBasicPodcast } from './spotifyBasic';
import { spotifyExtended } from './spotifyExtended';
import type { FormatAdapter } from './types';

/** Every supported input format. Detection tries them in this order. */
export const FORMATS: readonly FormatAdapter[] = [spotifyExtended, spotifyBasicMusic, spotifyBasicPodcast];

const BY_ID = new Map(FORMATS.map((f) => [f.id, f]));

export function getFormat(id: FormatId): FormatAdapter {
  const format = BY_ID.get(id);
  if (!format) throw new Error(`Unknown format: ${id}`);
  return format;
}

export type { FormatAdapter, RawRecord } from './types';
