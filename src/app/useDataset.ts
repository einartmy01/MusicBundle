import { useCallback, useMemo, useState } from 'react';
import type { Dataset } from '@/core/types';
import { generateSampleExtended } from '@/dev/generateSample';
import { buildDataset, ingestSource, type IngestedSource } from '@/ingest/ingest';
import { readFiles } from '@/ingest/readFiles';

/**
 * Holds the loaded data. Files are normalized as they arrive and only the normalized plays
 * are kept (raw JSON is dropped), so adding more files later is cheap.
 *
 * TODO(roadmap): move readFiles + ingestSource into a Web Worker; persist parts in IndexedDB.
 */
export function useDataset() {
  // Dev convenience: open http://localhost:5173/?sample to start with the generated sample loaded.
  const [parts, setParts] = useState<IngestedSource[]>(() =>
    new URLSearchParams(window.location.search).has('sample') ? [sampleSource()] : [],
  );
  const [loading, setLoading] = useState(false);

  const dataset: Dataset | null = useMemo(
    () => (parts.length > 0 ? buildDataset(parts) : null),
    [parts],
  );

  const addFiles = useCallback(async (files: Iterable<File>) => {
    setLoading(true);
    try {
      const sources = await readFiles(files);
      const ingested = sources.map((s) => ingestSource(s));
      setParts((prev) => [...prev, ...ingested]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSample = useCallback(() => setParts([sampleSource()]), []);

  const clear = useCallback(() => setParts([]), []);

  return { dataset, loading, addFiles, loadSample, clear };
}

function sampleSource(): IngestedSource {
  return ingestSource({ name: 'Generated sample (extended format)', data: generateSampleExtended() });
}
