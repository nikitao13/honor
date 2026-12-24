import { homedir } from 'node:os';
import { main } from './main.ts';
import { nodeFs, toSlash } from './node-fs.ts';

// A closed pipe, as in `honor compile | head`, is not an error.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  process.exitCode = error.code === 'EPIPE' ? 0 : 70;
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
});
