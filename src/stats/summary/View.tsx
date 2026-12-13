import { KpiRow, StatTile } from '@/charts/StatTile';
import {
  formatCount,
  formatDuration,
  formatDurationInDays,
  formatLocalMonth,
} from '@/lib/format';
import type { StatContext } from '../types';
import type { SummaryResult } from './compute';

export function SummaryView({ result, ctx }: { result: SummaryResult; ctx: StatContext }) {
  const thresholdSeconds = Math.round(ctx.settings.countThresholdMs / 1000);
  const from = result.first !== null ? formatLocalMonth(result.first) : undefined;
  const to = result.last !== null ? formatLocalMonth(result.last) : undefined;
  const period = from && to ? (from === to ? from : `${from} – ${to}`) : undefined;

  return (
    <KpiRow>
      <StatTile
        label="Listening time"
        value={formatDuration(result.totalMs)}
        sub={formatDurationInDays(result.totalMs) || undefined}
      />
      <StatTile
        label="Streams"
        value={formatCount(result.streams)}
        sub={thresholdSeconds > 0 ? `Plays of ${thresholdSeconds} s or more` : 'Every play, however short'}
      />
      {result.musicMs > 0 && (
        <>
          <StatTile label="Artists" value={formatCount(result.artists)} />
          <StatTile label="Tracks" value={formatCount(result.tracks)} />
        </>
      )}
      {result.podcastMs > 0 && (
        <StatTile
          label="Podcast time"
          value={formatDuration(result.podcastMs)}
          sub={`${formatCount(result.shows)} ${result.shows === 1 ? 'podcast' : 'podcasts'}`}
        />
      )}
      <StatTile label="Active days" value={formatCount(result.activeDays)} sub={period} />
    </KpiRow>
  );
}
