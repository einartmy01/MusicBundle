import type { NormalizedPlay, Play } from './types';

/**
 * Plays as columns: one typed array per field and one shared string table. About 80 bytes a
 * play instead of a few hundred as objects, and the arrays move between the ingest worker and
 * the page without copying. Used for the worker → page hand-off and for the IndexedDB save.
 */
export interface PackedPlays {
  count: number;
  strings: string[];
  /** One column per field. A column that's missing (an older save) reads as undefined. */
  columns: Record<string, Float64Array | Int32Array | Int8Array>;
}

type FieldKind = 'number' | 'string' | 'flag';
type FieldSpec<T> = Readonly<Record<keyof T & string, FieldKind>>;

/**
 * Every NormalizedPlay field and how it's stored. `satisfies` makes adding a field to Play
 * without listing it here a type error, so nothing is silently dropped from saved data.
 */
export const NORMALIZED_FIELDS = {
  endTime: 'number',
  msPlayed: 'number',
  kind: 'string',
  source: 'string',
  trackName: 'string',
  artistName: 'string',
  albumName: 'string',
  trackUri: 'string',
  showName: 'string',
  episodeName: 'string',
  episodeUri: 'string',
  audiobookTitle: 'string',
  chapterTitle: 'string',
  platform: 'string',
  platformRaw: 'string',
  country: 'string',
  reasonStart: 'string',
  reasonEnd: 'string',
  shuffle: 'flag',
  skipped: 'flag',
  offline: 'flag',
  incognito: 'flag',
} as const satisfies FieldSpec<NormalizedPlay>;

export const PLAY_FIELDS = {
  ...NORMALIZED_FIELDS,
  localTime: 'number',
  timeZone: 'string',
} as const satisfies FieldSpec<Play>;

/** Fields without which a row isn't a play; unpacking data that lacks one throws. */
const REQUIRED = ['endTime', 'msPlayed', 'kind', 'source'];

export function packPlays<T extends object>(rows: readonly T[], fields: FieldSpec<T>): PackedPlays {
  const count = rows.length;
  const strings: string[] = [];
  const stringIds = new Map<string, number>();
  const intern = (s: string) => {
    let id = stringIds.get(s);
    if (id === undefined) {
      id = strings.length;
      strings.push(s);
      stringIds.set(s, id);
    }
    return id;
  };

  const columns: PackedPlays['columns'] = {};
  for (const [field, kind] of Object.entries(fields) as [string, FieldKind][]) {
    if (kind === 'number') {
      const col = new Float64Array(count);
      for (let i = 0; i < count; i++) {
        const v = (rows[i] as Record<string, unknown>)[field];
        col[i] = typeof v === 'number' ? v : NaN;
      }
      columns[field] = col;
    } else if (kind === 'string') {
      const col = new Int32Array(count);
      for (let i = 0; i < count; i++) {
        const v = (rows[i] as Record<string, unknown>)[field];
        col[i] = typeof v === 'string' ? intern(v) : -1;
      }
      columns[field] = col;
    } else {
      const col = new Int8Array(count);
      for (let i = 0; i < count; i++) {
        const v = (rows[i] as Record<string, unknown>)[field];
        col[i] = v === true ? 1 : v === false ? 0 : -1;
      }
      columns[field] = col;
    }
  }
  return { count, strings, columns };
}

/** The inverse of packPlays. Undefined fields stay absent, as on the original objects. */
export function unpackPlays<T extends object>(packed: PackedPlays, fields: FieldSpec<T>): T[] {
  const missing = REQUIRED.filter((f) => f in fields && !(f in packed.columns));
  if (missing.length > 0) throw new Error(`Packed plays lack ${missing.join(', ')}`);

  const specs = (Object.entries(fields) as [string, FieldKind][])
    .map(([field, kind]) => ({ field, kind, col: packed.columns[field] }))
    .filter((s): s is { field: string; kind: FieldKind; col: NonNullable<typeof s.col> } => s.col !== undefined);
  const { strings } = packed;

  const rows: T[] = new Array(packed.count);
  for (let i = 0; i < packed.count; i++) {
    const row: Record<string, unknown> = {};
    for (const { field, kind, col } of specs) {
      const v = col[i]!;
      if (kind === 'number') {
        if (!Number.isNaN(v)) row[field] = v;
      } else if (kind === 'string') {
        if (v >= 0) row[field] = strings[v];
      } else if (v >= 0) {
        row[field] = v === 1;
      }
    }
    rows[i] = row as T;
  }
  return rows;
}

/** The column buffers, for postMessage's transfer list. */
export function transferablesOf(packed: PackedPlays): ArrayBuffer[] {
  return Object.values(packed.columns).map((c) => c.buffer as ArrayBuffer);
}
