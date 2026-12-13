import { DataTable } from '@/charts/DataTable';
import { SpanTimeline } from '@/charts/SpanTimeline';
import { formatDuration, formatLocalDate } from '@/lib/format';
import type { StatView } from '../types';
import type { FirstPlaysResult } from './compute';
import { firstPlaysTable } from './table';

export function FirstPlaysView({ result, view }: { result: FirstPlaysResult; view: StatView }) {
  if (view === 'table') {
    return <DataTable data={firstPlaysTable(result)} caption="When you first and last played your top artists" />;
  }
  if (!result.domain) return null;
  return (
    <SpanTimeline
      ariaLabel="Top artists by date of first play"
      domain={result.domain}
      rows={result.rows.map((r) => ({
        id: r.artist,
        label: r.artist,
        start: r.first,
        end: r.last,
        startLabel: formatLocalDate(r.first),
        tooltip: {
          value: `First played ${formatLocalDate(r.first)}`,
          label: r.artist,
          details: [
            r.firstTrack && `First track: ${r.firstTrack}`,
            `Last played ${formatLocalDate(r.last)}`,
            `${formatDuration(r.ms)} in total`,
          ]
            .filter(Boolean)
            .join(' · '),
        },
      }))}
    />
  );
}
