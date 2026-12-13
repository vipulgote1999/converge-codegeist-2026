import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig({
  plugins: [react()],
  build: { outDir: 'build' },
  server: {
    // Local-dev imports the repo's pure engine from ../../src/engine.
    fs: { allow: [repoRoot] },
  },
});
