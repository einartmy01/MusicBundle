// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Heatmap, heatStep } from './Heatmap';

afterEach(cleanup);

// 2 rows × 3 columns; the first column of row 0 and the last of row 1 are holes.
const values = [
  [null, 2, 4],
  [1, 3, null],
];

function renderGrid() {
  return render(
    <Heatmap
      layout="compact"
      values={values}
      max={4}
      rowLabels={['A', 'B']}
      columnLabels={['c0', '', 'c2']}
      cell={(r, c) => ({ value: String(values[r]![c]), label: `r${r}c${c}` })}
      ariaLabel="Grid"
      legend={{ low: 'Less', high: 'More' }}
    />,
  );
}

const announced = () => document.querySelector('.heatmap .sr-only')!.textContent;

describe('Heatmap', () => {
  it('maps values to steps by share of the maximum', () => {
    expect([0, 1, 4, 99].map((v) => heatStep(v, 4))).toEqual([0, 2, 7, 7]);
  });

  it('draws holes blank, not as cells', () => {
    const { container } = renderGrid();
    expect(container.querySelectorAll('.heatmap__cell')).toHaveLength(4);
    expect(container.querySelectorAll('.heatmap__hole')).toHaveLength(2);
  });

  it('starts keyboard focus on the first real cell and steps over holes', () => {
    const { container } = renderGrid();
    const grid = container.querySelector('.heatmap__grid')!;
    fireEvent.focus(grid);
    expect(announced()).toBe('r1c0: 1'); // column 0, row 0 is a hole
    fireEvent.keyDown(grid, { key: 'ArrowUp' }); // hole above, edge beyond: stay
    expect(announced()).toBe('r1c0: 1');
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    fireEvent.keyDown(grid, { key: 'ArrowRight' }); // r1c2 is a hole, nothing beyond: stay
    expect(announced()).toBe('r1c1: 3');
    expect(screen.getByRole('tooltip').textContent).toBe('3r1c1');
  });
});
