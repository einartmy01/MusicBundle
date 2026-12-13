import { useEffect, useId, useMemo, useState } from 'react';
import { applyFilters, DEFAULT_FILTERS, settingsFor, type Filters } from '@/core/filters';
import { STATS } from '@/stats/registry';
import type { StatContext } from '@/stats/types';
import { FileDrop, FilePickerButton } from './FileDrop';
import { FilterBar } from './FilterBar';
import { LoadProgressBar } from './LoadProgressBar';
import { LoadReport } from './LoadReport';
import { SettingsPanel } from './SettingsPanel';
import { StatCard } from './StatCard';
import { useDataset } from './useDataset';
import { usePreferences } from './usePreferences';

export function App() {
  const [preferences, setPreferences] = usePreferences();
  const { dataset, saved, generation, busy, progress, error, addFiles, loadSample, forget } = useDataset(
    preferences.timeZone,
  );
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsId = useId();

  // New data, fresh filters: a year selected for the old data may not exist in the new.
  // (A time-zone change keeps the same plays, and the filters.)
  useEffect(() => setFilters(DEFAULT_FILTERS), [generation]);

  const plays = useMemo(() => (dataset ? applyFilters(dataset, filters) : []), [dataset, filters]);
  const ctx: StatContext = useMemo(
    () => ({
      capabilities: dataset?.capabilities ?? new Set(),
      settings: settingsFor(filters, preferences.settings),
    }),
    [dataset, filters, preferences.settings],
  );
  const countries = useMemo(() => dataset?.countries.map((c) => c.code) ?? [], [dataset]);

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1 className="app-header__title">MusicBundle</h1>
          <p className="app-header__subtitle">Your listening history, computed in your browser</p>
        </div>
        <div className="app-header__actions">
          {dataset && busy === 'loading' && <LoadProgressBar progress={progress} fallback="Reading files…" />}
          {dataset && busy === 'relocalizing' && <span className="muted">Updating time zones…</span>}
          {dataset && <FilePickerButton onFiles={addFiles} label="Add files" />}
          {dataset && (
            <button type="button" className="button" onClick={forget}>
              {saved === 'saved' ? 'Forget my data' : 'Start over'}
            </button>
          )}
          <button
            type="button"
            className="button"
            aria-expanded={settingsOpen}
            aria-controls={settingsId}
            onClick={() => setSettingsOpen((o) => !o)}
          >
            Settings
          </button>
        </div>
      </header>

      {settingsOpen && (
        <SettingsPanel
          id={settingsId}
          preferences={preferences}
          onChange={setPreferences}
          countries={countries}
          saved={saved}
          onForget={forget}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {error && (
        <p className="app-error" role="alert">
          Something went wrong reading your data: {error}
        </p>
      )}

      {!dataset ? (
        busy === 'starting' ? (
          <p className="app-starting muted">Looking for saved data…</p>
        ) : (
          <FileDrop
            onFiles={addFiles}
            onSample={loadSample}
            loading={busy === 'loading'}
            progress={progress}
          />
        )
      ) : (
        <main>
          <FilterBar
            dataset={dataset}
            filters={filters}
            onChange={setFilters}
            thresholdMs={preferences.settings.countThresholdMs}
          />
          <LoadReport dataset={dataset} saved={saved} />
          <div className="dashboard">
            {STATS.map((stat) => (
              <StatCard key={stat.id} stat={stat} plays={plays} ctx={ctx} />
            ))}
          </div>
        </main>
      )}
    </div>
  );
}
