import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // The ingest worker is an ES module (new Worker(url, { type: 'module' })).
  worker: { format: 'es' },
  test: {
    // Pure code runs in node. Component tests (*.test.tsx) opt into jsdom with a
    // `// @vitest-environment jsdom` comment at the top of the file.
    environment: 'node',
    // Stats bucket by local time; pin it so tests behave the same on every machine.
    env: { TZ: 'UTC' },
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
