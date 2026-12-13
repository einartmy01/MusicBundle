import type { TableData } from '@/charts/DataTable';
import { formatHour, formatHours, formatHoursCell, WEEKDAYS_LONG } from '@/lib/format';
import type { HeatmapResult } from './compute';

/** Weekdays as rows, hours as columns, plus a total: the heatmap's numbers. */
export function heatmapTable(result: HeatmapResult): TableData {
  return {
    columns: [
      { label: 'Day' },
      ...Array.from({ length: 24 }, (_, h) => ({ label: formatHour(h), numeric: true })),
      { label: 'Total', numeric: true },
    ],
    rows: result.cells.map((row, weekday) => [
      WEEKDAYS_LONG[weekday]!,
      ...row.map(formatHoursCell),
      formatHours(row.reduce((a, b) => a + b, 0)),
    ]),
  };
}
