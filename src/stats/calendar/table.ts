import type { TableData } from '@/charts/DataTable';
import { formatHours, formatHoursCell, formatLocalMonthLong } from '@/lib/format';
import { addMonths, DAY_MS, startOfMonth } from '@/lib/time';
import { calendarWindow, type CalendarResult } from './compute';

/**
 * The calendar's numbers for one year: a row per month, a column per day of the month, hours to
 * one decimal. Days outside the period (or that don't exist, like 30 February) are blank.
 */
export function calendarTable(result: CalendarResult, year: number): TableData {
  const { from, to } = calendarWindow(result, year);
  const rows: string[][] = [];
  for (let month = startOfMonth(from); month <= to; month = addMonths(month, 1)) {
    const next = addMonths(month, 1);
    let total = 0;
    const cells = Array.from({ length: 31 }, (_, i) => {
      const day = month + i * DAY_MS;
      if (day >= next || day < from || day > to) return '';
      const ms = result.days.get(day)?.ms ?? 0;
      total += ms;
      return formatHoursCell(ms);
    });
    rows.push([formatLocalMonthLong(month), ...cells, formatHours(total)]);
  }
  return {
    columns: [
      { label: 'Month' },
      ...Array.from({ length: 31 }, (_, i) => ({ label: String(i + 1), numeric: true })),
      { label: 'Total', numeric: true },
    ],
    rows,
  };
}
