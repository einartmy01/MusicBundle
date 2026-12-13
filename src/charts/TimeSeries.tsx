import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { snapTicks, timeTicks, valueTicks, type TimeUnit } from './timeAxis';

export interface TimePoint {
  /** Local start of the period. */
  start: number;
  /** null = no data for the period (e.g. a rate with nothing to divide): a gap, never drawn as zero. */
  value: number | null;
  /** Period name for the tooltip, e.g. "March 2025". */
  label: string;
  /** The value as the tooltip leads with it, e.g. "42 h 10 min". */
  valueLabel: string;
  details?: string;
}

/** Above this many points, columns get too thin to read: draw a line instead. */
const MAX_COLUMNS = 60;
const MARGIN = { top: 8, right: 8, bottom: 24, left: 44 };
const MAX_BAR = 24;
const RADIUS = 4;
/** Rough width of one 12px label character, to keep x labels from colliding. */
const CHAR_PX = 7;
/** Used before the first measurement (and in jsdom, which has no layout). */
const FALLBACK_WIDTH = 640;

/**
 * One series over time, in plain SVG. Columns for up to 60 periods (2px gap, 4px rounded top),
 * a 2px line with a 10% wash beyond that, or always a line with `form="line"` (rates, where a
 * column's area means nothing). Null values leave a gap. Hover or keyboard focus (arrow keys,
 * Home, End) shows a tooltip, value first; screen readers hear the same. Hairline grid, round y ticks.
 */
