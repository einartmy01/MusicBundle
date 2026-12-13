import { defineStat } from '../types';
import { computeFirstPlays } from './compute';
import { FirstPlaysView } from './View';

export const firstPlays = defineStat({
  id: 'first-plays',
  title: 'When you found your top artists',
  description: 'Your top artists, in the order you first played them. The dot is the first stream, the line runs to the last.',
  requires: ['music'],
  span: 'wide',
  table: true,
  compute: (plays, ctx) => computeFirstPlays(plays, ctx.settings.topN, ctx.settings.countThresholdMs),
  isEmpty: (r) => r.rows.length === 0,
  View: FirstPlaysView,
});
