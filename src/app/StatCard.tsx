import { useId, useMemo, useState } from 'react';
import { missingCapabilities } from '@/core/capabilities';
import { CAPABILITIES, type Play } from '@/core/types';
import type { AnyStatModule, StatContext, StatView } from '@/stats/types';
import { ErrorBoundary } from './ErrorBoundary';

/** Card shell for one stat: title, capability gate, error boundary, empty state. */
export function StatCard({
  stat,
  plays,
  ctx,
}: {
  stat: AnyStatModule;
  plays: readonly Play[];
  ctx: StatContext;
}) {
  const titleId = useId();
  const [view, setView] = useState<StatView>('chart');
  const missing = missingCapabilities(stat.requires, ctx.capabilities);
  if (missing.length > 0 && stat.whenMissing === 'hide') return null;

  return (
    <section className={`card card--${stat.span ?? 'normal'}`} aria-labelledby={titleId}>
      <header className="card__header">
        <div>
          <h2 id={titleId} className="card__title">
            {stat.title}
          </h2>
          {stat.description && <p className="card__description">{stat.description}</p>}
        </div>
        {stat.table && missing.length === 0 && (
          <button
            type="button"
            className="button button--small"
            aria-pressed={view === 'table'}
            onClick={() => setView((v) => (v === 'table' ? 'chart' : 'table'))}
          >
            {view === 'table' ? 'Show chart' : 'Show table'}
          </button>
        )}
      </header>
      {missing.length > 0 ? (
        <p className="card__notice">
          Needs {missing.map((c) => CAPABILITIES[c].toLowerCase()).join(', ')}, which the loaded
          files don't include. The extended streaming history export has them.
        </p>
      ) : (
        <ErrorBoundary resetKey={plays}>
          <StatBody stat={stat} plays={plays} ctx={ctx} view={view} />
        </ErrorBoundary>
      )}
    </section>
  );
}

function StatBody({
  stat,
  plays,
  ctx,
  view,
}: {
  stat: AnyStatModule;
  plays: readonly Play[];
  ctx: StatContext;
  view: StatView;
}) {
  const result = useMemo(() => stat.compute(plays, ctx), [stat, plays, ctx]);
  if (stat.isEmpty?.(result)) return <p className="card__notice">Nothing to show for this selection.</p>;
  const View = stat.View;
  return <View result={result} ctx={ctx} view={view} />;
}
