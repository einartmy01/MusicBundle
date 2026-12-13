import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { snapTicks, timeTicks, valueTicks, type TimeUnit } from './timeAxis';

export interface TimePoint {
  /** Local start of the period. */
  start: number;
  value: number;
  /** Period name for the tooltip, e.g. "March 2025". */
  label: string;
  /** The value as the tooltip leads with it, e.g. "42 h 10 min". */
  valueLabel: string;
  details?: string;
}

/** Above this many points, columns get too thin to read: draw an area instead. */
const MAX_COLUMNS = 60;

/**
 * One series over time. The only file that knows about Recharts: stats pass plain points.
 * Columns for up to 60 periods (per-mark hover), a 2px line with a 10% wash beyond that
 * (crosshair hover). Keyboard: focus the chart and use the arrow keys (Recharts' accessibility layer).
 */
export function TimeSeries({
  points,
  unit,
  ariaLabel,
  formatAxisValue,
  height = 240,
}: {
  points: readonly TimePoint[];
  unit: TimeUnit;
  ariaLabel: string;
  formatAxisValue: (value: number) => string;
  height?: number;
}) {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return null;

  const tickLabels = snapTicks(
    points.map((p) => p.start),
    timeTicks(first.start, last.start, unit),
  );
  const data = points.map((p) => ({ ...p, key: String(p.start) }));
  const ticks = [...tickLabels.keys()].map(String);
  const asColumns = points.length <= MAX_COLUMNS;
  const yTicks = valueTicks(points.reduce((m, p) => Math.max(m, p.value), 0));

  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--gridline)" />
      <XAxis
        dataKey="key"
        ticks={ticks}
        interval={0}
        tickFormatter={(key: string) => tickLabels.get(Number(key)) ?? ''}
        tickLine={false}
        axisLine={{ stroke: 'var(--baseline)' }}
        tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
        tickMargin={6}
      />
      <YAxis
        ticks={yTicks}
        domain={[0, yTicks[yTicks.length - 1]!]}
        tickFormatter={formatAxisValue}
        width={44}
        axisLine={false}
        tickLine={false}
        tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
      />
      <Tooltip
        content={(props) => <TimeTooltip {...props} />}
        cursor={asColumns ? { fill: 'var(--hover-wash)' } : { stroke: 'var(--baseline)', strokeWidth: 1 }}
        isAnimationActive={false}
      />
    </>
  );

  return (
    <div className="timeseries" role="figure" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height={height}>
        {asColumns ? (
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="15%">
            {axes}
            <Bar
              dataKey="value"
              fill="var(--accent)"
              activeBar={{ fill: 'var(--accent-hover)' }}
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            />
          </BarChart>
        ) : (
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            {axes}
            <Area
              type="linear"
              dataKey="value"
              stroke="var(--accent)"
              strokeWidth={2}
              fill="var(--accent)"
              fillOpacity={0.1}
              dot={false}
              activeDot={{ r: 4, fill: 'var(--accent)', stroke: 'var(--surface-1)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function TimeTooltip({ active, payload }: TooltipContentProps) {
  const point = payload?.[0]?.payload as TimePoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="tooltip">
      <strong className="tooltip__value">{point.valueLabel}</strong>
      <span className="tooltip__label">{point.label}</span>
      {point.details && <span className="tooltip__details">{point.details}</span>}
    </div>
  );
}
