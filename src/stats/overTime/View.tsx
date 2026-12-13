import { DataTable } from '@/charts/DataTable';
import { SegmentedControl } from '@/charts/SegmentedControl';
import { TimeSeries } from '@/charts/TimeSeries';
import { formatAxisNumber, formatCount, formatDuration, formatLocalPeriod, GRANULARITY_LABELS } from '@/lib/format';
import { HOUR_MS, type Granularity } from '@/lib/time';
import { useState } from 'react';
import type { StatView } from '../types';
import { autoGranularity, type OverTimeResult } from './compute';
import { overTimeTable } from './table';

const OPTIONS = (['day', 'week', 'month'] as const).map((value) => ({ value, label: GRANULARITY_LABELS[value] }));

export function OverTimeView({ result, view }: { result: OverTimeResult; view: StatView }) {
  // null = automatic (days for a trip, weeks for a year, months beyond) until the user picks one.
  const [choice, setChoice] = useState<Granularity | null>(null);
  const granularity = choice ?? autoGranularity(result);
  const buckets = result[granularity];
  const unit = GRANULARITY_LABELS[granularity].toLowerCase();

  const busiest = buckets.reduce((best, b) => (b.ms > best.ms ? b : best), buckets[0]!);
  const average = result.totalMs / buckets.length;

  return (
    <>
      <div className="card-toolbar">
        <span className="muted">Hours of listening per {unit}</span>
        <SegmentedControl
          ariaLabel="Group by"
          options={OPTIONS}
          value={granularity}
          onChange={setChoice}
        />
      </div>
      {view === 'table' ? (
        <DataTable data={overTimeTable(result, granularity)} caption={`Listening per ${unit}`} />
      ) : (
        <TimeSeries
          ariaLabel={`Hours of listening per ${unit}`}
          unit={granularity}
          formatAxisValue={formatAxisNumber}
          points={buckets.map((b) => ({
            start: b.start,
            value: b.ms / HOUR_MS,
            label: formatLocalPeriod(b.start, granularity),
            valueLabel: formatDuration(b.ms),
            details: `${formatCount(b.streams)} streams`,
          }))}
        />
      )}
      <p className="card__footnote">
        Busiest {unit}: {formatLocalPeriod(busiest.start, granularity)}, {formatDuration(busiest.ms)}. Average{' '}
        {formatDuration(average)} per {unit}.
      </p>
    </>
  );
}
