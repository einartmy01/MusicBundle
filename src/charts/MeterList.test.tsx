// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MeterList, type MeterRow } from './MeterList';

afterEach(cleanup);

const rows: MeterRow[] = [
  { id: 'shuffle', label: 'Shuffle', value: 0.35, valueLabel: '35%', details: '35 h of 100 h' },
  { id: 'private', label: 'Private session', value: 0, valueLabel: '0%', details: '0 h of 100 h' },
];

describe('MeterList', () => {
  it('names each row with its figure, and draws nothing for zero', () => {
    const { container } = render(<MeterList rows={rows} ariaLabel="Listening modes" />);
    const list = screen.getByRole('list', { name: 'Listening modes' });
    const items = [...list.querySelectorAll('li')].map((li) => li.getAttribute('aria-label'));
    expect(items).toEqual(['Shuffle: 35%', 'Private session: 0%']);
    const fills = container.querySelectorAll<HTMLElement>('.meters__fill');
    expect(fills).toHaveLength(1);
    expect(fills[0]!.style.width).toBe('max(2px, 35%)');
  });

  it('shows the same tooltip on keyboard focus as on hover', () => {
    render(<MeterList rows={rows} ariaLabel="Listening modes" />);
    const [shuffle, incognito] = screen.getAllByRole('listitem');
    fireEvent.focus(shuffle!);
    expect(screen.getByRole('tooltip').textContent).toBe('35%Shuffle35 h of 100 h');
    fireEvent.blur(shuffle!);
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.pointerEnter(incognito!);
    expect(screen.getByRole('tooltip').textContent).toBe('0%Private session0 h of 100 h');
  });
});
