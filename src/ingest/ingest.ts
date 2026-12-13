import { detectCapabilities } from '@/core/capabilities';
import type { Dataset, FileReport, NormalizedPlay, Play } from '@/core/types';
import { formatInt } from '@/lib/format';
import { localYear } from '@/lib/time';
import { browserTimeZone, isValidTimeZone, localTimeFor, timeZoneForCountry } from '@/lib/timezone';
import { FORMATS, getFormat, type FormatAdapter, type RawRecord } from './formats';

/** A parsed input file. `error` is set when reading or JSON parsing already failed upstream. */
export interface RawSource {
  name: string;
  data: unknown;
  error?: string;
}

export interface IngestOptions {
  /** Zone for plays without a known country. Default: the browser's zone. */
  fallbackTimeZone?: string;
}

/** How many records to look at when guessing a file's format. */
const DETECT_SAMPLE = 25;

/** One file after normalization. The raw JSON can be garbage-collected once this exists. */
export interface IngestedSource {
  report: FileReport;
  plays: Play[];
}

/**
 * Raw parsed JSON in, normalized Dataset out. Pure and synchronous (no DOM), so it
 * runs in tests, in a Node script, or later in a Web Worker without changes.
 */
export function ingest(sources: readonly RawSource[], options: IngestOptions = {}): Dataset {
  return buildDataset(sources.map((s) => ingestSource(s, options)));
}

/** Step 2: merges normalized files: dedupe, resolve overlap between exports, sort, detect capabilities. */
export function buildDataset(parts: readonly IngestedSource[]): Dataset {
  const files = parts.map((p) => p.report);
  const all: Play[] = [];
  for (const part of parts) for (const p of part.plays) all.push(p);

  const notes: string[] = [];
  const deduped = dedupe(all);
  if (deduped.removed > 0) {
    notes.push(`${formatInt(deduped.removed)} duplicate plays removed (the same file loaded twice?).`);
  }
  const resolved = resolveOverlap(deduped.plays);
  if (resolved.removed > 0) {
    notes.push(
      `${formatInt(resolved.removed)} plays from the account-data export were skipped because the extended export already covers that period.`,
    );
  }

  const plays = resolved.plays.sort((a, b) => a.endTime - b.endTime);
  const first = plays[0];
  const last = plays[plays.length - 1];

  const years = new Set<number>();
  const countries = new Map<string, Dataset['countries'][number]>();
  let localStart = Infinity;
  let localEnd = -Infinity;
  let withoutCountry = 0;
  for (const p of plays) {
    years.add(localYear(p.localTime));
    if (p.localTime < localStart) localStart = p.localTime;
    if (p.localTime > localEnd) localEnd = p.localTime;
    if (!p.country) {
      withoutCountry++;
      continue;
    }
    const c = countries.get(p.country);
    if (!c) countries.set(p.country, { code: p.country, ms: p.msPlayed, first: p.localTime, last: p.localTime });
    else {
      c.ms += p.msPlayed;
      if (p.localTime < c.first) c.first = p.localTime;
      if (p.localTime > c.last) c.last = p.localTime;
    }
  }
  if (countries.size > 0) {
    notes.push(
      'Hours and days use the local time of the country each play happened in (countries with several time zones use their most populous one).',
    );
  }
  if (withoutCountry > 0 && first) {
    notes.push(
      `${formatInt(withoutCountry)} plays have no country, so they use your time zone (${plays.find((p) => !p.country)?.timeZone}).`,
    );
  }

  return {
    plays,
    capabilities: detectCapabilities(plays),
    range: first && last ? { start: first.endTime, end: last.endTime } : null,
    localRange: plays.length > 0 ? { start: localStart, end: localEnd } : null,
    years: [...years].sort((a, b) => a - b),
    countries: [...countries.values()].sort((a, b) => b.ms - a.ms),
    files,
    notes,
  };
}

