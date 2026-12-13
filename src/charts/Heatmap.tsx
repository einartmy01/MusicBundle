import { useState, type KeyboardEvent } from 'react';

/** Number of color steps (plus a distinct "none" for zero). Keep ≤ 7: more classes blur. */
const STEPS = 7;

export interface HeatCell {
  value: string;
  label: string;
  details?: string;
}

/** 0 for "nothing", else 1…STEPS by share of the maximum. */
export function heatStep(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(STEPS, Math.max(1, Math.ceil((value / max) * STEPS)));
}

/**
 * A grid of magnitudes on the sequential ramp (--heat-0…7 tokens, anchored to the surface in
 * both light and dark). No numbers in cells; hover or keyboard focus (arrow keys) shows the
 * value, and the stat's table view has them all.
 *
 * `null` values are holes (e.g. calendar days outside the period): drawn blank, skipped by the
 * arrow keys. Layout 'fill' stretches cells across the card; 'compact' uses square cells of at
 * most 18px with column labels on top, GitHub-calendar style.
 */
export function Heatmap({
  values,
  max,
  rowLabels,
  columnLabels,
  cell,
  ariaLabel,
  legend,
  layout = 'fill',
}: {
  values: readonly (readonly (number | null)[])[];
  /** Values at or above this get the darkest step. */
  max: number;
  /** One per row; empty strings for rows that shouldn't carry a label. */
  rowLabels: readonly string[];
  /** One per column; empty strings for columns that shouldn't carry a label. */
  columnLabels: readonly string[];
  cell: (row: number, column: number) => HeatCell;
  ariaLabel: string;
  legend: { low: string; high: string };
  layout?: 'fill' | 'compact';
}) {
  const [active, setActive] = useState<[number, number] | null>(null);
  const rows = values.length;
  const columns = values[0]?.length ?? 0;
  const isHole = (r: number, c: number) => values[r]?.[c] === null;
  const firstCell = (): [number, number] | null => {
    for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) if (!isHole(r, c)) return [r, c];
    return null;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const moves: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    const start = active ?? firstCell();
    if (!start) return;
    // Step over holes; stay put at the edge.
    let [r, c] = start;
    do {
      r += move[0];
      c += move[1];
    } while (r >= 0 && r < rows && c >= 0 && c < columns && isHole(r, c));
    if (r >= 0 && r < rows && c >= 0 && c < columns) setActive([r, c]);
  };

  const activeCell = active ? cell(active[0], active[1]) : null;
  const compact = layout === 'compact';
  const axis = (
    <div className="heatmap__row heatmap__row--axis" role="presentation">
      <span />
      {columnLabels.map((label, c) => (
        <span key={c} className="heatmap__col-label">
          {label}
        </span>
      ))}
    </div>
  );

  return (
    <figure className={`heatmap heatmap--${layout}`} aria-label={ariaLabel}>
      <div
        className="heatmap__grid"
        style={{
          gridTemplateColumns: compact
            ? `2.25rem repeat(${columns}, minmax(0, 18px))`
            : `3rem repeat(${columns}, minmax(0, 1fr))`,
        }}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? firstCell())}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        {compact && axis}
        {values.map((row, r) => (
          <div key={r} className="heatmap__row" role="presentation">
            <span className="heatmap__row-label">{rowLabels[r]}</span>
            {row.map((value, c) => {
              if (value === null) return <span key={c} className="heatmap__hole" />;
              const isActive = active?.[0] === r && active[1] === c;
              const align = c < 4 ? 'start' : c >= columns - 4 ? 'end' : 'center';
              return (
                <span
                  key={c}
                  className="heatmap__cell"
                  data-step={heatStep(value, max)}
                  data-active={isActive || undefined}
                  onPointerEnter={() => setActive([r, c])}
                >
                  {isActive && activeCell && (
                    <span className="tooltip tooltip--anchored" data-align={align} role="tooltip">
                      <strong className="tooltip__value">{activeCell.value}</strong>
                      <span className="tooltip__label">{activeCell.label}</span>
                      {activeCell.details && <span className="tooltip__details">{activeCell.details}</span>}
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        ))}
        {!compact && axis}
      </div>

      <figcaption className="heatmap__legend">
        <span>{legend.low}</span>
        {Array.from({ length: STEPS }, (_, i) => (
          <span key={i} className="heatmap__swatch" data-step={i + 1} />
        ))}
        <span>{legend.high}</span>
      </figcaption>

      <p className="sr-only" aria-live="polite">
        {activeCell ? `${activeCell.label}: ${activeCell.value}` : ''}
      </p>
    </figure>
  );
}
