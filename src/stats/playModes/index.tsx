import { DataTable } from '@/charts/DataTable';
import { MeterList } from '@/charts/MeterList';
import { formatDuration, formatPercent } from '@/lib/format';
import { defineStat } from '../types';
import { computePlayModes, modeShare } from './compute';
import { MODE_LABELS, playModesTable } from './table';

export const playModes = defineStat({
  id: 'play-modes',
  title: 'Listening modes',
  description: 'Share of listening time in each mode',
  requires: ['shuffle'],
  table: true,
  compute: (plays) => computePlayModes(plays),
  isEmpty: (r) => r.modes.length === 0,
  View: ({ result, view }) =>
    view === 'table' ? (
      <DataTable data={playModesTable(result)} caption="Listening modes, share of listening time" />
    ) : (
      <MeterList
        ariaLabel="Listening modes, share of listening time"
        rows={result.modes.map((m) => ({
          id: m.id,
          label: MODE_LABELS[m.id],
          value: modeShare(m),
          valueLabel: formatPercent(modeShare(m)),
          details: `${formatDuration(m.onMs)} of ${formatDuration(m.knownMs)}`,
        }))}
      />
    ),
});
