import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig({
  // Relative base is REQUIRED for Forge Custom UI: the bundle is served from a
  // nested static path inside an iframe, so absolute /assets/... URLs 404 and
  // the app renders blank (found in site rehearsal, Dec 13).
  base: './',
  plugins: [react()],
  build: { outDir: 'build' },
  server: {
    // Local-dev imports the repo's pure engine from ../../src/engine.
    fs: { allow: [repoRoot] },
  },
});
