import { useId } from 'react';
import { SegmentedControl } from '@/charts/SegmentedControl';
import {
  COUNT_THRESHOLD_SECONDS,
  DEFAULT_PREFERENCES,
  TOP_N_CHOICES,
  type Preferences,
  type ThemeChoice,
  type TimeZoneOptions,
} from '@/core/preferences';
import { formatCountry } from '@/lib/format';
import { browserTimeZone, timeZoneForCountry, zoneChoicesFor } from '@/lib/timezone';
import type { SaveState } from '@/worker/protocol';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Settings below the header: counting, time zones, theme, and the saved data. */
export function SettingsPanel({
  id,
  preferences,
  onChange,
  countries,
  saved,
  onForget,
  onClose,
}: {
  id: string;
  preferences: Preferences;
  onChange: (next: Preferences) => void;
  /** Country codes in the loaded data; multi-zone ones get a zone picker. */
  countries: readonly string[];
  saved: SaveState | null;
  onForget: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const { settings, timeZone } = preferences;
  const seconds = Math.round(settings.countThresholdMs / 1000);
  const setTimeZone = (next: Partial<TimeZoneOptions>) =>
    onChange({ ...preferences, timeZone: { ...timeZone, ...next } });
  const multiZone = countries.filter((code) => zoneChoicesFor(code).length > 0);

  return (
    <section id={id} className="settings" aria-labelledby={titleId}>
      <header className="settings__header">
        <h2 id={titleId} className="settings__title">
          Settings
        </h2>
        <button type="button" className="button button--small" onClick={onClose}>
          Close
        </button>
      </header>

      <div className="settings__groups">
        <fieldset className="settings__group">
          <legend>Counting</legend>
          <label className="settings__row">
            <span>Shortest play that counts as a stream</span>
            <select
              value={seconds}
              onChange={(e) =>
                onChange({
                  ...preferences,
                  settings: { ...settings, countThresholdMs: Number(e.target.value) * 1000 },
                })
              }
            >
              {withCurrent(COUNT_THRESHOLD_SECONDS, seconds).map((s) => (
                <option key={s} value={s}>
                  {s === 0 ? 'Every play counts' : s === 30 ? '30 s (as Spotify counts)' : `${s} s`}
                </option>
              ))}
            </select>
          </label>
          <label className="settings__row">
            <span>Rows in top lists</span>
            <select
              value={settings.topN}
              onChange={(e) => onChange({ ...preferences, settings: { ...settings, topN: Number(e.target.value) } })}
            >
              {withCurrent(TOP_N_CHOICES, settings.topN).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <p className="settings__hint">Listening time always includes every play; this only changes counts.</p>
        </fieldset>

        <fieldset className="settings__group">
          <legend>Time zones</legend>
          <label className="settings__radio">
            <input
              type="radio"
              name={`${id}-zone-mode`}
              checked={timeZone.mode === 'played'}
              onChange={() => setTimeZone({ mode: 'played' })}
            />
            Where each play happened (from its connection country)
          </label>
          <label className="settings__radio">
            <input
              type="radio"
              name={`${id}-zone-mode`}
              checked={timeZone.mode === 'mine'}
              onChange={() => setTimeZone({ mode: 'mine' })}
            />
            My time zone for every play ({browserTimeZone()})
          </label>
          {timeZone.mode === 'played' &&
            multiZone.map((code) => {
              const builtIn = timeZoneForCountry(code);
              return (
                <label key={code} className="settings__row">
                  <span>{formatCountry(code)}</span>
                  <select
                    value={timeZone.overrides[code] ?? builtIn}
                    onChange={(e) => {
                      const { [code]: _, ...rest } = timeZone.overrides;
                      setTimeZone({
                        overrides: e.target.value === builtIn ? rest : { ...rest, [code]: e.target.value },
                      });
                    }}
                  >
                    {zoneChoicesFor(code).map(({ zone, label }) => (
                      <option key={zone} value={zone}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          {timeZone.mode === 'played' && multiZone.length > 0 && (
            <p className="settings__hint">
              These countries span several time zones, and the export only says which country, so pick the
              zone you were in.
            </p>
          )}
        </fieldset>

        <fieldset className="settings__group">
          <legend>Appearance</legend>
          <div className="settings__row">
            <span>Theme</span>
            <SegmentedControl
              ariaLabel="Theme"
              options={THEMES}
              value={preferences.theme}
              onChange={(theme) => onChange({ ...preferences, theme })}
            />
          </div>
        </fieldset>

        <fieldset className="settings__group">
          <legend>Your data</legend>
          <p className="settings__hint">{SAVE_TEXT[saved ?? 'none']}</p>
          <div className="settings__actions">
            {saved === 'saved' && (
              <button type="button" className="button" onClick={onForget}>
                Forget my data
              </button>
            )}
            <button type="button" className="button" onClick={() => onChange(DEFAULT_PREFERENCES)}>
              Reset settings
            </button>
          </div>
        </fieldset>
      </div>
    </section>
  );
}

const SAVE_TEXT: Record<SaveState | 'none', string> = {
  saved:
    'Your plays are saved in this browser, so they are here next time. Only what the dashboard needs is kept (no username, IP address or device details), and nothing is uploaded.',
  sample: 'Sample data is not saved.',
  failed:
    'This browser did not let MusicBundle save your plays (a private window, or storage is full), so you need to load the files again next time.',
  none: 'No data loaded. Files you load are saved in this browser only.',
};

/** The preset choices plus the current value if it isn't one (e.g. set in an older version). */
function withCurrent(choices: readonly number[], current: number): number[] {
  return choices.includes(current) ? [...choices] : [...choices, current].sort((a, b) => a - b);
}
