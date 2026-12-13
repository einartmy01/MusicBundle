import { DataTable } from '@/charts/DataTable';
import { RankedBars } from '@/charts/RankedBars';
import { formatCount, formatPercent } from '@/lib/format';
import { defineStat } from '../types';
import { computeReasons, reasonLabel } from './compute';
import { reasonsTable } from './table';

export const reasons = defineStat({
  id: 'reasons',
  title: 'How plays end',
  description: 'By number of plays, short plays included',
  requires: ['reason'],
  table: true,
  compute: (plays) => computeReasons(plays),
  isEmpty: (r) => r.total === 0,
  View: ({ result, view }) => {
    const label = `How ${formatCount(result.total)} plays ended`;
    return view === 'table' ? (
      <DataTable data={reasonsTable(result)} caption={label} />
    ) : (
      <RankedBars
        ariaLabel={`${label}, by number of plays`}
        unit="plays"
        rows={result.rows.map((row) => ({
          id: row.code,
          label: reasonLabel(row.code),
          value: row.plays,
          valueLabel: formatCount(row.plays),
          tooltipValue: `${formatCount(row.plays)} plays`,
          details: `${formatPercent(row.share)} of plays · code "${row.code}"`,
        }))}
      />
    );
  },
});
