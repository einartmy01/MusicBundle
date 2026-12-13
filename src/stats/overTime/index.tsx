import { defineStat } from '../types';
import { computeOverTime } from './compute';
import { OverTimeView } from './View';

export const overTime = defineStat({
  id: 'over-time',
  title: 'Listening over time',
  span: 'full',
  table: true,
  compute: (plays, ctx) => computeOverTime(plays, ctx.settings.countThresholdMs),
  isEmpty: (r) => r.totalMs === 0,
  View: OverTimeView,
});
