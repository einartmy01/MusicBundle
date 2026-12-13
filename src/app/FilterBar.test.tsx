// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FILTERS, type Filters } from '@/core/filters';
import { summarize } from '@/ingest/ingest';
import { makePlay } from '@/testing/makePlay';
import { FilterBar } from './FilterBar';

afterEach(cleanup);

const play = (iso: string, country: string, msPlayed = 200_000) =>
  makePlay({ endTime: Date.parse(iso), country, msPlayed });
// More time in Italy (the trip) than at home, so the country list order is meaningful.
const dataset = summarize([
  play('2024-03-10T12:00:00Z', 'NO'),
  play('2025-07-10T12:00:00Z', 'IT', 3_600_000),
  play('2025-07-17T12:00:00Z', 'IT', 3_600_000),
  play('2025-09-01T12:00:00Z', 'NO'),
]);

function setup(filters: Filters = DEFAULT_FILTERS, thresholdMs = 30_000) {
  const onChange = vi.fn();
  render(<FilterBar dataset={dataset} filters={filters} onChange={onChange} thresholdMs={thresholdMs} />);
  return onChange;
}

describe('FilterBar', () => {
  it('offers all time, the last 12 months, each year (newest first) and custom dates', () => {
    setup();
    const options = [...(screen.getByLabelText('Period') as HTMLSelectElement).options].map((o) => o.text);
    expect(options).toEqual(['All time', 'Last 12 months of data', '2025', '2024', 'Custom dates…']);
  });

  it('picks a year', () => {
    const onChange = setup();
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'year:2024' } });
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, range: { kind: 'year', year: 2024 } });
  });

  it("starts custom dates on the selected country's visit", () => {
    const onChange = setup({ ...DEFAULT_FILTERS, country: 'IT' });
    fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'custom' } });
    expect(onChange).toHaveBeenCalledWith({
      ...DEFAULT_FILTERS,
      country: 'IT',
      range: { kind: 'custom', from: '2025-07-10', to: '2025-07-17' },
    });
  });

  it('shows date inputs bounded by the data for a custom range', () => {
    const onChange = setup({ ...DEFAULT_FILTERS, range: { kind: 'custom', from: '2025-07-10', to: '2025-07-17' } });
    const from = screen.getByLabelText('From') as HTMLInputElement;
    expect([from.value, from.min, from.max]).toEqual(['2025-07-10', '2024-03-10', '2025-09-01']);
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2025-07-20' } });
    expect(onChange.mock.calls[0]![0].range).toEqual({ kind: 'custom', from: '2025-07-10', to: '2025-07-20' });
  });

  it('lists countries by listening time', () => {
    const onChange = setup();
    const country = screen.getByLabelText('Country') as HTMLSelectElement;
    expect([...country.options].map((o) => o.value)).toEqual(['', 'IT', 'NO']);
    fireEvent.change(country, { target: { value: 'IT' } });
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, country: 'IT' });
  });

  it('names the threshold from Settings, and hides the toggle when every play counts', () => {
    setup(DEFAULT_FILTERS, 45_000);
    expect(screen.getByLabelText('Count only plays of 45 s or more')).toBeTruthy();
    cleanup();
    setup(DEFAULT_FILTERS, 0);
    expect(screen.queryByLabelText(/Count only plays/)).toBeNull();
  });
});
