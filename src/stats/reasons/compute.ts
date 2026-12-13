import type { Play } from '@/core/types';

export interface ReasonRow {
  /** The export's code, e.g. "fwdbtn". */
  code: string;
  plays: number;
  /** Share of plays that say how they ended. */
  share: number;
}

export interface ReasonsResult {
  /** Most common first. */
  rows: ReasonRow[];
  /** Plays with an end reason. */
  total: number;
}

/**
 * How plays ended (`reason_end`), by number of plays. Every play counts, short ones included:
 * most skips are short, and leaving them out would hide exactly what this card is about.
 */
export function computeReasons(plays: readonly Play[]): ReasonsResult {
  const counts = new Map<string, number>();
  let total = 0;
  for (const p of plays) {
    if (p.reasonEnd === undefined) continue;
    counts.set(p.reasonEnd, (counts.get(p.reasonEnd) ?? 0) + 1);
    total++;
  }
  const rows = [...counts]
    .map(([code, n]) => ({ code, plays: n, share: n / total }))
    .sort((a, b) => b.plays - a.plays || a.code.localeCompare(b.code));
  return { rows, total };
}

/** Plain-language names for Spotify's end-reason codes. Unknown codes are shown as they are. */
const REASON_LABELS: Record<string, string> = {
  trackdone: 'Played to the end',
  fwdbtn: 'Skipped forward',
  backbtn: 'Went back',
  endplay: 'Stopped playback',
  clickrow: 'Picked something else',
  playbtn: 'Pressed play or pause',
  remote: 'Changed from another device',
  logout: 'Logged out',
  trackerror: 'Playback error',
  'unexpected-exit': 'App closed unexpectedly',
  'unexpected-exit-while-paused': 'App closed while paused',
  appload: 'App started',
  popup: 'Pop-up',
  uriopen: 'Opened a link',
  unknown: 'Unknown',
};

export function reasonLabel(code: string): string {
  return REASON_LABELS[code] ?? code;
}
