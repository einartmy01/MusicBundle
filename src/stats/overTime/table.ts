import type { TableData } from '@/charts/DataTable';
import {
  formatCount,
  formatHours,
  formatLocalDate,
  formatLocalMonthLong,
  formatLocalWeekdayDate,
} from '@/lib/format';
import type { Granularity, OverTimeResult } from './compute';

export const GRANULARITY_LABELS: Record<Granularity, string> = { day: 'Day', week: 'Week', month: 'Month' };

/** "Mon, Mar 3, 2025" / "Week of Mar 3, 2025" / "March 2025" */
export function periodLabel(start: number, granularity: Granularity): string {
  switch (granularity) {
    case 'day':
      return formatLocalWeekdayDate(start);
    case 'week':
      return `Week of ${formatLocalDate(start)}`;
    case 'month':
      return formatLocalMonthLong(start);
  }
}

export function overTimeTable(result: OverTimeResult, granularity: Granularity): TableData {
  return {
    columns: [
      { label: GRANULARITY_LABELS[granularity] },
      { label: 'Hours', numeric: true },
      { label: 'Streams', numeric: true },
    ],
    rows: result[granularity].map((b) => [
      periodLabel(b.start, granularity),
      formatHours(b.ms),
      formatCount(b.streams),
    ]),
  };
}
