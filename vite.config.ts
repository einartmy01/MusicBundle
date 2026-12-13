import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    // Stats bucket by local time; pin it so tests behave the same on every machine.
    env: { TZ: 'UTC' },
    include: ['src/**/*.test.ts'],
  },
});
