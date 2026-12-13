import { useEffect, useMemo, useState } from 'react';
import { applyFilters, DEFAULT_FILTERS, settingsFor, type Filters } from '@/core/filters';
import { STATS } from '@/stats/registry';
import type { StatContext } from '@/stats/types';
import { FileDrop, FilePickerButton } from './FileDrop';
import { FilterBar } from './FilterBar';
import { LoadReport } from './LoadReport';
import { StatCard } from './StatCard';
import { useDataset } from './useDataset';

export function App() {
  const { dataset, loading, addFiles, loadSample, clear } = useDataset();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);

  // New data, fresh filters: a year selected for the old data may not exist in the new.
  useEffect(() => setFilters(DEFAULT_FILTERS), [dataset]);


  const plays = useMemo(() => (dataset ? applyFilters(dataset, filters) : []), [dataset, filters]);
  const ctx: StatContext = useMemo(
    () => ({ capabilities: dataset?.capabilities ?? new Set(), settings: settingsFor(filters) }),
    [dataset, filters],
  );

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1 className="app-header__title">MusicBundle</h1>
          <p className="app-header__subtitle">Your listening history, computed in your browser</p>
        </div>
        {dataset && (
          <div className="app-header__actions">
            {loading && <span className="muted">Reading files…</span>}
            <FilePickerButton onFiles={addFiles} label="Add files" />
            <button type="button" className="button" onClick={clear}>
              Start over
            </button>
          </div>
        )}
      </header>

      {!dataset ? (
        <FileDrop onFiles={addFiles} onSample={loadSample} loading={loading} />
      ) : (
        <main>
          <FilterBar dataset={dataset} filters={filters} onChange={setFilters} />
          <LoadReport dataset={dataset} />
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
