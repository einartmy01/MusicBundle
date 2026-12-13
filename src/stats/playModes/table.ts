import type { TableData } from '@/charts/DataTable';
import { formatHours, formatPercent } from '@/lib/format';
import { modeShare, type ModeId, type PlayModesResult } from './compute';

export const MODE_LABELS: Record<ModeId, string> = {
  shuffle: 'Shuffle',
  offline: 'Offline',
  incognito: 'Private session',
};

export function playModesTable(result: PlayModesResult): TableData {
  return {
    columns: [
      { label: 'Mode' },
      { label: 'Share of time', numeric: true },
      { label: 'Hours on', numeric: true },
      { label: 'Hours in all', numeric: true },
    ],
    rows: result.modes.map((m) => [
      MODE_LABELS[m.id],
      formatPercent(modeShare(m)),
      formatHours(m.onMs),
      formatHours(m.knownMs),
    ]),
  };
}
