/// <reference lib="webworker" />
/**
 * The ingest worker: reads files, unzips, parses, normalizes, saves and builds the Dataset off
 * the main thread, so a 500k-play history doesn't freeze the page. It keeps the normalized
 * sources in memory, so a time-zone change only redoes local times.
 */
import { packPlays, PLAY_FIELDS, transferablesOf } from '@/core/packedPlays';
import type { TimeZoneOptions } from '@/core/preferences';
import { generateSampleExtended } from '@/dev/generateSample';
import { buildDataset, normalizeSource, type NormalizedSource } from '@/ingest/ingest';
import { readInputs, type LoadProgress } from '@/ingest/readFiles';
import type { SaveState, WorkerMessage, WorkerRequest, WorkerResult } from './protocol';
import { forgetSources, loadSources, saveSources } from './storage';

declare const self: DedicatedWorkerGlobalScope;

interface Part {
  source: NormalizedSource;
  /** Generated sample data: shown, never saved. */
  sample: boolean;
}

let parts: Part[] = [];
let saveState: SaveState | null = null;
let queue: Promise<void> = Promise.resolve();

self.onmessage = (event: MessageEvent<{ id: number; request: WorkerRequest }>) => {
  const { id, request } = event.data;
  // One request at a time, in order: a time-zone change sent mid-load runs after the load.
  queue = queue.then(() => handle(id, request));
};

async function handle(id: number, request: WorkerRequest): Promise<void> {
  const post = (message: WorkerMessage, transfer: Transferable[] = []) => self.postMessage(message, transfer);
  try {
    const result = await run(request, (progress) => post({ id, type: 'progress', progress }));
    post({ id, type: 'done', result }, result.dataset ? transferablesOf(result.dataset.plays) : []);
  } catch (e) {
    post({ id, type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
}

async function run(request: WorkerRequest, onProgress: (p: LoadProgress) => void): Promise<WorkerResult> {
  switch (request.type) {
    case 'restore': {
      const saved = await loadSources().catch((e: unknown) => {
        console.warn('Could not read saved data', e);
        return null;
      });
      parts = (saved ?? []).map((source) => ({ source, sample: false }));
      saveState = saved ? 'saved' : null;
      return result(request.timeZone, true);
    }
    case 'add': {
      const sources = await readInputs(request.files, onProgress);
      parts = [...parts, ...sources.map((source) => ({ source, sample: false }))];
      onProgress({ step: 'Saving in this browser', done: 1, total: 1 });
      saveState = await save();
      return result(request.timeZone, true);
    }
    case 'sample': {
      const data = generateSampleExtended();
      parts = [{ source: normalizeSource({ name: 'Generated sample (extended format)', data }), sample: true }];
      saveState = 'sample';
      return result(request.timeZone, true);
    }
    case 'relocalize':
      return result(request.timeZone, false);
    case 'forget':
      parts = [];
      saveState = null;
      await forgetSources();
      return { dataset: null, saved: null, newData: true };
  }
}

async function save(): Promise<SaveState> {
  const real = parts.filter((p) => !p.sample).map((p) => p.source);
  if (real.length === 0) return 'sample';
  try {
    await saveSources(real);
    return 'saved';
  } catch (e) {
    console.warn('Could not save in IndexedDB', e);
    return 'failed';
  }
}

function result(timeZone: TimeZoneOptions, newData: boolean): WorkerResult {
  if (parts.length === 0) return { dataset: null, saved: saveState, newData };
  const { plays, ...rest } = buildDataset(
    parts.map((p) => p.source),
    { timeZone },
  );
  return { dataset: { ...rest, plays: packPlays(plays, PLAY_FIELDS) }, saved: saveState, newData };
}
