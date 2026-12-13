import { describe, expect, it } from 'vitest';
import { getDimension } from '@/core/dimensions';
import { makePlay } from '@/testing/makePlay';
import { computeFirstPlays } from './firstPlays/compute';
import { firstPlaysTable } from './firstPlays/table';
import { computeHeatmap } from './heatmap/compute';
import { heatmapTable } from './heatmap/table';
import { computeOverTime } from './overTime/compute';
import { overTimeTable } from './overTime/table';
import { computePlayModes } from './playModes/compute';
import { playModesTable } from './playModes/table';
import { computeReasons } from './reasons/compute';
import { reasonsTable } from './reasons/table';
import { computeSkipRate } from './skipRate/compute';
import { skipRateTable } from './skipRate/table';
import { computeTop } from './topBy/compute';
import { topTable } from './topBy/table';

/** Table views are the accessible twin of each chart: same numbers, readable without hovering. */
const plays = [
  makePlay({ endTime: Date.UTC(2026, 0, 5, 21), msPlayed: 3_600_000, artistName: 'A', trackName: 'x' }),
  makePlay({ endTime: Date.UTC(2026, 1, 3, 9), msPlayed: 1_800_000, artistName: 'B', trackName: 'y' }),
];

describe('table views', () => {
  it('over time: one row per period, in the chosen granularity', () => {
    const t = overTimeTable(computeOverTime(plays, 30_000), 'month');
    expect(t.columns.map((c) => c.label)).toEqual(['Month', 'Hours', 'Streams']);
    expect(t.rows).toEqual([
      ['January 2026', '1.0', '1'],
      ['February 2026', '0.5', '1'],
    ]);
  });

  it('heatmap: weekdays × 24 hours plus a total', () => {
    const t = heatmapTable(computeHeatmap(plays));
    expect(t.columns).toHaveLength(26);
    expect(t.rows[0]![0]).toBe('Monday');
    expect(t.rows[0]![21]).toBe('1.0'); // Monday 20:00–21:00 (column 0 is the day name)
    expect(t.rows[0]![1]).toBe('–'); // nothing at 00:00
    expect(t.rows[0]!.at(-1)).toBe('1.0');
  });

  it('top list: rank, name, secondary column when the dimension has one', () => {
    const t = topTable(computeTop(plays, getDimension('track'), 10, 30_000), getDimension('track'));
    expect(t.columns.map((c) => c.label)).toEqual(['#', 'Track', 'Artist', 'Hours', 'Streams', 'Share']);
    expect(t.rows[0]).toEqual(['1', 'x', 'A', '1.0', '1', '67%']);
  });

  it('first plays: dates and first track', () => {
    const t = firstPlaysTable(computeFirstPlays(plays, 10, 30_000));
    expect(t.rows[0]).toEqual(['A', 'Jan 5, 2026', 'x', 'Jan 5, 2026', '1 h 00 min']);
  });

  it('skip rate: one row per period, a dash where nothing was played', () => {
    const flagged = [
      makePlay({ endTime: Date.UTC(2026, 0, 5, 12), skipped: true }),
      makePlay({ endTime: Date.UTC(2026, 0, 6, 12), skipped: false }),
      makePlay({ endTime: Date.UTC(2026, 2, 2, 12), skipped: false }),
    ];
    const t = skipRateTable(computeSkipRate(flagged), 'month');
    expect(t.columns.map((c) => c.label)).toEqual(['Month', 'Skip rate', 'Skipped', 'Plays']);
    expect(t.rows).toEqual([
      ['January 2026', '50%', '1', '2'],
      ['February 2026', '–', '0', '0'],
      ['March 2026', '0%', '0', '1'],
    ]);
  });

  it('listening modes: share and hours per mode', () => {
    const t = playModesTable(
      computePlayModes([
        makePlay({ msPlayed: 3_600_000, shuffle: true, offline: false, incognito: false }),
        makePlay({ msPlayed: 3_600_000, shuffle: false, offline: false, incognito: false }),
      ]),
    );
    expect(t.rows).toEqual([
      ['Shuffle', '50%', '1.0', '2.0'],
      ['Offline', '0%', '0.0', '2.0'],
      ['Private session', '0%', '0.0', '2.0'],
    ]);
  });

  it('how plays end: name, code, plays and share', () => {
    const t = reasonsTable(
      computeReasons([makePlay({ reasonEnd: 'fwdbtn' }), makePlay({ reasonEnd: 'fwdbtn' }), makePlay({ reasonEnd: 'trackdone' })]),
    );
    expect(t.rows).toEqual([
      ['1', 'Skipped forward', 'fwdbtn', '2', '67%'],
      ['2', 'Played to the end', 'trackdone', '1', '33%'],
    ]);
  });
});
