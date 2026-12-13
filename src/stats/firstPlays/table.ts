import type { TableData } from '@/charts/DataTable';
import { formatDuration, formatLocalDate } from '@/lib/format';
import type { FirstPlaysResult } from './compute';

export function firstPlaysTable(result: FirstPlaysResult): TableData {
  return {
    columns: [
      { label: 'Artist' },
      { label: 'First played' },
      { label: 'First track' },
      { label: 'Last played' },
      { label: 'Listening time', numeric: true },
    ],
    rows: result.rows.map((r) => [
      r.artist,
      formatLocalDate(r.first),
      r.firstTrack ?? '',
      formatLocalDate(r.last),
      formatDuration(r.ms),
    ]),
  };
}
