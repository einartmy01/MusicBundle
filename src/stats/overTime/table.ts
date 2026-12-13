import type { TableData } from '@/charts/DataTable';
import { formatCount, formatHours, formatLocalPeriod, GRANULARITY_LABELS } from '@/lib/format';
import type { Granularity } from '@/lib/time';
import type { OverTimeResult } from './compute';

export function overTimeTable(result: OverTimeResult, granularity: Granularity): TableData {
  return {
    columns: [
      { label: GRANULARITY_LABELS[granularity] },
      { label: 'Hours', numeric: true },
      { label: 'Streams', numeric: true },
    ],
    rows: result[granularity].map((b) => [
      formatLocalPeriod(b.start, granularity),
      formatHours(b.ms),
      formatCount(b.streams),
    ]),
  };
}
