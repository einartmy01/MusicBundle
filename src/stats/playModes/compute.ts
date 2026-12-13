import type { Play } from '@/core/types';

export type ModeId = 'shuffle' | 'offline' | 'incognito';

export interface ModeShare {
  id: ModeId;
  /** Listening time with the mode on. */
  onMs: number;
  /** Listening time of plays that say whether it was on (the whole the share is taken of). */
  knownMs: number;
}

export interface PlayModesResult {
  /** In fixed order (shuffle, offline, incognito); a mode the slice has no flag for is left out. */
  modes: ModeShare[];
}

const MODES: readonly { id: ModeId; flag: (p: Play) => boolean | undefined }[] = [
  { id: 'shuffle', flag: (p) => p.shuffle },
  { id: 'offline', flag: (p) => p.offline },
  { id: 'incognito', flag: (p) => p.incognito },
];

/**
 * Share of listening time with shuffle on, played offline, and in a private session. Time, not
 * play counts, so a run of quick skips doesn't outweigh an album played through. Plays without
 * a flag (older records) are left out of that mode's whole.
 */
export function computePlayModes(plays: readonly Play[]): PlayModesResult {
  const totals = MODES.map(({ id }) => ({ id, onMs: 0, knownMs: 0 }));
  for (const p of plays) {
    for (let i = 0; i < MODES.length; i++) {
      const on = MODES[i]!.flag(p);
      if (on === undefined) continue;
      const total = totals[i]!;
      total.knownMs += p.msPlayed;
      if (on) total.onMs += p.msPlayed;
    }
  }
  return { modes: totals.filter((m) => m.knownMs > 0) };
}

export function modeShare(mode: ModeShare): number {
  return mode.knownMs > 0 ? mode.onMs / mode.knownMs : 0;
}
