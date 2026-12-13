import { DataTable } from '@/charts/DataTable';
import { SegmentedControl } from '@/charts/SegmentedControl';
import { KpiRow, StatTile } from '@/charts/StatTile';
import { TimeSeries } from '@/charts/TimeSeries';
import { formatAxisPercent, formatCount, formatLocalPeriod, formatPercent, GRANULARITY_LABELS } from '@/lib/format';
import { granularityForDays, type Granularity } from '@/lib/time';
import { useState } from 'react';
import type { StatView } from '../types';
import { skipShare, type SkipRateResult } from './compute';
import { skipRateTable } from './table';

const OPTIONS = (['day', 'week', 'month'] as const).map((value) => ({ value, label: GRANULARITY_LABELS[value] }));

export function SkipRateView({ result, view }: { result: SkipRateResult; view: StatView }) {
  // null = automatic (days for a trip, weeks for a year, months beyond) until the user picks one.
  const [choice, setChoice] = useState<Granularity | null>(null);
  const granularity = choice ?? granularityForDays(result.day.length);
  const unit = GRANULARITY_LABELS[granularity].toLowerCase();

  return (
    <>
      <KpiRow>
        <StatTile
          label="Skip rate"
          value={formatPercent(skipShare(result) ?? 0)}
          sub={`${formatCount(result.skipped)} of ${formatCount(result.plays)} plays skipped`}
        />
      </KpiRow>
      <div className="card-toolbar">
        <span className="muted">Skip rate per {unit}</span>
        <SegmentedControl ariaLabel="Group by" options={OPTIONS} value={granularity} onChange={setChoice} />
      </div>
      {view === 'table' ? (
        <DataTable data={skipRateTable(result, granularity)} caption={`Skip rate per ${unit}`} />
      ) : (
        <TimeSeries
          ariaLabel={`Skip rate per ${unit}, in percent`}
          unit={granularity}
          form="line"
          formatAxisValue={formatAxisPercent}
          points={result[granularity].map((b) => {
            const rate = skipShare(b);
            return {
              start: b.start,
              value: rate === null ? null : rate * 100,
              label: formatLocalPeriod(b.start, granularity),
              valueLabel: rate === null ? 'No plays' : formatPercent(rate),
              details: rate === null ? undefined : `${formatCount(b.skipped)} of ${formatCount(b.plays)} plays skipped`,
            };
          })}
        />
      )}
      {result.unknown > 0 && (
        <p className="card__footnote">
          {result.unknown === 1
            ? 'One older play without a skip flag is left out.'
            : `${formatCount(result.unknown)} older plays without a skip flag are left out.`}
        </p>
      )}
    </>
  );
}
