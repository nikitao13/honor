import { appendFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { main } from './main.ts';
import { nodeFs, toSlash } from './node-fs.ts';

// A closed pipe, as in `honor --list | head`, is not an error, and it does not change what the check found. Windows says EOF.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EPIPE' && error.code !== 'EOF') process.exitCode = 70;
});

process.exitCode = main(process.argv.slice(2), {
  fs: nodeFs,
  cwd: process.cwd(),
  home: toSlash(homedir()) || null,
  env: process.env,
  platform: process.platform === 'win32' || process.platform === 'darwin' ? process.platform : 'linux',
  tty: process.stdout.isTTY === true,
  columns: process.stdout.columns,
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
  // The one file honor ever writes to: the job summary that GitHub Actions names, for --format github.
  writeSummary: (markdown) => {
    try {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY!, markdown);
    } catch (error) {
      process.stderr.write(`honor: could not write the job summary: ${(error as Error).message}\n`);
    }
  },
});
