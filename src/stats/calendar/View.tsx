import { useState } from 'react';
import { DataTable } from '@/charts/DataTable';
import { Heatmap } from '@/charts/Heatmap';
import { SegmentedControl } from '@/charts/SegmentedControl';
import { formatCount, formatDuration, formatLocalMonthShort, formatLocalWeekdayDate } from '@/lib/format';
import { DAY_MS, startOfWeek } from '@/lib/time';
import type { StatView } from '../types';
import { calendarWindow, type CalendarResult } from './compute';
import { calendarTable } from './table';

/** Monday-first rows; label every other one, like GitHub, so the column stays narrow. */
const ROW_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];
/** More years than this get a dropdown instead of buttons. */
const MAX_YEAR_BUTTONS = 6;

export function CalendarView({ result, view }: { result: CalendarResult; view: StatView }) {
  // null = the latest year, until the user picks one (or after the filters drop the picked year).
  const [picked, setPicked] = useState<number | null>(null);
  const latest = result.years[result.years.length - 1]!;
  const year = picked !== null && result.years.includes(picked) ? picked : latest;

  const { from, to } = calendarWindow(result, year);
  const firstWeek = startOfWeek(from);
  const weeks = Math.floor((startOfWeek(to) - firstWeek) / (7 * DAY_MS)) + 1;
  const dayAt = (row: number, column: number) => firstWeek + (column * 7 + row) * DAY_MS;

  const values = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: weeks }, (_, column) => {
      const day = dayAt(row, column);
      return day < from || day > to ? null : (result.days.get(day)?.ms ?? 0);
    }),
  );
  const columnLabels = Array.from({ length: weeks }, (_, column) => {
    // A month's name goes over the week that holds its 1st (the first week gets one too, if there's room).
    for (let row = 0; row < 7; row++) {
      const day = dayAt(row, column);
      if (day >= from && day <= to && new Date(day).getUTCDate() === 1) return formatLocalMonthShort(day);
    }
    return column === 0 && new Date(from).getUTCDate() <= 21 ? formatLocalMonthShort(from) : '';
  });

  let activeDays = 0;
  let totalDays = 0;
  for (let day = from; day <= to; day += DAY_MS) {
    totalDays++;
    if ((result.days.get(day)?.ms ?? 0) > 0) activeDays++;
  }

  const yearOptions = result.years.map((y) => ({ value: String(y), label: String(y) }));

  return (
    <>
      <div className="card-toolbar">
        <span className="muted">Hours of listening per day</span>
        {result.years.length > 1 &&
          (result.years.length <= MAX_YEAR_BUTTONS ? (
            <SegmentedControl
              ariaLabel="Year"
              options={yearOptions}
              value={String(year)}
              onChange={(y) => setPicked(Number(y))}
            />
          ) : (
            <label className="field">
              <span className="field__label">Year</span>
              <select value={year} onChange={(e) => setPicked(Number(e.target.value))}>
                {[...result.years].reverse().map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          ))}
      </div>
      {view === 'table' ? (
        <DataTable data={calendarTable(result, year)} caption={`Hours of listening per day, ${year}`} />
      ) : (
        <Heatmap
          layout="compact"
          ariaLabel={`Hours of listening per day, ${year}`}
          values={values}
          max={result.scaleMax}
          rowLabels={ROW_LABELS}
          columnLabels={columnLabels}
          legend={{ low: 'Less', high: 'More' }}
          cell={(row, column) => {
            const day = dayAt(row, column);
            const entry = result.days.get(day);
            return {
              value: entry && entry.ms > 0 ? formatDuration(entry.ms) : 'No listening',
              label: formatLocalWeekdayDate(day),
              details: entry && entry.streams > 0 ? `${formatCount(entry.streams)} streams` : undefined,
            };
          }}
        />
      )}
      <p className="card__footnote">
        Listening on {formatCount(activeDays)} of {formatCount(totalDays)} days
        {totalDays > 1 ? ` in ${year}` : ''}. The darkest shade means {formatDuration(result.scaleMax)} or more in a
        day.
      </p>
    </>
  );
}
