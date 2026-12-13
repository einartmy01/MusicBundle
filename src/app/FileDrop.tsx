import { useRef, useState, type DragEvent } from 'react';
import type { LoadProgress } from '@/ingest/readFiles';
import { LoadProgressBar } from './LoadProgressBar';

/** Empty state: drop or pick the export zip or JSON files, or try the generated sample. */
export function FileDrop({
  onFiles,
  onSample,
  loading,
  progress,
}: {
  onFiles: (files: File[]) => void;
  onSample: () => void;
  loading: boolean;
  progress: LoadProgress | null;
}) {
  const [dragging, setDragging] = useState(false);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 0) onFiles([...e.dataTransfer.files]);
  };

  return (
    <div className="welcome">
      <div
        className="dropzone"
        data-dragging={dragging || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <p className="dropzone__title">Drop your Spotify export here</p>
        <p className="dropzone__hint">
          The whole my_spotify_data.zip, or the JSON files inside it: Streaming_History_Audio_*.json
          (extended) or StreamingHistory_music_*.json (account data).
        </p>
        {loading ? (
          <LoadProgressBar progress={progress} fallback="Reading files…" />
        ) : (
          <div className="dropzone__actions">
            <FilePickerButton onFiles={onFiles} label="Choose files" primary />
            <button type="button" className="button" onClick={onSample}>
              Try with sample data
            </button>
          </div>
        )}
      </div>

      <div className="welcome__help">
        <h2>Getting your data</h2>
        <p>
          Request it from your Spotify account's privacy page. <strong>Extended streaming history</strong>{' '}
          covers your whole history and unlocks every stat (albums, skips, shuffle, devices).{' '}
          <strong>Account data</strong> only covers the last year, with artist, track and time.
        </p>
        <p>
          Your files are read in this browser and never uploaded anywhere. From a zip, only the listening-history
          files are opened. The plays are saved in this browser so they are here next time; Settings has a button
          to forget them.
        </p>
      </div>
    </div>
  );
}

export function FilePickerButton({
  onFiles,
  label,
  primary,
}: {
  onFiles: (files: File[]) => void;
  label: string;
  primary?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className={primary ? 'button button--primary' : 'button'}
        onClick={() => input.current?.click()}
      >
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,.zip,application/json,application/zip"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) onFiles([...e.target.files]);
          e.target.value = '';
        }}
      />
    </>
  );
}
