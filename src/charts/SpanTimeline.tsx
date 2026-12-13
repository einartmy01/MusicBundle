import { useState } from 'react';
import { timeTicks } from './timeAxis';

export interface SpanRow {
  id: string;
  label: string;
  /** Local time where the span starts (the emphasized dot). */
  start: number;
  /** Local time where it ends (end of the line). */
  end: number;
  /** Printed at the row's end, e.g. the start date. */
  startLabel: string;
  tooltip: { value: string; label: string; details?: string };
}

/**
 * One row per item on a shared time axis: a dot where it starts, a thin line to where it ends.
 * Start dates are printed, so the tooltip only adds detail. Rows are focusable.
 */
export function SpanTimeline({
  rows,
  domain,
  ariaLabel,
}: {
  rows: readonly SpanRow[];
  domain: { start: number; end: number };
  ariaLabel: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const width = Math.max(1, domain.end - domain.start);
  const x = (t: number) => `${((t - domain.start) / width) * 100}%`;
  const ticks = timeTicks(domain.start, domain.end, 'month');
  const clear = (id: string) => setActive((current) => (current === id ? null : current));

  return (
    <div className="span-timeline">
      <div className="span-timeline__grid" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.at} className="span-timeline__gridline" style={{ left: x(t.at) }} />
        ))}
      </div>
      <ol className="span-timeline__rows" aria-label={ariaLabel}>
        {rows.map((row) => {
          const isActive = active === row.id;
          return (
            <li
              key={row.id}
              className="span-timeline__row"
              data-active={isActive || undefined}
              tabIndex={0}
              aria-label={`${row.label}: ${row.tooltip.value}`}
              onPointerEnter={() => setActive(row.id)}
              onPointerLeave={() => clear(row.id)}
              onFocus={() => setActive(row.id)}
              onBlur={() => clear(row.id)}
            >
              <span className="span-timeline__label" title={row.label}>
                {row.label}
              </span>
              <span className="span-timeline__track" aria-hidden="true">
                <span className="span-timeline__line" style={{ left: x(row.start), right: `calc(100% - ${x(row.end)})` }} />
                <span className="span-timeline__dot" style={{ left: x(row.start) }} />
              </span>
              <span className="span-timeline__date">{row.startLabel}</span>
              {isActive && (
                <span className="tooltip tooltip--anchored tooltip--row" role="tooltip">
                  <strong className="tooltip__value">{row.tooltip.value}</strong>
                  <span className="tooltip__label">{row.tooltip.label}</span>
                  {row.tooltip.details && <span className="tooltip__details">{row.tooltip.details}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="span-timeline__axis" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.at} className="span-timeline__tick" style={{ left: x(t.at) }}>
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}
