import type { TableData } from '@/charts/DataTable';
import { formatCount, formatPercent } from '@/lib/format';
import { reasonLabel, type ReasonsResult } from './compute';

export function reasonsTable(result: ReasonsResult): TableData {
  return {
    columns: [
      { label: '#', numeric: true },
      { label: 'How it ended' },
      { label: 'Code' },
      { label: 'Plays', numeric: true },
      { label: 'Share', numeric: true },
    ],
    rows: result.rows.map((row, i) => [
      String(i + 1),
      reasonLabel(row.code),
      row.code,
      formatCount(row.plays),
      formatPercent(row.share),
    ]),
  };
}
