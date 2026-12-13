import { unzipSync } from 'fflate';
import { FORMATS } from './formats';
import { normalizeSource, type NormalizedSource, type RawSource } from './ingest';

/** What the loader is doing, for a progress bar. `total` 0 means "can't tell yet". */
export interface LoadProgress {
  step: string;
  done: number;
  total: number;
}

/** A dropped file: `File` in the browser (and in Node 20+, which tests use). */
export interface InputFile {
  name: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/**
 * Reads dropped files (JSON exports or the whole my_spotify_data.zip) into normalized sources,
 * one file at a time so each file's raw JSON can be collected before the next is parsed.
 * Runs in the ingest worker; nothing leaves the browser.
 */
export async function readInputs(
  files: readonly InputFile[],
  onProgress: (progress: LoadProgress) => void = () => {},
): Promise<NormalizedSource[]> {
  const out: NormalizedSource[] = [];
  // Zips add their entries as they're opened, so the total can grow.
  let total = files.length;
  let done = 0;

  const read = (name: string, bytes: Uint8Array) => {
    onProgress({ step: `Reading ${name}`, done, total });
    out.push(normalizeSource(parseJson(name, bytes)));
    done++;
  };

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (isZip(bytes)) {
      onProgress({ step: `Unpacking ${file.name}`, done, total });
      let entries: ZipEntry[];
      try {
        entries = listeningFilesInZip(bytes);
      } catch (e) {
        out.push(errorSource(file.name, `Could not open this zip: ${(e as Error).message}`));
        done++;
        continue;
      }
      if (entries.length === 0) {
        out.push(errorSource(file.name, 'No listening-history files in this zip.'));
        done++;
        continue;
      }
      total += entries.length - 1;
      for (const entry of entries) read(`${file.name} › ${entry.name}`, entry.bytes);
    } else if (file.name.toLowerCase().endsWith('.json')) {
      read(file.name, bytes);
    } else {
      out.push(errorSource(file.name, 'Not a .json or .zip file.'));
      done++;
    }
  }
  onProgress({ step: 'Read all files', done, total });
  return out;
}

export interface ZipEntry {
  /** File name without the folder, e.g. "Streaming_History_Audio_2024.json". */
  name: string;
  bytes: Uint8Array;
}

/**
 * The listening-history files in a Spotify export zip, picked by FormatAdapter.filePattern.
 * Only those entries are decompressed: Userdata.json, payments and the rest stay unopened.
 */
export function listeningFilesInZip(zip: Uint8Array): ZipEntry[] {
  const unzipped = unzipSync(zip, { filter: (entry) => isListeningFile(baseName(entry.name)) });
  return Object.entries(unzipped)
    .map(([path, bytes]) => ({ name: baseName(path), bytes }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function isListeningFile(name: string): boolean {
  return FORMATS.some((f) => f.filePattern.test(name));
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/** Zip local-file-header magic "PK\x03\x04"; checked on content, not the name. */
function isZip(bytes: Uint8Array): boolean {
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

function parseJson(name: string, bytes: Uint8Array): RawSource {
  try {
    // TextDecoder strips a UTF-8 byte-order mark, which JSON.parse would choke on.
    return { name, data: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch (e) {
    return { name, data: null, error: `Could not parse JSON: ${(e as Error).message}` };
  }
}

function errorSource(name: string, error: string): NormalizedSource {
  return normalizeSource({ name, data: null, error });
}
