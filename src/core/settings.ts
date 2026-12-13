/**
 * User-tunable analysis settings. They live in StatContext so every stat reads the same
 * values; the settings panel edits them (see preferences.ts) without touching stats.
 */
export interface Settings {
  /**
   * A play counts as a "stream" (in play counts, unique-track counts and so on) only if it
   * lasted at least this long. Listening TIME always includes every millisecond.
   * 30 s matches how Spotify counts a stream.
   */
  countThresholdMs: number;
  /** Rows shown in top-N lists. */
  topN: number;
}

export const DEFAULT_SETTINGS: Settings = {
  countThresholdMs: 30_000,
  topN: 10,
};
