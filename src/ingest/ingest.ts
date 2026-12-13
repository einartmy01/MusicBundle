import { detectCapabilities } from '@/core/capabilities';
import { DEFAULT_TIME_ZONE_OPTIONS, type TimeZoneOptions } from '@/core/preferences';
import type { Dataset, FileReport, NormalizedPlay, Play } from '@/core/types';
import { formatCountry, formatInt } from '@/lib/format';
import { localYear } from '@/lib/time';
import {
  browserTimeZone,
  isValidTimeZone,
  localTimeFor,
  timeZoneForCountry,
  zoneChoicesFor,
} from '@/lib/timezone';
import { FORMATS, getFormat, type FormatAdapter, type RawRecord } from './formats';

/** A parsed input file. `error` is set when reading or JSON parsing already failed upstream. */
export interface RawSource {
  name: string;
  data: unknown;
  error?: string;
}

/**
 * One file after normalization, before time zones. The raw JSON can be garbage-collected once
 * this exists. This is also what gets saved between visits: it doesn't depend on any setting.
 */
export interface NormalizedSource {
  report: FileReport;
  plays: NormalizedPlay[];
}

export interface IngestOptions {
  /** How plays get their local time. Default: where each play happened. */
  timeZone?: TimeZoneOptions;
  /** The viewer's zone: used for plays without a country, and for every play in 'mine' mode. Default: the runtime's. */
  viewerTimeZone?: string;
}

/** How many records to look at when guessing a file's format. */
const DETECT_SAMPLE = 25;

/**
 * Raw parsed JSON in, Dataset out. Pure and synchronous (no DOM): it runs in tests, in Node
 * scripts and in the ingest worker alike.
 */
export function ingest(sources: readonly RawSource[], options: IngestOptions = {}): Dataset {
  return buildDataset(sources.map(normalizeSource), options);
}

/**
 * Step 2: merges normalized files (dedupe, overlap between exports), gives every play its
 * local time, sorts. Cheap compared to step 1, so a time-zone change just runs this again.
 */
export function buildDataset(parts: readonly NormalizedSource[], options: IngestOptions = {}): Dataset {
  const all: NormalizedPlay[] = [];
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

  const zones = zoneResolver(options);
  const plays = resolved.plays.map((p) => localize(p, zones.zoneFor)).sort((a, b) => a.endTime - b.endTime);
  const dataset = summarize(
    plays,
    parts.map((p) => p.report),
    notes,
  );
  dataset.notes.push(...timeZoneNotes(dataset, zones));
  return dataset;
}

/**
 * Dataset-level facts for plays that already have their local time, sorted by endTime.
 * buildDataset uses it; tests use it to make a Dataset from hand-made plays.
 */
export function summarize(plays: Play[], files: FileReport[] = [], notes: string[] = []): Dataset {
  const first = plays[0];
  const last = plays[plays.length - 1];
  const years = new Set<number>();
  const countries = new Map<string, Dataset['countries'][number]>();
  let localStart = Infinity;
  let localEnd = -Infinity;
  for (const p of plays) {
    years.add(localYear(p.localTime));
    if (p.localTime < localStart) localStart = p.localTime;
    if (p.localTime > localEnd) localEnd = p.localTime;
    if (!p.country) continue;
    const c = countries.get(p.country);
    if (!c) countries.set(p.country, { code: p.country, ms: p.msPlayed, first: p.localTime, last: p.localTime });
    else {
      c.ms += p.msPlayed;
      if (p.localTime < c.first) c.first = p.localTime;
      if (p.localTime > c.last) c.last = p.localTime;
    }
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

/** Step 1: detects one file's format and normalizes its records. */
export function normalizeSource(source: RawSource): NormalizedSource {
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

  const plays: NormalizedPlay[] = [];
  for (const record of records) {
    const play = format.matches(record) ? format.normalize(record) : null;
    if (play) plays.push(play);
    else report.dropped++;
  }
  report.plays = plays.length;
  return { report, plays };
}

interface ZoneResolver {
  options: TimeZoneOptions;
  viewerZone: string;
  zoneFor: (country: string | undefined) => string;
}

function zoneResolver({ timeZone = DEFAULT_TIME_ZONE_OPTIONS, viewerTimeZone }: IngestOptions): ZoneResolver {
  const viewerZone = viewerTimeZone && isValidTimeZone(viewerTimeZone) ? viewerTimeZone : browserTimeZone();
  const zoneFor =
    timeZone.mode === 'mine'
      ? () => viewerZone
      : (country: string | undefined) =>
          (country && timeZone.overrides[country]) || timeZoneForCountry(country) || viewerZone;
  return { options: timeZone, viewerZone, zoneFor };
}

/** Adds the wall-clock time where the play happened (or in the viewer's zone, per the options). */
function localize(play: NormalizedPlay, zoneFor: (country: string | undefined) => string): Play {
  const timeZone = zoneFor(play.country);
  return { ...play, timeZone, localTime: localTimeFor(play.endTime, timeZone) };
}

/** Says which clock the hours and days are on, so a 3 AM peak on a trip isn't a mystery. */
function timeZoneNotes(dataset: Dataset, zones: ZoneResolver): string[] {
  if (dataset.plays.length === 0) return [];
  if (zones.options.mode === 'mine') {
    return [`Hours and days use your time zone (${zones.viewerZone}) for every play, wherever it happened.`];
  }
  const notes: string[] = [];
  if (dataset.countries.length > 0) {
    // "United States: New York time" for each country in the data that spans several zones.
    const multiZone = dataset.countries
      .filter(({ code }) => zoneChoicesFor(code).length > 0)
      .map(({ code }) => {
        const zone = zones.zoneFor(code);
        return `${formatCountry(code)}: ${zone.slice(zone.lastIndexOf('/') + 1).replaceAll('_', ' ')} time`;
      });
    notes.push(
      'Hours and days use the local time of the country each play happened in.' +
        (multiZone.length > 0
          ? ` Countries with several time zones use one of them (${multiZone.join('; ')}); change it under Settings.`
          : ''),
    );
  }
  const withoutCountry = dataset.plays.filter((p) => !p.country).length;
  if (withoutCountry > 0) {
    notes.push(`${formatInt(withoutCountry)} plays have no country, so they use your time zone (${zones.viewerZone}).`);
  }
  return notes;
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

function identity(p: NormalizedPlay): string {
  return (
    p.trackUri ??
    p.episodeUri ??
    [p.artistName, p.trackName, p.showName, p.episodeName, p.audiobookTitle, p.chapterTitle].join('|')
  );
}

/** Removes exact repeats, e.g. when the same file is dropped in twice. */
function dedupe(plays: readonly NormalizedPlay[]): { plays: NormalizedPlay[]; removed: number } {
  const seen = new Set<string>();
  const out: NormalizedPlay[] = [];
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
function resolveOverlap(plays: NormalizedPlay[]): { plays: NormalizedPlay[]; removed: number } {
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
