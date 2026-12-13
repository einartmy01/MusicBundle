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
 */
export function Heatmap({
  values,
  max,
  rowLabels,
  columnLabels,
  cell,
  ariaLabel,
  legend,
}: {
  values: readonly (readonly number[])[];
  max: number;
  rowLabels: readonly string[];
  /** One per column; empty strings for columns that shouldn't carry a label. */
  columnLabels: readonly string[];
  cell: (row: number, column: number) => HeatCell;
  ariaLabel: string;
  legend: { low: string; high: string };
}) {
  const [active, setActive] = useState<[number, number] | null>(null);
  const rows = values.length;
  const columns = values[0]?.length ?? 0;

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
    const [r, c] = active ?? [0, 0];
    setActive([clamp(r + move[0], rows - 1), clamp(c + move[1], columns - 1)]);
  };

  const activeCell = active ? cell(active[0], active[1]) : null;

  return (
    <figure className="heatmap" aria-label={ariaLabel}>
      <div
        className="heatmap__grid"
        style={{ gridTemplateColumns: `3rem repeat(${columns}, minmax(0, 1fr))` }}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? [0, 0])}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        {values.map((row, r) => (
          <div key={rowLabels[r]} className="heatmap__row" role="presentation">
            <span className="heatmap__row-label">{rowLabels[r]}</span>
            {row.map((value, c) => {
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
        <div className="heatmap__row heatmap__row--axis" role="presentation">
          <span />
          {columnLabels.map((label, c) => (
            <span key={c} className="heatmap__col-label">
              {label}
            </span>
          ))}
        </div>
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

function clamp(n: number, max: number): number {
  return Math.max(0, Math.min(max, n));
}
