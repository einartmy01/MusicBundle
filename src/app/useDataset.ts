import { useCallback, useEffect, useRef, useState } from 'react';
import type { TimeZoneOptions } from '@/core/preferences';
import type { Dataset } from '@/core/types';
import type { LoadProgress } from '@/ingest/readFiles';
import { askWorker } from '@/worker/client';
import type { SaveState, WorkerRequest } from '@/worker/protocol';

/** What the worker is busy with: 'starting' = looking for saved data on page load. */
export type Busy = 'starting' | 'loading' | 'relocalizing' | 'forgetting';

/**
 * The loaded data. All reading, parsing and saving happens in the ingest worker; the page only
 * receives the finished Dataset. Starts with the data saved on an earlier visit, if any
 * (or the generated sample for ?sample), and re-runs local times when the time-zone options change.
 */
export function useDataset(timeZone: TimeZoneOptions) {
  const [data, setData] = useState<{ dataset: Dataset | null; saved: SaveState | null; generation: number }>({
    dataset: null,
    saved: null,
    generation: 0,
  });
  const [busy, setBusy] = useState<Busy | null>('starting');
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timeZoneRef = useRef(timeZone);
  timeZoneRef.current = timeZone;
  const inFlight = useRef(0);

  const run = useCallback(async (request: WorkerRequest, kind: Busy) => {
    inFlight.current++;
    setBusy(kind);
    setError(null);
    try {
      const loaded = await askWorker(request, setProgress);
      setData((prev) => ({
        dataset: loaded.dataset,
        saved: loaded.saved,
        // Filters reset on new data only, not when the same plays get new local times.
        generation: loaded.newData ? prev.generation + 1 : prev.generation,
      }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (--inFlight.current === 0) {
        setBusy(null);
        setProgress(null);
      }
    }
  }, []);

  useEffect(() => {
    // Dev convenience: open http://localhost:5173/?sample to start with the generated sample.
    const sample = new URLSearchParams(window.location.search).has('sample');
    void run({ type: sample ? 'sample' : 'restore', timeZone: timeZoneRef.current }, 'starting');
  }, [run]);

  const appliedTimeZone = useRef(timeZone);
  useEffect(() => {
    if (appliedTimeZone.current === timeZone) return;
    appliedTimeZone.current = timeZone;
    void run({ type: 'relocalize', timeZone }, 'relocalizing');
  }, [run, timeZone]);

  const addFiles = useCallback(
    (files: File[]) => run({ type: 'add', files, timeZone: timeZoneRef.current }, 'loading'),
    [run],
  );
  const loadSample = useCallback(() => run({ type: 'sample', timeZone: timeZoneRef.current }, 'loading'), [run]);
  const forget = useCallback(() => run({ type: 'forget' }, 'forgetting'), [run]);

  return { ...data, busy, progress, error, addFiles, loadSample, forget };
}
