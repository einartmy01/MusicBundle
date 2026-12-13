import { getDimension, type DimensionId } from '@/core/dimensions';
import { DataTable } from '@/charts/DataTable';
import { formatCount } from '@/lib/format';
import { defineStat, type StatModule } from '../types';
import { computeTop, type TopResult } from './compute';
import { topTable } from './table';
import { TopView } from './View';

interface TopByOptions {
  title?: string;
  whenMissing?: 'explain' | 'hide';
}

/**
 * Factory: a ranked "top N by listening time" card for any dimension.
 * `topBy('artist')`, `topBy('album')`, `topBy('country')`...
 */
export function topBy(dimensionId: DimensionId, options: TopByOptions = {}): StatModule<TopResult> {
  const dimension = getDimension(dimensionId);
  const plural = dimension.plural.toLowerCase();
  return defineStat({
    id: `top-${dimension.id}`,
    title: options.title ?? `Top ${plural}`,
    description: 'By listening time, in hours',
    requires: dimension.requires,
    whenMissing: options.whenMissing,
    compute: (plays, ctx) =>
      computeTop(plays, dimension, ctx.settings.topN, ctx.settings.countThresholdMs),
    isEmpty: (r) => r.rows.length === 0,
    table: true,
    View: ({ result, view }) => {
      const label = `Top ${formatCount(result.rows.length)} of ${formatCount(result.distinct)} ${plural}`;
      return view === 'table' ? (
        <DataTable data={topTable(result, dimension)} caption={label} />
      ) : (
        <TopView result={result} label={label} />
      );
    },
  });
}
