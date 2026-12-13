import type { Play } from '@/core/types';

/**
 * Test helper: a valid music Play with sensible defaults; override what the test is about.
 * localTime defaults to endTime (a play in UTC) unless overridden.
 */
export function makePlay(overrides: Partial<Play> = {}): Play {
  const endTime = overrides.endTime ?? Date.UTC(2026, 0, 15, 12, 0);
  return {
    endTime,
    localTime: endTime,
    timeZone: 'UTC',
    msPlayed: 200_000,
    kind: 'music',
    source: 'spotify-extended',
    trackName: 'Song',
    artistName: 'Artist',
    albumName: 'Album',
    ...overrides,
  };
}
