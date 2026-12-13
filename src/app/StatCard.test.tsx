// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@/core/settings';
import type { Capability } from '@/core/types';
import { defineStat, type StatContext } from '@/stats/types';
import { makePlay } from '@/testing/makePlay';
import { StatCard } from './StatCard';

afterEach(cleanup);

const ctx = (caps: Capability[] = ['music']): StatContext => ({
  capabilities: new Set(caps),
  settings: DEFAULT_SETTINGS,
});
const plays = [makePlay(), makePlay()];

const stat = defineStat({
  id: 'test',
  title: 'Test stat',
  description: 'What it shows',
  table: true,
  compute: (p) => ({ n: p.length }),
  isEmpty: (r) => r.n === 0,
  View: ({ result, view }) => (
    <p>
      {view}: {result.n} plays
    </p>
  ),
});

describe('StatCard', () => {
  it('renders the title, description and the view', () => {
    render(<StatCard stat={stat} plays={plays} ctx={ctx()} />);
    expect(screen.getByRole('region', { name: 'Test stat' })).toBeTruthy();
    expect(screen.getByText('What it shows')).toBeTruthy();
    expect(screen.getByText('chart: 2 plays')).toBeTruthy();
  });

  it('switches between chart and table', () => {
    render(<StatCard stat={stat} plays={plays} ctx={ctx()} />);
    const toggle = screen.getByRole('button', { name: 'Show table' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(screen.getByText('table: 2 plays')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show chart' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the empty state when the result is empty', () => {
    render(<StatCard stat={stat} plays={[]} ctx={ctx()} />);
    expect(screen.getByText('Nothing to show for this selection.')).toBeTruthy();
  });

  it('explains a missing capability, without a table toggle', () => {
    render(<StatCard stat={{ ...stat, requires: ['album', 'skipped'] }} plays={plays} ctx={ctx()} />);
    expect(screen.getByText(/Needs album names, skip flags, which the loaded files don't include/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('hides itself when told to', () => {
    const { container } = render(
      <StatCard stat={{ ...stat, requires: ['podcast'], whenMissing: 'hide' }} plays={plays} ctx={ctx()} />,
    );
    expect(container.innerHTML).toBe('');
  });

  it('keeps a failing stat inside its own card', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = defineStat({
      ...stat,
      compute: () => {
        throw new Error('boom');
      },
    });
    render(<StatCard stat={broken} plays={plays} ctx={ctx()} />);
    expect(screen.getByText('This stat failed: boom')).toBeTruthy();
    vi.restoreAllMocks();
  });
});
