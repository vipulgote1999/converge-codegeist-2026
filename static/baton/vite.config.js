import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Build identity for the in-app debug footer: proves which exact bundle a
// browser is running (version + git sha + build time), replacing guesswork
// when Forge/browser caching serves a stale bundle.
let gitSha = 'nogit';
try {
  gitSha = execSync('git rev-parse --short HEAD', { cwd: repoRoot }).toString().trim();
} catch { /* keep fallback */ }
const pkgVersion = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

export default defineConfig({
  // Relative base is REQUIRED for Forge Custom UI: the bundle is served from a
  // nested static path inside an iframe, so absolute /assets/... URLs 404 and
  // the app renders blank (found in site rehearsal, Dec 13).
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(`${pkgVersion}+${gitSha}`),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [react()],
  build: { outDir: 'build' },
  server: {
    // Local-dev imports the repo's pure engine from ../../src/engine.
    fs: { allow: [repoRoot] },
  },
});
