import { NORMALIZED_FIELDS, packPlays, unpackPlays, type PackedPlays } from '@/core/packedPlays';
import type { FileReport, NormalizedPlay } from '@/core/types';
import type { NormalizedSource } from '@/ingest/ingest';

/**
 * Keeps normalized plays in IndexedDB between visits. Only what's in NormalizedPlay is stored
 * (no username, IP address or user agent: adapters never copy those). Settings-dependent data
 * like local times is not stored; it's rebuilt on load.
 */
const DB_NAME = 'musicbundle';
const STORE = 'saved';
const KEY = 'sources';
/** Bump when the saved shape changes in a way unpackPlays can't absorb; older saves are then ignored. */
const SAVE_VERSION = 1;

interface SavedSources {
  version: number;
  savedAt: number;
  sources: { report: FileReport; plays: PackedPlays }[];
}

export async function saveSources(sources: readonly NormalizedSource[]): Promise<void> {
  const value: SavedSources = {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    sources: sources.map((s) => ({ report: s.report, plays: packPlays(s.plays, NORMALIZED_FIELDS) })),
  };
  await withStore('readwrite', (store) => store.put(value, KEY));
}

/** What was saved last time, or null if nothing (or nothing usable) was. */
export async function loadSources(): Promise<NormalizedSource[] | null> {
  const value = (await withStore('readonly', (store) => store.get(KEY))) as SavedSources | null | undefined;
  if (!value || value.version !== SAVE_VERSION) return null;
  return value.sources.map((s) => ({
    report: s.report,
    plays: unpackPlays<NormalizedPlay>(s.plays, NORMALIZED_FIELDS),
  }));
}

export async function forgetSources(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    // Another tab holds the database open; it's deleted as soon as that tab closes it.
    request.onblocked = () => resolve();
  });
}

/**
 * Opens the database, runs one request in one transaction, closes. A read never creates the
 * database: looking for saved data after "Forget my data" must not leave an empty one behind.
 */
function withStore<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    let missing = false;
    open.onupgradeneeded = () => {
      if (mode === 'readonly') {
        // Nothing was ever saved. Aborting the upgrade means the database isn't created.
        missing = true;
        open.transaction?.abort();
        return;
      }
      open.result.createObjectStore(STORE);
    };
    open.onerror = () => (missing ? resolve(null) : reject(open.error));
    open.onsuccess = () => {
      const db = open.result;
      // Close as soon as we're done, so "Forget my data" is never blocked by our own connection.
      const tx = db.transaction(STORE, mode);
      const request = op(tx.objectStore(STORE));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        reject(tx.error ?? request.error);
      };
    };
  });
}
