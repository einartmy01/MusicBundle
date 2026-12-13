import { defineStat } from '../types';
import { computeSummary } from './compute';
import { SummaryView } from './View';

export const summary = defineStat({
  id: 'summary',
  title: 'Overview',
  span: 'full',
  compute: (plays, ctx) => computeSummary(plays, ctx.settings.countThresholdMs),
  isEmpty: (r) => r.totalMs === 0,
  View: SummaryView,
});
