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
  legalComments: 'inline',
  // Keep the interactive @clack/prompts menu in its own lazy-loaded chunk.
  plugins: [
    {
      name: 'lazy-terminal',
      setup(build) {
        build.onResolve({ filter: /^\.\/terminal\.ts$/ }, () => ({ path: './terminal.mjs', external: true }));
      },
    },
  ],
};

/** @type {import('esbuild').BuildOptions} */
export const terminalOptions = {
  entryPoints: ['src/cli/terminal.ts'],
  outfile: 'dist/terminal.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  mainFields: ['module', 'main'],
  legalComments: 'inline',
};
