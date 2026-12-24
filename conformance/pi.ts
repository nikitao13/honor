/** Compares honor with the loader function that ships inside the installed Pi. */
import { readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { toSlash } from '../src/cli/node-fs.ts';
import { pi } from '../src/specs/pi.ts';
import { conform } from './run.ts';

const releases = join(homedir(), '.pi/agent/install/releases');
const version = process.env.PI_VERSION ?? readdirSync(releases).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)!;
const loader = join(releases, version, 'node_modules/@earendil-works/pi-coding-agent/dist/core/resource-loader.js');
const { loadProjectContextFiles } = (await import(pathToFileURL(loader).href)) as {
  loadProjectContextFiles(options: { cwd: string; agentDir: string }): { path: string; content: string }[];
};

const show = (files: { path: string; text: string }[]): string => files.map((f) => `${f.path}\n${f.text}`).join('\n----\n');

await conform({
  spec: pi,
  parallel: 1,
  installed: null,
  version: async () => version,
  async actual({ base, home, cwd, env }) {
    const agentDir = env.PI_CODING_AGENT_DIR ?? join(home, '.pi/agent');
    const files = loadProjectContextFiles({ cwd, agentDir });
    // The walk goes on above the scratch folder, where this machine may have files of its own.
    return show(files.filter((f) => f.path.startsWith(base)).map((f) => ({ path: toSlash(f.path), text: f.content })));
  },
  expected: show,
});
