import type { Capability, Play } from './types';

/** One predicate per capability: the dataset has it if at least one play satisfies it. */
const DETECTORS: Record<Capability, (p: Play) => boolean> = {
  music: (p) => p.kind === 'music',
  podcast: (p) => p.kind === 'podcast',
  audiobook: (p) => p.kind === 'audiobook',
  album: (p) => p.albumName !== undefined,
  skipped: (p) => p.skipped !== undefined,
  shuffle: (p) => p.shuffle !== undefined,
  platform: (p) => p.platform !== undefined,
  country: (p) => p.country !== undefined,
  reason: (p) => p.reasonEnd !== undefined || p.reasonStart !== undefined,
  offline: (p) => p.offline !== undefined,
  incognito: (p) => p.incognito !== undefined,
};

export function detectCapabilities(plays: readonly Play[]): Set<Capability> {
  const found = new Set<Capability>();
  const pending = Object.entries(DETECTORS) as [Capability, (p: Play) => boolean][];
  for (const play of plays) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const [cap, test] = pending[i]!;
      if (test(play)) {
        found.add(cap);
        pending.splice(i, 1);
      }
    }
    if (pending.length === 0) break;
  }
  return found;
}

export function missingCapabilities(
  required: readonly Capability[] | undefined,
  available: ReadonlySet<Capability>,
): Capability[] {
  return (required ?? []).filter((c) => !available.has(c));
}
