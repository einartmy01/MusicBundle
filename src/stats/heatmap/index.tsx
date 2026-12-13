import { defineStat } from '../types';
import { computeHeatmap } from './compute';
import { HeatmapView } from './View';

export const heatmap = defineStat({
  id: 'heatmap',
  title: 'When you listen',
  description: 'Listening time by weekday and hour of day',
  span: 'wide',
  table: true,
  compute: (plays) => computeHeatmap(plays),
  isEmpty: (r) => r.totalMs === 0,
  View: HeatmapView,
});
