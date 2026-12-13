import type { TableData } from '@/charts/DataTable';
import { formatCount, formatLocalPeriod, formatPercent, GRANULARITY_LABELS } from '@/lib/format';
import type { Granularity } from '@/lib/time';
import { skipShare, type SkipRateResult } from './compute';

export function skipRateTable(result: SkipRateResult, granularity: Granularity): TableData {
  return {
    columns: [
      { label: GRANULARITY_LABELS[granularity] },
      { label: 'Skip rate', numeric: true },
      { label: 'Skipped', numeric: true },
      { label: 'Plays', numeric: true },
    ],
    rows: result[granularity].map((b) => {
      const rate = skipShare(b);
      return [
        formatLocalPeriod(b.start, granularity),
        rate === null ? '–' : formatPercent(rate),
        formatCount(b.skipped),
        formatCount(b.plays),
      ];
    }),
  };
}
