import { CONTENT_KIND_LABELS } from '@/core/dimensions';
import type { Filters, RangePreset } from '@/core/filters';
import type { ContentKind, Dataset } from '@/core/types';
import { formatCountry, formatDuration } from '@/lib/format';
import { DAY_MS, dayKey } from '@/lib/time';

const KINDS: ContentKind[] = ['music', 'podcast', 'audiobook'];

function encodeRange(r: RangePreset): string {
  return r.kind === 'year' ? `year:${r.year}` : r.kind;
}

/**
 * Select value → preset. "Custom dates" starts from the selected country's first and last play
 * (the dates of a trip), or else the last 30 days of data.
 */
function decodeRange(value: string, dataset: Dataset, country: string | null): RangePreset {
  if (value.startsWith('year:')) return { kind: 'year', year: Number(value.slice(5)) };
  if (value === 'last12') return { kind: 'last12' };
  if (value === 'custom' && dataset.localRange) {
    const visit = dataset.countries.find((c) => c.code === country);
    const end = visit?.last ?? dataset.localRange.end;
    const start = visit?.first ?? Math.max(dataset.localRange.start, end - 29 * DAY_MS);
    return { kind: 'custom', from: dayKey(start), to: dayKey(end) };
  }
  return { kind: 'all' };
}

/** One row above the dashboard. Every stat below re-renders against the same slice. */
export function FilterBar({
  dataset,
  filters,
  onChange,
  thresholdMs,
}: {
  dataset: Dataset;
  filters: Filters;
  onChange: (next: Filters) => void;
  /** The count threshold from Settings, which the checkbox switches on and off. */
  thresholdMs: number;
}) {
  const years = [...dataset.years].reverse();
  const thresholdSeconds = Math.round(thresholdMs / 1000);
  const kindsPresent = KINDS.filter((k) => dataset.capabilities.has(k));
  const { range } = filters;
  const bounds = dataset.localRange
    ? { min: dayKey(dataset.localRange.start), max: dayKey(dataset.localRange.end) }
    : {};
  const setCustom = (part: 'from' | 'to', value: string) => {
    if (range.kind === 'custom' && value) onChange({ ...filters, range: { ...range, [part]: value } });
  };

  const toggleKind = (kind: ContentKind, on: boolean) =>
    onChange({
      ...filters,
      excludedKinds: on
        ? filters.excludedKinds.filter((k) => k !== kind)
        : [...filters.excludedKinds, kind],
    });

  return (
    <div className="filter-bar" role="group" aria-label="Filters">
      <label className="field">
        <span className="field__label">Period</span>
        <select
          value={encodeRange(filters.range)}
          onChange={(e) =>
            onChange({ ...filters, range: decodeRange(e.target.value, dataset, filters.country) })
          }
        >
          <option value="all">All time</option>
          <option value="last12">Last 12 months of data</option>
          {years.map((y) => (
            <option key={y} value={`year:${y}`}>
              {y}
            </option>
          ))}
          <option value="custom">Custom dates…</option>
        </select>
      </label>

      {range.kind === 'custom' && (
        <div className="field">
          <input
            type="date"
            aria-label="From"
            value={range.from}
            {...bounds}
            onChange={(e) => setCustom('from', e.target.value)}
          />
          <span className="field__label">to</span>
          <input
            type="date"
            aria-label="To"
            value={range.to}
            {...bounds}
            onChange={(e) => setCustom('to', e.target.value)}
          />
        </div>
      )}

      {dataset.countries.length > 1 && (
        <label className="field">
          <span className="field__label">Country</span>
          <select
            value={filters.country ?? ''}
            onChange={(e) => onChange({ ...filters, country: e.target.value || null })}
          >
            <option value="">All countries</option>
            {dataset.countries.map(({ code, ms }) => (
              <option key={code} value={code}>
                {formatCountry(code)} ({formatDuration(ms)})
              </option>
            ))}
          </select>
        </label>
      )}

      {kindsPresent.length > 1 && (
        <fieldset className="field field--inline">
          <legend className="field__label">Include</legend>
          {kindsPresent.map((kind) => (
            <label key={kind} className="checkbox">
              <input
                type="checkbox"
                checked={!filters.excludedKinds.includes(kind)}
                onChange={(e) => toggleKind(kind, e.target.checked)}
              />
              {CONTENT_KIND_LABELS[kind]}
            </label>
          ))}
        </fieldset>
      )}

      {thresholdSeconds > 0 && (
        <label
          className="checkbox"
          title="Listening time always includes every play. This only affects counts: streams, unique artists and tracks."
        >
          <input
            type="checkbox"
            checked={filters.countThreshold}
            onChange={(e) => onChange({ ...filters, countThreshold: e.target.checked })}
          />
          Count only plays of {thresholdSeconds} s or more
        </label>
      )}
    </div>
  );
}
