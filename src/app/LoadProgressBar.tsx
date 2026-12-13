import type { LoadProgress } from '@/ingest/readFiles';

/** "Reading Streaming_History_Audio_2021.json · 3 of 12" with a bar; indeterminate until the total is known. */
export function LoadProgressBar({ progress, fallback }: { progress: LoadProgress | null; fallback: string }) {
  const known = progress && progress.total > 0;
  const label = progress
    ? `${progress.step}${known && progress.total > 1 ? ` · ${Math.min(progress.done + 1, progress.total)} of ${progress.total}` : ''}`
    : fallback;
  return (
    <div className="load-progress" role="status">
      <progress
        className="load-progress__bar"
        aria-label={label}
        {...(known ? { value: progress.done, max: progress.total } : {})}
      />
      <span className="load-progress__label">{label}</span>
    </div>
  );
}
