import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { computePlayModes, modeShare } from './compute';

describe('computePlayModes', () => {
  it('takes each share of listening time, leaving plays without the flag out of its whole', () => {
    const r = computePlayModes([
      makePlay({ msPlayed: 300_000, shuffle: true, offline: false, incognito: false }),
      makePlay({ msPlayed: 100_000, shuffle: false, offline: true, incognito: false }),
      makePlay({ msPlayed: 600_000, shuffle: undefined, offline: false, incognito: false }),
    ]);
    expect(r.modes).toEqual([
      { id: 'shuffle', onMs: 300_000, knownMs: 400_000 },
      { id: 'offline', onMs: 100_000, knownMs: 1_000_000 },
      { id: 'incognito', onMs: 0, knownMs: 1_000_000 },
    ]);
    expect(r.modes.map(modeShare)).toEqual([0.75, 0.1, 0]);
  });

  it('drops a mode the slice has no flag for', () => {
    const r = computePlayModes([makePlay({ shuffle: true })]);
    expect(r.modes.map((m) => m.id)).toEqual(['shuffle']);
    expect(computePlayModes([makePlay()]).modes).toEqual([]);
  });
});
