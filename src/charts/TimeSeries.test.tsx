// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TimeSeries, type TimePoint } from './TimeSeries';

afterEach(cleanup);

const DAY = 86_400_000;
const points = (values: (number | null)[]): TimePoint[] =>
  values.map((value, i) => ({
    start: Date.UTC(2026, 0, 5) + i * 7 * DAY,
    value,
    label: `Week ${i + 1}`,
    valueLabel: `${value} h`,
  }));

function renderChart(values: (number | null)[], form?: 'auto' | 'line') {
  return render(
    <TimeSeries points={points(values)} unit="week" ariaLabel="Hours per week" formatAxisValue={String} form={form} />,
  );
}

const announced = () => document.querySelector('.timeseries .sr-only')!.textContent;

describe('TimeSeries', () => {
  it('draws a column per non-zero period', () => {
    const { container } = renderChart([3, 0, 5]);
    expect(container.querySelectorAll('.timeseries__bar')).toHaveLength(2);
    expect(container.querySelector('.timeseries__line')).toBeNull();
  });

  it('switches to a line beyond 60 periods', () => {
    const { container } = renderChart(Array.from({ length: 61 }, (_, i) => i % 7));
    expect(container.querySelectorAll('.timeseries__bar')).toHaveLength(0);
    expect(container.querySelector('.timeseries__line')).toBeTruthy();
  });

  it('draws a line for few periods when asked to', () => {
    const { container } = renderChart([3, 7, 5], 'line');
    expect(container.querySelectorAll('.timeseries__bar')).toHaveLength(0);
    expect(container.querySelectorAll('.timeseries__line')).toHaveLength(1);
  });

  it('leaves a gap for periods without a value, and marks a lone point', () => {
    const { container } = renderChart([3, 4, null, 6, null, 2, 5], 'line');
    // Runs: [3, 4], [6], [2, 5] → two line pieces and one dot; the gaps are never drawn as zero.
    expect(container.querySelectorAll('.timeseries__line')).toHaveLength(2);
    expect(container.querySelectorAll('.timeseries__point')).toHaveLength(1);
    expect(container.querySelector('.timeseries__line')!.getAttribute('d')!.match(/[ML]/g)).toEqual(['M', 'L']);
  });

  it('skips columns without a value', () => {
    const { container } = renderChart([3, null, 5]);
    expect(container.querySelectorAll('.timeseries__bar')).toHaveLength(2);
  });

  it('labels round value ticks from zero', () => {
    const { container } = renderChart([3, 7, 5]);
    const ticks = [...container.querySelectorAll('text[text-anchor="end"]')].map((t) => t.textContent);
    expect(ticks).toEqual(['0', '2', '4', '6', '8']);
  });

  it('walks the points with the keyboard and announces each', () => {
    renderChart([3, 7, 5]);
    const figure = screen.getByRole('figure', { name: 'Hours per week' });
    fireEvent.focus(figure);
    expect(announced()).toBe('Week 1: 3 h');
    fireEvent.keyDown(figure, { key: 'ArrowRight' });
    expect(announced()).toBe('Week 2: 7 h');
    fireEvent.keyDown(figure, { key: 'End' });
    expect(screen.getByRole('tooltip').textContent).toBe('5 hWeek 3');
    fireEvent.keyDown(figure, { key: 'ArrowRight' });
    expect(announced()).toBe('Week 3: 5 h');
    fireEvent.blur(figure);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('shows the tooltip for the column under the pointer', () => {
    const { container } = renderChart([3, 7, 5]);
    // jsdom has no layout: the chart is 640px wide from x = 0, plot from 44 to 632, ~196px a column.
    fireEvent.pointerMove(container.querySelector('svg')!, { clientX: 340 });
    expect(screen.getByRole('tooltip').textContent).toBe('7 hWeek 2');
  });
});

describe('TimeSeries x labels', () => {
  it('keeps year labels when there is no room for every label', () => {
    // 36 months on a 640px chart: month ticks are quarterly, and there's room for some but not all.
    const months = Array.from({ length: 36 }, (_, i) => ({
      start: Date.UTC(2024, i, 1),
      value: 1,
      label: `m${i}`,
      valueLabel: '1 h',
    }));
    const { container } = render(
      <TimeSeries points={months} unit="month" ariaLabel="Months" formatAxisValue={String} />,
    );
    const labels = [...container.querySelectorAll('text[text-anchor="middle"]')].map((t) => t.textContent);
    expect(labels).toEqual(expect.arrayContaining(['2024', '2025', '2026']));
  });
});
