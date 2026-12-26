#!/usr/bin/env node
import { appendFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename } from '../core/paths.ts';
import { RULES } from '../lint/types.ts';
import { specs } from '../specs/index.ts';
import { main, needsAscii } from './main.ts';
import { nodeFs, toSlash } from './node-fs.ts';
import { wantsMenu } from './wants-menu.ts';

// A closed pipe, as in `honor --list | head`, is not an error, and it does not change what the check found. Windows says EOF.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EPIPE' && error.code !== 'EOF') process.exitCode = 70;
});

const args = process.argv.slice(2);
const io = {
  fs: nodeFs,
  cwd: process.cwd(),
  home: toSlash(homedir()) || null,
  env: process.env,
  platform: process.platform === 'win32' || process.platform === 'darwin' ? process.platform : ('linux' as const),
  tty: process.stdout.isTTY === true,
  columns: process.stdout.columns,
  out: (text: string) => void process.stdout.write(text),
  err: (text: string) => void process.stderr.write(text),
  // The one file honor ever writes to: the job summary that GitHub Actions names, for --format github.
  writeSummary: (markdown: string) => {
    try {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY!, markdown);
    } catch (error) {
      process.stderr.write(`honor: could not write the job summary: ${(error as Error).message}\n`);
    }
  },
};

if (wantsMenu({ args: args.length, stdin: process.stdin.isTTY === true, stdout: io.tty, env: process.env })) {
  const repoName = basename(toSlash(io.cwd)) || toSlash(io.cwd);
  import('./terminal.ts')
    .then(({ runMenu }) =>
      runMenu(io, {
        main,
        ascii: needsAscii(io),
        repoName,
        tools: specs.map((s) => ({ id: s.id, name: s.name, short: s.short })),
        rules: Object.entries(RULES).map(([id, info]) => ({ id, name: info.name, severity: info.severity })),
      }),
    )
    .then(
      (code) => (process.exitCode = code),
      (error: Error) => {
        io.err(`honor: internal error: ${error.message}\n`);
        process.exitCode = 70;
      },
    );
} else process.exitCode = main(args, io);
