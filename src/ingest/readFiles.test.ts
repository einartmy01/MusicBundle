import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { isListeningFile, listeningFilesInZip, readInputs, type LoadProgress } from './readFiles';

const record = (ts: string) => ({
  ts,
  ms_played: 200_000,
  master_metadata_track_name: 'Song',
  master_metadata_album_artist_name: 'Artist',
  master_metadata_album_album_name: 'Album',
  spotify_track_uri: 'spotify:track:1',
});
const json = (data: unknown) => strToU8(JSON.stringify(data));

/** Shaped like Spotify's export: folders, a PDF, account files that must never be opened. */
const exportZip = zipSync({
  'Spotify Extended Streaming History/Streaming_History_Audio_2024.json': json([record('2024-05-01T10:00:00Z')]),
  'Spotify Extended Streaming History/Streaming_History_Audio_2025_1.json': json([
    record('2025-05-01T10:00:00Z'),
    record('2025-05-02T10:00:00Z'),
  ]),
  'Spotify Extended Streaming History/ReadMeFirst_ExtendedStreamingHistory.pdf': strToU8('%PDF'),
  'Spotify Account Data/Userdata.json': json({ username: 'secret', email: 'x@example.com' }),
  '__MACOSX/Spotify Extended Streaming History/._Streaming_History_Audio_2024.json': strToU8('junk'),
});

const file = (name: string, bytes: Uint8Array | string) =>
  new File([typeof bytes === 'string' ? bytes : new Uint8Array(bytes)], name);

describe('listeningFilesInZip', () => {
  it('picks only listening-history files, by FormatAdapter.filePattern', () => {
    expect(listeningFilesInZip(exportZip).map((e) => e.name)).toEqual([
      'Streaming_History_Audio_2024.json',
      'Streaming_History_Audio_2025_1.json',
    ]);
  });

  it('recognizes both export kinds and nothing else', () => {
    expect(isListeningFile('StreamingHistory_music_0.json')).toBe(true);
    expect(isListeningFile('StreamingHistory_podcast_0.json')).toBe(true);
    expect(isListeningFile('endsong_3.json')).toBe(true);
    expect(isListeningFile('Userdata.json')).toBe(false);
    expect(isListeningFile('._Streaming_History_Audio_2024.json')).toBe(false);
  });
});

describe('readInputs', () => {
  it('reads a whole export zip, naming each file after the zip', async () => {
    const sources = await readInputs([file('my_spotify_data.zip', exportZip)]);
    expect(sources.map((s) => [s.report.name, s.plays.length])).toEqual([
      ['my_spotify_data.zip › Streaming_History_Audio_2024.json', 1],
      ['my_spotify_data.zip › Streaming_History_Audio_2025_1.json', 2],
    ]);
  });

  it('reports progress, with the total growing once the zip is open', async () => {
    const seen: LoadProgress[] = [];
    await readInputs([file('my_spotify_data.zip', exportZip), file('extra.json', JSON.stringify([]))], (p) =>
      seen.push(p),
    );
    expect(seen.map((p) => `${p.step} ${p.done}/${p.total}`)).toEqual([
      'Unpacking my_spotify_data.zip 0/2',
      'Reading my_spotify_data.zip › Streaming_History_Audio_2024.json 0/3',
      'Reading my_spotify_data.zip › Streaming_History_Audio_2025_1.json 1/3',
      'Reading extra.json 2/3',
      'Read all files 3/3',
    ]);
  });

  it('reads JSON with a byte-order mark', async () => {
    const [source] = await readInputs([file('Streaming_History_Audio_x.json', `﻿${JSON.stringify([record('2024-01-01T00:00:00Z')])}`)]);
    expect(source!.report.error).toBeUndefined();
    expect(source!.plays).toHaveLength(1);
  });

  it('explains files it cannot use, without failing the others', async () => {
    const sources = await readInputs([
      file('notes.txt', 'hello'),
      file('broken.json', '[{'),
      file('photos.zip', zipSync({ 'a.jpg': strToU8('jpg') })),
      file('corrupt.zip', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3])),
    ]);
    expect(sources.map((s) => s.report.error?.replace(/:.*/, ''))).toEqual([
      'Not a .json or .zip file.',
      'Could not parse JSON',
      'No listening-history files in this zip.',
      'Could not open this zip',
    ]);
  });
});
