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
  banner: { js: '#!/usr/bin/env node' },
  legalComments: 'inline',
};
