import { fileURLToPath } from 'node:url';
/** @type {import('esbuild').BuildOptions} */
export const options = {
  entryPoints: ['src/cli/bin.ts'],
  outfile: 'dist/honor.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Some dependencies ship a UMD default entry that breaks when bundled.
  mainFields: ['module', 'main'],
  // The Node build of yaml needs more than reading files; the browser build does not.
  alias: { yaml: fileURLToPath(new URL('../node_modules/yaml/browser/index.js', import.meta.url)) },
  banner: { js: '#!/usr/bin/env node' },
  legalComments: 'inline',
};
