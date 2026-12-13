import { calendar } from './calendar';
import { firstPlays } from './firstPlays';
import { heatmap } from './heatmap';
import { overTime } from './overTime';
import { playModes } from './playModes';
import { reasons } from './reasons';
import { skipRate } from './skipRate';
import { streaks } from './streaks';
import { summary } from './summary';
import { topBy } from './topBy';
import type { AnyStatModule } from './types';

/**
 * Every stat on the dashboard, in display order. Adding a stat = create its folder
 * under src/stats/ and add one line here. See PLAN.md, "Recipes".
 */
export const STATS: readonly AnyStatModule[] = [
  summary,
  overTime,
  heatmap,
  streaks,
  calendar,
  topBy('artist'),
  topBy('track'),
  topBy('album'),
  firstPlays,
  topBy('show', { whenMissing: 'hide' }),
  topBy('episode', { whenMissing: 'hide' }),
  // Extended export only: skip, shuffle, device and country fields.
  skipRate,
  playModes,
  reasons,
  topBy('platform', { title: 'Platforms' }),
  topBy('country', { title: 'Countries' }),
];