/** Step 1: detects one file's format, normalizes its records and gives each play its local time. */
export function ingestSource(source: RawSource, options: IngestOptions = {}): IngestedSource {
  const requested = options.fallbackTimeZone;
  const fallbackZone = requested && isValidTimeZone(requested) ? requested : browserTimeZone();
  const report: FileReport = {
    name: source.name,
    format: null,
    formatLabel: null,
    records: 0,
    plays: 0,
    dropped: 0,
  };
  if (source.error) return { report: { ...report, error: source.error }, plays: [] };

  // Real exports are arrays; a single object (like a hand-made test file) is accepted too.
  const records = toRecords(source.data);
  report.records = records.length;
  if (records.length === 0) {
    return { report: { ...report, error: 'No records found in this file.' }, plays: [] };
  }

  const format = detectFormat(records);
  if (!format) {
    return { report: { ...report, error: 'Not a recognized listening-history file.' }, plays: [] };
  }
  report.format = format.id;
  report.formatLabel = format.label;

  const plays: Play[] = [];
  for (const record of records) {
    const play = format.matches(record) ? format.normalize(record) : null;
    if (play) plays.push(localize(play, fallbackZone));
    else report.dropped++;
  }
  report.plays = plays.length;
  return { report, plays };
}

/** Adds the wall-clock time where the play happened: country's zone if known, else the fallback. */
function localize(play: NormalizedPlay, fallbackZone: string): Play {
  const timeZone = timeZoneForCountry(play.country) ?? fallbackZone;
  return { ...play, timeZone, localTime: localTimeFor(play.endTime, timeZone) };
}

function toRecords(data: unknown): RawRecord[] {
  const isRecord = (v: unknown): v is RawRecord => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (Array.isArray(data)) return data.filter(isRecord);
  return isRecord(data) ? [data] : [];
}

/** Picks the format that matches the most records in a sample. Ties go to the earlier entry in FORMATS. */
function detectFormat(records: readonly RawRecord[]): FormatAdapter | undefined {
  const sample = records.slice(0, DETECT_SAMPLE);
  let best: FormatAdapter | undefined;
  let bestHits = 0;
  for (const format of FORMATS) {
    const hits = sample.filter((r) => format.matches(r)).length;
    if (hits > bestHits) {
      best = format;
      bestHits = hits;
    }
  }
  return best;
}

function identity(p: Play): string {
  return (
    p.trackUri ??
    p.episodeUri ??
    [p.artistName, p.trackName, p.showName, p.episodeName, p.audiobookTitle, p.chapterTitle].join('|')
  );
}

/** Removes exact repeats, e.g. when the same file is dropped in twice. */
function dedupe(plays: readonly Play[]): { plays: Play[]; removed: number } {
  const seen = new Set<string>();
  const out: Play[] = [];
  for (const p of plays) {
    const key = `${p.source}|${p.endTime}|${p.msPlayed}|${identity(p)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return { plays: out, removed: plays.length - out.length };
}

/**
 * When a basic and an extended export of the same service are both loaded, they overlap.
 * Keep the extended plays and drop basic plays up to the extended export's last play;
 * basic plays after that (a newer export) are kept.
 */
function resolveOverlap(plays: Play[]): { plays: Play[]; removed: number } {
  const extendedEnd = new Map<string, number>();
  for (const p of plays) {
    const format = getFormat(p.source);
    if (format.fidelity !== 'extended') continue;
    const prev = extendedEnd.get(format.service);
    if (prev === undefined || p.endTime > prev) extendedEnd.set(format.service, p.endTime);
  }
  if (extendedEnd.size === 0) return { plays, removed: 0 };

  const kept = plays.filter((p) => {
    const format = getFormat(p.source);
    if (format.fidelity === 'extended') return true;
    const cutoff = extendedEnd.get(format.service);
    return cutoff === undefined || p.endTime > cutoff;
  });
  return { plays: kept, removed: plays.length - kept.length };
}
