import { defineStat } from '../types';
import { computeStreaks } from './compute';
import { StreaksView } from './View';

export const streaks = defineStat({
  id: 'streaks',
  title: 'Listening streaks',
  description: 'Consecutive days with at least one stream',
  compute: (plays, ctx) => computeStreaks(plays, ctx.settings.countThresholdMs),
  isEmpty: (r) => r.activeDays === 0,
  View: StreaksView,
});
