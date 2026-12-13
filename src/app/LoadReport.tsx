import type { Dataset } from '@/core/types';
import { formatDate, formatInt } from '@/lib/format';
import type { SaveState } from '@/worker/protocol';

const SAVE_LABEL: Record<SaveState, string> = {
  saved: ' · Saved in this browser',
  sample: '',
  failed: ' · Not saved (the browser refused)',
};

/** Collapsible "what got loaded" panel, so it's always clear which files fed the numbers. */
export function LoadReport({ dataset, saved }: { dataset: Dataset; saved: SaveState | null }) {
  const used = dataset.files.filter((f) => f.format !== null);
  const range = dataset.range
    ? ` · ${formatDate(dataset.range.start)} – ${formatDate(dataset.range.end)}`
    : '';

  return (
    <details className="load-report">
      <summary>
        {formatInt(dataset.plays.length)} plays from {used.length} of {dataset.files.length}{' '}
        {dataset.files.length === 1 ? 'file' : 'files'}
        {range}
        {saved && SAVE_LABEL[saved]}
      </summary>
      <table className="table">
        <thead>
          <tr>
            <th scope="col">File</th>
            <th scope="col">Format</th>
            <th scope="col" className="num">Plays</th>
            <th scope="col" className="num">Dropped</th>
          </tr>
        </thead>
        <tbody>
          {dataset.files.map((f, i) => (
            <tr key={`${f.name}-${i}`}>
              <td>{f.name}</td>
              <td>{f.error ? <span className="muted">Skipped: {f.error}</span> : f.formatLabel}</td>
              <td className="num">{formatInt(f.plays)}</td>
              <td className="num">{formatInt(f.dropped)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {dataset.notes.map((note) => (
        <p key={note} className="muted">
          {note}
        </p>
      ))}
    </details>
  );
}
