import { useState } from 'react';

export interface RankedBarRow {
  id: string;
  label: string;
  sublabel?: string;
  /** Raw magnitude; bar length is value / max value. */
  value: number;
  /** One number printed at the bar's tip. */
  valueLabel: string;
  /** The value as the tooltip leads with it (can be more precise than valueLabel). */
  tooltipValue?: string;
  /** Secondary facts for the tooltip only. */
  details?: string;
}

/**
 * Ranked horizontal bars, one hue, largest first: the default form for "top N".
 * Names and values are printed, so the tooltip only adds detail (it never gates a value).
 * Each row is focusable and shows the same tooltip on keyboard focus as on hover.
 */
export function RankedBars({
  rows,
  ariaLabel,
  unit,
}: {
  rows: readonly RankedBarRow[];
  ariaLabel: string;
  /** Unit for screen readers, e.g. "h". */
  unit?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = rows.reduce((m, r) => Math.max(m, r.value), 0);
  const clear = (id: string) => setActive((current) => (current === id ? null : current));

  return (
    <ol className="ranked" aria-label={ariaLabel}>
      {rows.map((row, i) => {
        const fraction = max > 0 ? row.value / max : 0;
        const isActive = active === row.id;
        return (
          <li
            key={row.id}
            className="ranked__row"
            data-active={isActive || undefined}
            tabIndex={0}
            aria-label={`${i + 1}. ${row.label}${row.sublabel ? `, ${row.sublabel}` : ''}: ${row.valueLabel}${unit ? ` ${unit}` : ''}`}
            onPointerEnter={() => setActive(row.id)}
            onPointerLeave={() => clear(row.id)}
            onFocus={() => setActive(row.id)}
            onBlur={() => clear(row.id)}
          >
            <span className="ranked__rank">{i + 1}</span>
            <span className="ranked__label" title={row.label}>
              {row.label}
              {row.sublabel && <span className="ranked__sublabel"> · {row.sublabel}</span>}
            </span>
            <span className="ranked__plot" aria-hidden="true">
              <span
                className="ranked__bar"
                style={{ width: `calc((100% - var(--ranked-value-room)) * ${fraction})` }}
              />
              <span className="ranked__value">{row.valueLabel}</span>
            </span>
            {isActive && (row.tooltipValue || row.details) && (
              <span className="tooltip tooltip--anchored tooltip--row" role="tooltip">
                <strong className="tooltip__value">{row.tooltipValue ?? row.valueLabel}</strong>
                <span className="tooltip__label">{row.label}</span>
                {row.details && <span className="tooltip__details">{row.details}</span>}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
