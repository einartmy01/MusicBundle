/**
 * Writes the generated sample as a real export file, to test the upload path:
 *   npm run sample   →   data/sample/Streaming_History_Audio_sample.json
 * data/ is gitignored.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { generateSampleExtended } from '../src/dev/generateSample.ts';

const records = generateSampleExtended();
const dir = 'data/sample';
const out = `${dir}/Streaming_History_Audio_sample.json`;
mkdirSync(dir, { recursive: true });
writeFileSync(out, JSON.stringify(records, null, 1));
console.log(`Wrote ${records.length.toLocaleString('en-US')} records to ${out}`);
