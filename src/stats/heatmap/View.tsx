import { DataTable } from '@/charts/DataTable';
import { Heatmap } from '@/charts/Heatmap';
import {
  formatDuration,
  formatHour,
  formatHourRange,
  formatPercent,
  WEEKDAYS_LONG,
  WEEKDAYS_SHORT,
} from '@/lib/format';
import type { StatView } from '../types';
import type { HeatmapResult } from './compute';
import { heatmapTable } from './table';

const COLUMN_LABELS = Array.from({ length: 24 }, (_, h) => (h % 3 === 0 ? formatHour(h) : ''));

export function HeatmapView({ result, view }: { result: HeatmapResult; view: StatView }) {
  const { peak } = result;
  return (
    <>
      {view === 'table' ? (
        <DataTable data={heatmapTable(result)} caption="Hours of listening by weekday and hour" />
      ) : (
        <Heatmap
          ariaLabel="Hours of listening by weekday and hour of day"
          values={result.cells}
          max={result.max}
          rowLabels={WEEKDAYS_SHORT}
          columnLabels={COLUMN_LABELS}
          legend={{ low: 'Less', high: 'More' }}
          cell={(weekday, hour) => {
            const ms = result.cells[weekday]![hour]!;
            return {
              value: formatDuration(ms),
              label: `${WEEKDAYS_LONG[weekday]}, ${formatHourRange(hour)}`,
              details: result.totalMs > 0 ? `${formatPercent(ms / result.totalMs)} of listening time` : undefined,
            };
          }}
        />
      )}
      {peak && (
        <p className="card__footnote">
          Busiest hour: {WEEKDAYS_LONG[peak.weekday]}s, {formatHourRange(peak.hour)} ({formatDuration(peak.ms)} in
          total). Times are local to where each play happened.
        </p>
      )}
    </>
  );
}
