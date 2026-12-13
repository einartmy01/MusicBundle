import type { PackedPlays } from '@/core/packedPlays';
import type { TimeZoneOptions } from '@/core/preferences';
import type { Dataset } from '@/core/types';
import type { LoadProgress } from '@/ingest/readFiles';

/** What the page asks the ingest worker to do. The worker handles requests one at a time, in order. */
export type WorkerRequest =
  /** Load what was saved on an earlier visit, if anything. */
  | { type: 'restore'; timeZone: TimeZoneOptions }
  /** Read dropped files (JSON or zip), add them to what's loaded, save. */
  | { type: 'add'; files: File[]; timeZone: TimeZoneOptions }
  /** Replace what's loaded with generated sample data (never saved). */
  | { type: 'sample'; timeZone: TimeZoneOptions }
  /** Same plays, new time-zone options: redo local times only. */
  | { type: 'relocalize'; timeZone: TimeZoneOptions }
  /** Drop everything, in memory and in IndexedDB. */
  | { type: 'forget' };

/**
 * Where the loaded plays live besides this page. 'saved': in IndexedDB for the next visit.
 * 'sample': generated data, never saved. 'failed': the browser refused (private mode, quota).
 */
export type SaveState = 'saved' | 'sample' | 'failed';

/** A Dataset with its plays packed into columns, so postMessage can transfer instead of copy. */
export type PackedDataset = Omit<Dataset, 'plays'> & { plays: PackedPlays };

export interface WorkerResult {
  dataset: PackedDataset | null;
  saved: SaveState | null;
  /** The set of files changed (not just a time-zone re-run), so the page resets its filters. */
  newData: boolean;
}

export type WorkerMessage =
  | { id: number; type: 'progress'; progress: LoadProgress }
  | { id: number; type: 'done'; result: WorkerResult }
  | { id: number; type: 'error'; message: string };
