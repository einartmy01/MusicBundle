import { describe, expect, it } from 'vitest';
import { makePlay } from '@/testing/makePlay';
import { computeReasons, reasonLabel } from './compute';

describe('computeReasons', () => {
  it('counts every play by how it ended, most common first, short plays included', () => {
    const r = computeReasons([
      makePlay({ reasonEnd: 'trackdone' }),
      makePlay({ reasonEnd: 'fwdbtn', msPlayed: 2_000 }),
      makePlay({ reasonEnd: 'fwdbtn', msPlayed: 5_000 }),
      makePlay({ reasonEnd: 'endplay' }),
      makePlay({ reasonEnd: undefined }),
    ]);
    expect(r.total).toBe(4);
    expect(r.rows.map((row) => [row.code, row.plays, row.share])).toEqual([
      ['fwdbtn', 2, 0.5],
      ['endplay', 1, 0.25],
      ['trackdone', 1, 0.25],
    ]);
  });

  it('names known codes and passes unknown ones through', () => {
    expect(reasonLabel('trackdone')).toBe('Played to the end');
    expect(reasonLabel('something-new')).toBe('something-new');
  });

  it('handles a slice without end reasons', () => {
    expect(computeReasons([makePlay()])).toEqual({ rows: [], total: 0 });
  });
});
