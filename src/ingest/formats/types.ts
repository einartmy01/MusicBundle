import type { Fidelity, FormatId, NormalizedPlay } from '@/core/types';

export type RawRecord = Record<string, unknown>;

/**
 * One input format. To support a new export (another Spotify variant, Last.fm, Apple Music...),
 * write an adapter and add it to FORMATS in ./index.ts. Nothing else needs to change.
 */
export interface FormatAdapter {
  id: FormatId;
  /** Shown to the user in the load report. */
  label: string;
  /** Exports of the same service overlap; the higher-fidelity one wins where both cover a period. */
  service: string;
  fidelity: Fidelity;
  /** Typical file names, used for hints and (later) for picking files out of a zip. */
  filePattern: RegExp;
  /** Whether a raw record looks like this format. Must be cheap: it runs on every record. */
  matches(record: RawRecord): boolean;
  /** Converts one raw record, or returns null to drop it (counted as dropped in the file report). */
  normalize(record: RawRecord): NormalizedPlay | null;
}