export function TimeSeries({
  points,
  unit,
  ariaLabel,
  formatAxisValue,
  form = 'auto',
  height = 240,
}: {
  points: readonly TimePoint[];
  unit: TimeUnit;
  ariaLabel: string;
  formatAxisValue: (value: number) => string;
  /** 'auto': columns up to 60 periods, a line beyond. 'line': always a line. */
  form?: 'auto' | 'line';
  height?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const width = Math.max(useWidth(ref) || FALLBACK_WIDTH, 200);
  const [active, setActive] = useState<number | null>(null);

  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;

  const n = points.length;
  const asColumns = form === 'auto' && n <= MAX_COLUMNS;
  const plot = {
    left: MARGIN.left,
    right: width - MARGIN.right,
    top: MARGIN.top,
    bottom: height - MARGIN.bottom,
  };
  const plotWidth = plot.right - plot.left;
  const yTicks = valueTicks(points.reduce((m, p) => Math.max(m, p.value ?? 0), 0));
  const yMax = yTicks[yTicks.length - 1]!;
  const y = (v: number) => plot.bottom - (v / yMax) * (plot.bottom - plot.top);
  const band = plotWidth / n;
  const step = n > 1 ? plotWidth / (n - 1) : 0;
  const x = (i: number) =>
    asColumns ? plot.left + band * (i + 0.5) : n > 1 ? plot.left + step * i : plot.left + plotWidth / 2;
  const indexAt = (px: number) =>
    clamp(asColumns ? Math.floor((px - plot.left) / band) : n > 1 ? Math.round((px - plot.left) / step) : 0, n - 1);

  const xLabels = thinLabels(
    snapTicks(
      points.map((p) => p.start),
      timeTicks(first.start, last.start, unit),
    ),
    points,
    x,
    width,
  );

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(indexAt(e.clientX - box.left));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const current = active ?? 0;
    const moves: Record<string, number> = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: n - 1 };
    const next = moves[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(clamp(next, n - 1));
  };

  const point = active !== null ? points[active] : undefined;
  const barWidth = Math.max(1, Math.min(MAX_BAR, band - 2));
  const runs = asColumns ? [] : valueRuns(points);

  return (
    <div
      ref={ref}
      className="timeseries"
      role="figure"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocus={() => setActive((a) => a ?? 0)}
      onBlur={() => setActive(null)}
    >
      <svg
        width={width}
        height={height}
        aria-hidden="true"
        onPointerMove={onPointerMove}
        onPointerLeave={() => setActive(null)}
      >
        {/* Hover wash behind the active column. */}
        {asColumns && active !== null && (
          <rect
            className="timeseries__wash"
            x={plot.left + band * active}
            y={plot.top}
            width={band}
            height={plot.bottom - plot.top}
          />
        )}

        {yTicks.map((t) => (
          <g key={t}>
            {t > 0 && <line className="timeseries__grid" x1={plot.left} x2={plot.right} y1={y(t)} y2={y(t)} />}
            <text className="timeseries__tick" x={plot.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {formatAxisValue(t)}
            </text>
          </g>
        ))}

        {asColumns ? (
          points.map((p, i) =>
            p.value !== null && p.value > 0 ? (
              <path
                key={p.start}
                className="timeseries__bar"
                data-active={active === i || undefined}
                // Never thinner than 1px: a sliver says "some listening", nothing says "none".
                d={barPath(x(i) - barWidth / 2, Math.min(y(p.value), plot.bottom - 1), barWidth, plot.bottom)}
              />
            ) : null,
          )
        ) : (
          runs.map((run) => {
            const first = run[0]!;
            const last = run[run.length - 1]!;
            // A lone point between gaps has no line to draw: mark it with a dot instead.
            if (run.length === 1) {
              return <circle key={first} className="timeseries__point" cx={x(first)} cy={y(points[first]!.value!)} r={3} />;
            }
            const line = run.map((i, k) => `${k === 0 ? 'M' : 'L'}${x(i)},${y(points[i]!.value!)}`).join('');
            return (
              <g key={first}>
                <path className="timeseries__area" d={`${line}L${x(last)},${plot.bottom}L${x(first)},${plot.bottom}Z`} />
                <path className="timeseries__line" d={line} />
              </g>
            );
          })
        )}

        <line className="timeseries__baseline" x1={plot.left} x2={plot.right} y1={plot.bottom} y2={plot.bottom} />

        {!asColumns && point && active !== null && (
          <>
            <line className="timeseries__crosshair" x1={x(active)} x2={x(active)} y1={plot.top} y2={plot.bottom} />
            {point.value !== null && (
              <circle className="timeseries__dot" cx={x(active)} cy={y(point.value)} r={4} />
            )}
          </>
        )}

        {xLabels.map(({ index, label, at }) => (
          <text key={index} className="timeseries__tick" x={at} y={plot.bottom + 16} textAnchor="middle">
            {label}
          </text>
        ))}
      </svg>

      {point && active !== null && (
        <div
          className="tooltip tooltip--anchored timeseries__tooltip"
          role="tooltip"
          // Beside the point, on the side with more room, so it never covers the mark.
          style={x(active) < width / 2 ? { left: x(active) + 12 } : { right: width - x(active) + 12 }}
        >
          <strong className="tooltip__value">{point.valueLabel}</strong>
          <span className="tooltip__label">{point.label}</span>
          {point.details && <span className="tooltip__details">{point.details}</span>}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {point ? `${point.label}: ${point.valueLabel}` : ''}
      </p>
    </div>
  );
}

/** Index runs of consecutive points that have a value; nulls split the line. */
function valueRuns(points: readonly TimePoint[]): number[][] {
  const runs: number[][] = [];
  let run: number[] = [];
  points.forEach((p, i) => {
    if (p.value !== null) {
      run.push(i);
    } else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  });
  if (run.length > 0) runs.push(run);
  return runs;
}

/** Column with a square base and a rounded data end. */
function barPath(left: number, top: number, width: number, bottom: number): string {
  const r = Math.min(RADIUS, width / 2, bottom - top);
  const right = left + width;
  return `M${left},${bottom}V${top + r}A${r},${r} 0 0 1 ${left + r},${top}H${right - r}A${r},${r} 0 0 1 ${right},${top + r}V${bottom}Z`;
}

/**
 * Places tick labels on their points. When they don't all fit, year labels win: they go first,
 * and any other label that would overlap one already placed is dropped.
 */
function thinLabels(
  labels: Map<number, string>,
  points: readonly TimePoint[],
  x: (i: number) => number,
  width: number,
): { index: number; label: string; at: number }[] {
  const candidates: { index: number; label: string; at: number; half: number }[] = [];
  points.forEach((p, index) => {
    const label = labels.get(p.start);
    if (label === undefined) return;
    const half = (label.length * CHAR_PX) / 2;
    candidates.push({ index, label, at: Math.min(Math.max(x(index), half), width - half), half });
  });
  const isYear = (label: string) => /^\d{4}$/.test(label);
  const placed: typeof candidates = [];
  for (const pass of [true, false]) {
    for (const c of candidates) {
      if (isYear(c.label) !== pass) continue;
      if (placed.every((p) => Math.abs(p.at - c.at) >= p.half + c.half + 8)) placed.push(c);
    }
  }
  return placed.sort((a, b) => a.index - b.index).map(({ index, label, at }) => ({ index, label, at }));
}

function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function clamp(n: number, max: number): number {
  return Math.max(0, Math.min(max, n));
}
