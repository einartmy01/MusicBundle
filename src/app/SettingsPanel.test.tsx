// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES, type Preferences } from '@/core/preferences';
import type { SaveState } from '@/worker/protocol';
import { SettingsPanel } from './SettingsPanel';

afterEach(cleanup);

function setup(preferences: Preferences = DEFAULT_PREFERENCES, saved: SaveState | null = 'saved') {
  const onChange = vi.fn();
  const onForget = vi.fn();
  render(
    <SettingsPanel
      id="settings"
      preferences={preferences}
      onChange={onChange}
      countries={['NO', 'US', 'IT']}
      saved={saved}
      onForget={onForget}
      onClose={() => {}}
    />,
  );
  return { onChange, onForget };
}

describe('SettingsPanel', () => {
  it('changes the count threshold and the top-list length', () => {
    const { onChange } = setup();
    fireEvent.change(screen.getByLabelText('Shortest play that counts as a stream'), { target: { value: '60' } });
    expect(onChange.mock.calls[0]![0].settings).toEqual({ countThresholdMs: 60_000, topN: 10 });
    fireEvent.change(screen.getByLabelText('Rows in top lists'), { target: { value: '25' } });
    expect(onChange.mock.calls[1]![0].settings).toEqual({ countThresholdMs: 30_000, topN: 25 });
  });

  it('offers a zone picker for multi-zone countries in the data only', () => {
    const { onChange } = setup();
    const us = screen.getByLabelText('United States') as HTMLSelectElement;
    expect(us.value).toBe('America/New_York');
    expect(screen.queryByLabelText('Norway')).toBeNull();
    fireEvent.change(us, { target: { value: 'America/Los_Angeles' } });
    expect(onChange.mock.calls[0]![0].timeZone).toEqual({ mode: 'played', overrides: { US: 'America/Los_Angeles' } });
  });

  it('drops an override that is set back to the built-in zone', () => {
    const { onChange } = setup({
      ...DEFAULT_PREFERENCES,
      timeZone: { mode: 'played', overrides: { US: 'America/Denver' } },
    });
    fireEvent.change(screen.getByLabelText('United States'), { target: { value: 'America/New_York' } });
    expect(onChange.mock.calls[0]![0].timeZone.overrides).toEqual({});
  });

  it("hides the zone pickers in 'my time zone' mode", () => {
    const { onChange } = setup({ ...DEFAULT_PREFERENCES, timeZone: { mode: 'mine', overrides: {} } });
    expect(screen.queryByLabelText('United States')).toBeNull();
    fireEvent.click(screen.getByLabelText(/Where each play happened/));
    expect(onChange.mock.calls[0]![0].timeZone.mode).toBe('played');
  });

  it('switches the theme', () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(onChange.mock.calls[0]![0].theme).toBe('dark');
  });

  it('offers "Forget my data" only for saved data', () => {
    const { onForget } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Forget my data' }));
    expect(onForget).toHaveBeenCalledOnce();
    cleanup();
    setup(DEFAULT_PREFERENCES, 'sample');
    expect(screen.queryByRole('button', { name: 'Forget my data' })).toBeNull();
    expect(screen.getByText('Sample data is not saved.')).toBeTruthy();
  });

  it('resets everything to the defaults', () => {
    const { onChange } = setup({ ...DEFAULT_PREFERENCES, theme: 'dark' });
    fireEvent.click(screen.getByRole('button', { name: 'Reset settings' }));
    expect(onChange).toHaveBeenCalledWith(DEFAULT_PREFERENCES);
  });
});
