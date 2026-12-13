import { defineStat } from '../types';
import { computeCalendar } from './compute';
import { CalendarView } from './View';

export const calendar = defineStat({
  id: 'calendar',
  title: 'Listening calendar',
  description: 'Every day, darker for more listening',
  span: 'full',
  table: true,
  compute: (plays, ctx) => computeCalendar(plays, ctx.settings.countThresholdMs),
  isEmpty: (r) => r.totalMs === 0,
  View: CalendarView,
});
