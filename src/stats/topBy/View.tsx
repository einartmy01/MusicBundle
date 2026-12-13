import { RankedBars } from '@/charts/RankedBars';
import { formatCount, formatDuration, formatHours, formatPercent } from '@/lib/format';
import type { TopResult } from './compute';

export function TopView({ result, label }: { result: TopResult; label: string }) {
  return (
    <RankedBars
      ariaLabel={`${label} by listening time, in hours`}
      unit="h"
      rows={result.rows.map((row) => ({
        id: row.key,
        label: row.primary,
        sublabel: row.secondary,
        value: row.ms,
        valueLabel: formatHours(row.ms),
        tooltipValue: formatDuration(row.ms),
        details: `${formatCount(row.streams)} streams · ${formatPercent(row.share)} of time`,
      }))}
    />
  );
}
