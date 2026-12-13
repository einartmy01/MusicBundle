import { KpiRow, StatTile } from '@/charts/StatTile';
import { formatCount, formatDays, formatLocalDateRange, formatPercent } from '@/lib/format';
import type { StreaksResult } from './compute';

export function StreaksView({ result }: { result: StreaksResult }) {
  const { longest, latest, longestBreak } = result;
  return (
    <KpiRow>
      {longest && (
        <StatTile
          label="Longest streak"
          value={formatDays(longest.days)}
          sub={formatLocalDateRange(longest.start, longest.end)}
        />
      )}
      {latest && (
        <StatTile
          label="Latest streak"
          value={formatDays(latest.days)}
          sub={`${formatLocalDateRange(latest.start, latest.end)}, up to the last day of data`}
        />
      )}
      <StatTile
        label="Longest break"
        value={longestBreak ? formatDays(longestBreak.days) : 'None'}
        sub={longestBreak ? formatLocalDateRange(longestBreak.start, longestBreak.end) : 'You listened every day'}
      />
      <StatTile
        label="Days with listening"
        value={formatPercent(result.activeDays / result.spanDays)}
        sub={`${formatCount(result.activeDays)} of ${formatCount(result.spanDays)} days`}
      />
    </KpiRow>
  );
}
