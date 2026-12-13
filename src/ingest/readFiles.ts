import type { RawSource } from './ingest';

/**
 * Browser-only: reads dropped/selected files into RawSources. Everything happens in memory
 * in this tab; nothing is uploaded anywhere.
 *
 * TODO(roadmap): accept the my_spotify_data.zip directly and pick files by FormatAdapter.filePattern.
 */
export async function readFiles(files: Iterable<File>): Promise<RawSource[]> {
  return Promise.all(
    [...files].map(async (file): Promise<RawSource> => {
      if (!file.name.toLowerCase().endsWith('.json')) {
        return { name: file.name, data: null, error: 'Not a .json file.' };
      }
      try {
        return { name: file.name, data: JSON.parse(await file.text()) };
      } catch (e) {
        return { name: file.name, data: null, error: `Could not parse JSON: ${(e as Error).message}` };
      }
    }),
  );
}
