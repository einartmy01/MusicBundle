import type { TableData } from '@/charts/DataTable';
import type { Dimension } from '@/core/dimensions';
import { formatCount, formatHours, formatPercent } from '@/lib/format';
import type { TopResult } from './compute';

export function topTable(result: TopResult, dimension: Dimension): TableData {
  const secondary = dimension.secondaryLabel;
  return {
    columns: [
      { label: '#', numeric: true },
      { label: dimension.label },
      ...(secondary ? [{ label: secondary }] : []),
      { label: 'Hours', numeric: true },
      { label: 'Streams', numeric: true },
      { label: 'Share', numeric: true },
    ],
    rows: result.rows.map((row, i) => [
      String(i + 1),
      row.primary,
      ...(secondary ? [row.secondary ?? ''] : []),
      formatHours(row.ms),
      formatCount(row.streams),
      formatPercent(row.share),
    ]),
  };
}
