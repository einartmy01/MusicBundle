import type { TableData } from '@/charts/DataTable';
import { formatHour, formatHours, WEEKDAYS_LONG } from '@/lib/format';
import type { HeatmapResult } from './compute';

/** "–" for nothing, "<0.1" for a few minutes, else hours to one decimal. */
function cellHours(ms: number): string {
  if (ms === 0) return '–';
  return ms < 180_000 ? '<0.1' : formatHours(ms);
}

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
      ...row.map(cellHours),
      formatHours(row.reduce((a, b) => a + b, 0)),
    ]),
  };
}
