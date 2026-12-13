import { PLAY_FIELDS, unpackPlays } from '@/core/packedPlays';
import type { Dataset, Play } from '@/core/types';
import type { LoadProgress } from '@/ingest/readFiles';
import type { SaveState, WorkerMessage, WorkerRequest } from './protocol';

export interface Loaded {
  dataset: Dataset | null;
  saved: SaveState | null;
  newData: boolean;
}

interface Pending {
  resolve: (loaded: Loaded) => void;
  reject: (error: Error) => void;
  onProgress?: (progress: LoadProgress) => void;
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

/** Sends one request to the ingest worker (started on first use, one per page). */
export function askWorker(request: WorkerRequest, onProgress?: (progress: LoadProgress) => void): Promise<Loaded> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, request });
  });
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./ingest.worker.ts', import.meta.url), { type: 'module', name: 'ingest' });
  worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
    const message = event.data;
    const entry = pending.get(message.id);
    if (!entry) return;
    if (message.type === 'progress') {
      entry.onProgress?.(message.progress);
      return;
    }
    pending.delete(message.id);
    if (message.type === 'error') {
      entry.reject(new Error(message.message));
      return;
    }
    const { dataset, saved, newData } = message.result;
    entry.resolve({
      dataset: dataset ? { ...dataset, plays: unpackPlays<Play>(dataset.plays, PLAY_FIELDS) } : null,
      saved,
      newData,
    });
  };
  // The worker script itself failed (e.g. didn't load): fail everything waiting, start fresh next time.
  worker.onerror = (event) => {
    event.preventDefault();
    for (const entry of pending.values()) entry.reject(new Error(event.message || 'The ingest worker failed.'));
    pending.clear();
    worker?.terminate();
    worker = null;
  };
  return worker;
}
