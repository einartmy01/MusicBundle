import { defineStat } from '../types';
import { computeSkipRate } from './compute';
import { SkipRateView } from './View';

export const skipRate = defineStat({
  id: 'skip-rate',
  title: 'Skip rate',
  description: 'Share of plays you skipped, short plays included',
  requires: ['skipped'],
  span: 'wide',
  table: true,
  compute: (plays) => computeSkipRate(plays),
  isEmpty: (r) => r.plays === 0,
  View: SkipRateView,
});
