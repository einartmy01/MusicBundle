import { useState } from 'react';

export interface MeterRow {
  id: string;
  label: string;
  /** The ratio, 0 to 1. Each row is measured against its own whole. */
  value: number;
  /** The figure printed at the row's end, e.g. "35%". */
  valueLabel: string;
  /** Secondary facts for the tooltip, e.g. "412 h of 1,180 h". */
  details?: string;
}

/**
 * A list of ratios, one per named row, each against its own whole: name, meter, figure.
 * The unfilled track is a lighter step of the fill's ramp. Figures are printed, so the
 * tooltip only adds detail; each row is focusable and shows it on keyboard focus too.
 */
export function MeterList({ rows, ariaLabel }: { rows: readonly MeterRow[]; ariaLabel: string }) {
  const [active, setActive] = useState<string | null>(null);
  const clear = (id: string) => setActive((current) => (current === id ? null : current));

  return (
    <ul className="meters" aria-label={ariaLabel}>
      {rows.map((row) => {
        const isActive = active === row.id;
        const percent = Math.min(1, Math.max(0, row.value)) * 100;
        return (
          <li
            key={row.id}
            className="meters__row"
            data-active={isActive || undefined}
            tabIndex={0}
            aria-label={`${row.label}: ${row.valueLabel}`}
            onPointerEnter={() => setActive(row.id)}
            onPointerLeave={() => clear(row.id)}
            onFocus={() => setActive(row.id)}
            onBlur={() => clear(row.id)}
          >
            <span className="meters__label" title={row.label}>
              {row.label}
            </span>
            <span className="meters__track" aria-hidden="true">
              {/* Zero draws nothing; anything above zero stays visible as at least a sliver. */}
              {percent > 0 && <span className="meters__fill" style={{ width: `max(2px, ${percent}%)` }} />}
            </span>
            <span className="meters__value" aria-hidden="true">
              {row.valueLabel}
            </span>
            {isActive && row.details && (
              <span className="tooltip tooltip--anchored tooltip--row" role="tooltip">
                <strong className="tooltip__value">{row.valueLabel}</strong>
                <span className="tooltip__label">{row.label}</span>
                <span className="tooltip__details">{row.details}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
