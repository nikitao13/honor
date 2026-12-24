import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

export interface Options {
  /** Command name or absolute path. Empty for a tool that is not run as a program. */
  program: string;
  /** Run only the fixtures whose name contains one of these. Empty: all. */
  only: string[];
}

/** Reads `[--program <path>] [fixture name ...]`. */
export function options(argv: string[], installed: string | null): Options {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: { program: { type: 'string' } } });
  const given = values.program;
  if (given === undefined) return { program: installed ?? '', only: positionals };
  if (installed === null) throw new Error('--program does not apply to this tool');
  if (given.trim() === '') throw new Error('--program needs a path');
  // Fixtures run in other folders, so a relative path would stop working.
  return { program: /[\\/]/.test(given) ? resolve(given) : given, only: positionals };
}
